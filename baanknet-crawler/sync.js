try {
    require("dotenv").config();
} catch {}

let mongoose;
try {
    mongoose = require("mongoose");
} catch {
    mongoose = require("../baanknet-froentend/baanknet-server/node_modules/mongoose");
}
const config = require("./config");
const Property = require("./property.model");
const SyncLog = require("./sync-log.model");
const { fetchProperties, closePlaywrightEngine } = require("./api-client");
const { normalizeProperty } = require("./normalizer");
const { validateProperty } = require("./validator");
const { calculateContentHash } = require("./hash");
const { delay } = require("./utils/delay");
const logger = require("./utils/logger");

let isShuttingDown = false;

// Handle Graceful Shutdown
async function handleShutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.warn(`Received ${signal}. Gracefully shutting down sync engine...`);

    await closePlaywrightEngine();
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
        logger.info("MongoDB disconnected.");
    }
    process.exit(0);
}

process.on("SIGINT", () => handleShutdown("SIGINT"));
process.on("SIGTERM", () => handleShutdown("SIGTERM"));

/**
 * Connects directly to MongoDB Atlas.
 */
async function connectDB() {
    if (mongoose.connection.readyState === 1) {
        return;
    }
    
    const uri = config.mongodbUri;
    if (!uri) {
        throw new Error("MONGODB_URI is not configured in .env");
    }

    logger.info("Connecting to MongoDB Atlas...");
    
    try {
        await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 10000,
            tlsAllowInvalidCertificates: true
        });
        logger.success("MongoDB Atlas connected successfully.");
    } catch (err) {
        logger.error(`MongoDB Atlas connection error: ${err.message}`);
        throw err;
    }
}

/**
 * Processes an entire page of property records in 2 fast MongoDB calls (1 find + 1 bulkWrite).
 * ~50x faster than sequential per-record queries.
 * @param {Array<Object>} rawItems - Items from API data array (_source wrappers).
 * @param {Date} syncStartedAt - Timestamp when current sync run began.
 * @returns {Promise<{ newCount: number, updatedCount: number, unchangedCount: number, failedCount: number }>}
 */
async function processBatch(rawItems, syncStartedAt) {
    const stats = { newCount: 0, updatedCount: 0, unchangedCount: 0, failedCount: 0 };
    if (!Array.isArray(rawItems) || rawItems.length === 0) return stats;

    const now = new Date();
    const validBySourceId = new Map();

    for (const rawItem of rawItems) {
        try {
            const source = rawItem._source || rawItem;
            const normalized = normalizeProperty(source);
            const validation = validateProperty(normalized);
            if (!validation.isValid) {
                logger.warn(`Record validation failed: ${validation.error}`);
                stats.failedCount++;
                continue;
            }
            normalized.contentHash = calculateContentHash(normalized);
            normalized.lastSeenAt = syncStartedAt;
            normalized.lastSyncedAt = now;
            normalized.isActive = true;
            validBySourceId.set(normalized.sourcePropertyId, normalized);
        } catch (err) {
            logger.error(`Error normalizing property record: ${err.message}`);
            stats.failedCount++;
        }
    }

    const sourceIds = Array.from(validBySourceId.keys());
    if (sourceIds.length === 0) return stats;

    const existingDocs = await Property.find(
        { sourcePropertyId: { $in: sourceIds } },
        { sourcePropertyId: 1, contentHash: 1, _id: 1, photos: 1, displayImage: 1 }
    ).lean();

    const existingMap = new Map(existingDocs.map((d) => [d.sourcePropertyId, d]));
    const bulkOps = [];

    for (const [sourcePropertyId, normalized] of validBySourceId.entries()) {
        const existing = existingMap.get(sourcePropertyId);
        if (!existing) {
            bulkOps.push({
                updateOne: {
                    filter: { sourcePropertyId },
                    update: { $setOnInsert: normalized },
                    upsert: true
                }
            });
            stats.newCount++;
        } else if (existing.contentHash === normalized.contentHash) {
            bulkOps.push({
                updateOne: {
                    filter: { _id: existing._id },
                    update: {
                        $set: {
                            lastSeenAt: syncStartedAt,
                            lastSyncedAt: now,
                            isActive: true
                        }
                    }
                }
            });
            stats.unchangedCount++;
        } else {
            // Preserve any admin-uploaded data:image/* photos when updating
            if (Array.isArray(existing.photos) && existing.photos.length > 0) {
                const adminUploaded = existing.photos.filter((p) => typeof p === "string" && p.startsWith("data:image/"));
                if (adminUploaded.length > 0) {
                    normalized.photos = Array.from(new Set([...adminUploaded, ...(normalized.photos || [])]));
                    if (existing.displayImage && existing.displayImage.startsWith("data:image/")) {
                        normalized.displayImage = existing.displayImage;
                    }
                }
            }
            bulkOps.push({
                updateOne: {
                    filter: { _id: existing._id },
                    update: { $set: normalized }
                }
            });
            stats.updatedCount++;
        }
    }

    if (bulkOps.length > 0) {
        try {
            await Property.bulkWrite(bulkOps, { ordered: false });
        } catch (bulkErr) {
            logger.error(`Bulk write warning: ${bulkErr.message}`);
        }
    }

    return stats;
}

/**
 * Executes a full or test synchronization run.
 * @param {Object} options
 * @param {boolean} [options.isTest=false] - If true, only crawl 2 pages for testing.
 * @param {number} [options.maxPages] - Optional cap on total pages to process.
 * @param {number} [options.stateId] - Optional stateId filter (omit to crawl all states across India).
 * @param {number} [options.cityId] - Optional cityId filter (omit to crawl all cities across India).
 * @returns {Promise<Object>} Sync metrics summary.
 */
async function runSync({ isTest = false, maxPages = null, stateId = config.defaultSearch.stateId, cityId = config.defaultSearch.cityId } = {}) {
    const syncStartedAt = new Date();
    const startTimeMs = Date.now();

    logger.section(`BAANKNET PROPERTY SYNCHRONIZATION STARTED ${isTest ? "[TEST MODE - 2 PAGES]" : "[FULL SYNC - ALL STATES & CITIES]"}`);
    logger.info(`Target API: ${config.apiUrl}`);
    logger.info(`Scope: ${stateId ? `State ID ${stateId}` : "All States"} / ${cityId ? `City ID ${cityId}` : "All Cities"}`);
    logger.info(`Throttling delay: ${config.requestDelayMs}ms per page`);

    let syncLog = null;
    const counters = {
        apiReportedTotal: 0,
        totalPages: 0,
        pagesProcessed: 0,
        totalFetched: 0,
        newProperties: 0,
        updatedProperties: 0,
        unchangedProperties: 0,
        failedProperties: 0,
        deactivatedProperties: 0,
        failedPages: [],
        errors: []
    };

    try {
        await connectDB();

        // Initialize Sync Log in MongoDB
        syncLog = await SyncLog.create({
            syncStartedAt,
            isTestMode: isTest,
            status: "in_progress"
        });

        // 1. Fetch Page 1 to read dynamic total and totalPages
        logger.info("Fetching Page 1 to initialize dynamic pagination...");
        const page1Result = await fetchProperties({
            stateId,
            cityId,
            page: 1,
            limit: config.pageSize
        });

        const totalPropertiesInApi = page1Result.total;
        let totalPagesInApi = page1Result.totalPages;

        counters.apiReportedTotal = totalPropertiesInApi;

        if (isTest) {
            totalPagesInApi = Math.min(2, totalPagesInApi);
        } else if (maxPages && maxPages > 0) {
            totalPagesInApi = Math.min(maxPages, totalPagesInApi);
        }

        counters.totalPages = totalPagesInApi;
        logger.info(`Total available properties reported by API: ${totalPropertiesInApi}`);
        logger.info(`Total pages to synchronize in this run: ${totalPagesInApi} (Page Size: ${config.pageSize})`);
        logger.divider();

        // Process Page 1 records immediately in a single fast batch
        logger.info(`Processing Page 1/${totalPagesInApi} (${page1Result.data.length} records)...`);
        counters.totalFetched += page1Result.data.length;
        const page1Stats = await processBatch(page1Result.data, syncStartedAt);
        counters.newProperties += page1Stats.newCount;
        counters.updatedProperties += page1Stats.updatedCount;
        counters.unchangedProperties += page1Stats.unchangedCount;
        counters.failedProperties += page1Stats.failedCount;
        logger.success(`Page 1/${totalPagesInApi} synced → +${page1Stats.newCount} new, ${page1Stats.updatedCount} updated, ${page1Stats.unchangedCount} unchanged.`);
        counters.pagesProcessed++;

        // 2. Fetch and process remaining pages sequentially
        for (let page = 2; page <= totalPagesInApi; page++) {
            if (isShuttingDown) break;

            // Respect request throttling delay
            if (config.requestDelayMs > 0) {
                await delay(config.requestDelayMs);
            }

            logger.info(`Fetching Page ${page}/${totalPagesInApi}...`);
            try {
                const pageResult = await fetchProperties({
                    stateId,
                    cityId,
                    page,
                    limit: config.pageSize
                });

                const records = pageResult.data || [];
                counters.totalFetched += records.length;
                const batchStats = await processBatch(records, syncStartedAt);
                counters.newProperties += batchStats.newCount;
                counters.updatedProperties += batchStats.updatedCount;
                counters.unchangedProperties += batchStats.unchangedCount;
                counters.failedProperties += batchStats.failedCount;
                logger.success(`Page ${page}/${totalPagesInApi} synced (${records.length} records) → +${batchStats.newCount} new, ${batchStats.updatedCount} updated, ${batchStats.unchangedCount} unchanged.`);

                counters.pagesProcessed++;
            } catch (pageError) {
                logger.error(`Failed to fetch/process page ${page}: ${pageError.message}`);
                counters.failedPages.push(page);
                counters.errors.push({
                    page,
                    message: pageError.message,
                    timestamp: new Date()
                });

                // Halt if too many consecutive errors occur
                if (!isTest && counters.failedPages.length > 10) {
                    throw new Error(`Excessive page errors encountered (${counters.failedPages.length} failed pages). Halting sync to protect database integrity.`);
                }
            }
        }

        // 3. Count Verification & Inactive Record Rule
        // Only mark missing properties inactive if 100% of pages succeeded in a full sync
        const isFullCrawlComplete = !isTest && 
                                    counters.pagesProcessed === totalPagesInApi && 
                                    counters.failedPages.length === 0 &&
                                    (counters.totalFetched === totalPropertiesInApi || !maxPages);

        if (isFullCrawlComplete) {
            logger.info("\nVerifying active properties for disappearing/removed listings...");
            const deactivationFilter = {
                lastSeenAt: { $lt: syncStartedAt },
                isActive: true
            };
            if (stateId !== undefined && stateId !== null && stateId !== "") {
                deactivationFilter.stateId = Number(stateId);
            }
            if (cityId !== undefined && cityId !== null && cityId !== "") {
                deactivationFilter.cityId = Number(cityId);
            }
            const deactivationResult = await Property.updateMany(
                deactivationFilter,
                {
                    $set: {
                        isActive: false,
                        lastSyncedAt: new Date()
                    }
                }
            );

            counters.deactivatedProperties = deactivationResult.modifiedCount || 0;
            if (counters.deactivatedProperties > 0) {
                logger.warn(`Marked ${counters.deactivatedProperties} removed properties as inactive.`);
            } else {
                logger.success("All existing active properties verified present.");
            }
        } else if (!isTest) {
            logger.warn("Skipping inactive property deactivation because crawl was partial or had failed pages.");
        }

        // 4. Record Final Metrics & Update SyncLog
        const executionTimeMs = Date.now() - startTimeMs;
        let finalStatus = "success";
        if (counters.failedPages.length > 0 || counters.errors.length > 0) {
            finalStatus = counters.pagesProcessed > 0 ? "partial" : "failed";
        }

        if (syncLog) {
            await SyncLog.updateOne(
                { _id: syncLog._id },
                {
                    $set: {
                        syncFinishedAt: new Date(),
                        executionTimeMs,
                        status: finalStatus,
                        totalPages: counters.totalPages,
                        pagesProcessed: counters.pagesProcessed,
                        totalFetched: counters.totalFetched,
                        apiReportedTotal: counters.apiReportedTotal,
                        newProperties: counters.newProperties,
                        updatedProperties: counters.updatedProperties,
                        unchangedProperties: counters.unchangedProperties,
                        failedProperties: counters.failedProperties,
                        deactivatedProperties: counters.deactivatedProperties,
                        failedPages: counters.failedPages,
                        errors: counters.errors
                    }
                }
            );
        }

        const activeCountInDb = await Property.countDocuments({ isActive: true });

        logger.section(finalStatus === "success" ? "FULL SYNCHRONIZATION COMPLETED SUCCESSFULLY" : "SYNCHRONIZATION COMPLETED WITH WARNINGS");
        console.log(`Execution Time        : ${(executionTimeMs / 1000).toFixed(2)}s`);
        console.log(`API Reported Total    : ${counters.apiReportedTotal}`);
        console.log(`API Total Pages       : ${counters.totalPages}`);
        console.log(`Pages Processed       : ${counters.pagesProcessed} / ${counters.totalPages}`);
        console.log(`Total Records Fetched : ${counters.totalFetched}`);
        console.log(`New Properties        : ${counters.newProperties}`);
        console.log(`Updated Properties    : ${counters.updatedProperties}`);
        console.log(`Unchanged Properties  : ${counters.unchangedProperties}`);
        console.log(`Failed Records        : ${counters.failedProperties}`);
        console.log(`Failed Pages          : [${counters.failedPages.join(", ")}]`);
        console.log(`Deactivated Listings  : ${counters.deactivatedProperties}`);
        console.log(`Active in MongoDB     : ${activeCountInDb}`);
        logger.divider();

        return {
            success: finalStatus === "success",
            status: finalStatus,
            counters,
            activeCountInDb,
            executionTimeMs
        };
    } catch (fatalError) {
        logger.error(`\nCRITICAL SYNC FAILURE: ${fatalError.message}`);

        if (syncLog) {
            await SyncLog.updateOne(
                { _id: syncLog._id },
                {
                    $set: {
                        syncFinishedAt: new Date(),
                        executionTimeMs: Date.now() - startTimeMs,
                        status: "failed",
                        failedPages: counters.failedPages,
                        errors: [
                            ...counters.errors,
                            {
                                message: fatalError.message,
                                timestamp: new Date()
                            }
                        ]
                    }
                }
            );
        }

        throw fatalError;
    } finally {
        await closePlaywrightEngine();
    }
}

/**
 * Crawls all 36 Indian States & Union Territories sequentially (State-by-State)
 * to bypass Elasticsearch's 10,000-record single-query pagination cap.
 */
async function runAllStatesSync({ isTest = false, maxPagesPerState = null } = {}) {
    logger.section(`STARTING STATE-BY-STATE ALL-INDIA SYNC (${config.ALL_STATES.length} STATES & UTs)`);
    const summary = [];
    for (const st of config.ALL_STATES) {
        if (isShuttingDown) break;
        logger.info(`\n>>> Syncing State: ${st.stateName} (stateId: ${st.stateId}) <<<`);
        try {
            const res = await runSync({
                isTest,
                maxPages: maxPagesPerState,
                stateId: st.stateId
            });
            summary.push({ stateName: st.stateName, stateId: st.stateId, ...res.counters });
        } catch (err) {
            logger.error(`Failed syncing state ${st.stateName} (stateId: ${st.stateId}): ${err.message}`);
        }
    }
    return summary;
}

// Standalone execution check
if (require.main === module) {
    const isTest = process.argv.includes("--test");
    const byState = process.argv.includes("--by-state") || process.argv.includes("--all-states");
    const maxPagesArg = process.argv.find(arg => arg.startsWith("--max-pages="));
    const maxPages = maxPagesArg ? parseInt(maxPagesArg.split("=")[1], 10) : null;
    const stateIdArg = process.argv.find(arg => arg.startsWith("--state-id="));
    const stateId = stateIdArg ? parseInt(stateIdArg.split("=")[1], 10) : config.defaultSearch.stateId;

    const jobPromise = byState
        ? runAllStatesSync({ isTest, maxPagesPerState: maxPages })
        : runSync({ isTest, maxPages, stateId });

    jobPromise
        .then(() => {
            logger.info("Process finished. Disconnecting from MongoDB...");
            return mongoose.disconnect();
        })
        .then(() => {
            logger.success("Clean exit.");
            process.exit(0);
        })
        .catch(err => {
            logger.error(`Sync script terminated with error: ${err.message}`);
            mongoose.disconnect().finally(() => process.exit(1));
        });
}

module.exports = {
    runSync,
    runAllStatesSync
};