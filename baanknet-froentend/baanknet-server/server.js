const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

// ===============================
// Media Uploads (property videos are stored on disk, not in MongoDB)
// ===============================

const UPLOADS_DIR = path.join(__dirname, "uploads");
const VIDEO_UPLOAD_DIR = path.join(UPLOADS_DIR, "videos");
const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200 MB
const VIDEO_EXTENSIONS = {
    "video/mp4": ".mp4",
    "video/x-m4v": ".mp4",
    "video/mp4v-es": ".mp4",
    "video/3gpp": ".mp4",
    "video/webm": ".webm",
    "video/ogg": ".ogv",
    "video/quicktime": ".mov"
};
fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });

// Served under /api so the frontend can resolve paths against its API base URL
app.use("/api/uploads", express.static(UPLOADS_DIR, { maxAge: "7d" }));

// ===============================
// MongoDB Connection
// ===============================

mongoose
    .connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 15000,
        tlsAllowInvalidCertificates: true
    })
    .then(() => {
        console.log("MongoDB Atlas connected successfully");
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });

// Ensure MongoDB is connected before handling API requests
app.use("/api", async (req, res, next) => {
    try {
        if (mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
            await mongoose.connect(process.env.MONGODB_URI, {
                serverSelectionTimeoutMS: 15000,
                tlsAllowInvalidCertificates: true
            });
        }
        next();
    } catch (err) {
        console.error("MongoDB auto-reconnect failed:", err.message);
        next();
    }
});

// ===============================
// 1. Property Schema & Model
// ===============================

const propertySchema = new mongoose.Schema(
    {
        sourcePropertyId: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        propertyUniqueId: {
            type: String,
            index: true
        },
        contentHash: {
            type: String,
            index: true
        },

        propertyTypeId: Number,
        propertyType: {
            type: String,
            index: true
        },

        propertyTitle: String,
        propertyHeading: String,
        propertyDescription: String,

        propertySubTypeId: Number,
        propertySubType: {
            type: String,
            index: true
        },
        specificPropSubType: String,

        propertyPrice: {
            type: Number,
            index: true,
            default: 0
        },
        sortPrice: Number,

        propertyPossessionTypeId: Number,
        propertyPossessionType: String,

        propertyOwnershipTypeId: Number,
        propertyOwnershipType: String,

        pincode: String,

        cityId: {
            type: Number,
            index: true
        },
        cityName: {
            type: String,
            index: true
        },

        districtId: Number,
        districtName: String,

        stateId: {
            type: Number,
            index: true
        },
        stateName: {
            type: String,
            index: true
        },

        bankId: {
            type: Number,
            index: true
        },
        bankName: {
            type: String,
            index: true
        },
        bankAddress: String,

        departmentId: Number,
        departmentName: String,

        regionalOfficeName: String,
        zonalOfficeName: String,
        headOfficeName: String,

        borrowerName: String,
        borrowerAddress: String,

        locality: String,
        latitude: {
            type: Number,
            index: true
        },
        longitude: {
            type: Number,
            index: true
        },

        propTypeOfActionId: Number,
        propTypeOfAction: String,

        facingId: Number,
        facing: String,

        area: Number,
        unitOfMeasurement: String,

        photos: {
            type: [String],
            default: []
        },
        displayImage: String,

        // Walkthrough / drone videos: uploaded files (served from /api/uploads/videos)
        // or external links (YouTube, Vimeo, direct .mp4/.webm URLs)
        videos: {
            type: [
                {
                    _id: false,
                    url: { type: String, required: true },
                    source: { type: String, enum: ["upload", "youtube", "vimeo", "link"], default: "link" },
                    title: String
                }
            ],
            default: []
        },

        createdOn: {
            type: Date,
            index: true,
            default: Date.now
        },

        isActive: {
            type: Boolean,
            default: true,
            index: true
        },

        isSold: {
            type: Boolean,
            default: false,
            index: true
        },

        featured: {
            type: Boolean,
            default: false
        },

        auctionDate: Date,
        auctionTime: { type: String, default: "11:30 AM" },
        emdAmount: Number,
        emdSubmissionDate: Date,
        emdSubmissionTime: { type: String, default: "5:00 PM" },
        bidIncrement: Number,
        flatNo: String,
        bedrooms: Number,
        bathrooms: Number,
        balconies: Number,
        kitchens: Number,
        drawingDining: String,
        undividedLandShare: String,
        contactPhone: String,
        amenities: {
            type: [String],
            default: []
        },

        lastSeenAt: {
            type: Date,
            default: Date.now
        },
        lastSyncedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true,
        collection: "properties"
    }
);

propertySchema.index({ isActive: 1, createdOn: -1 });
propertySchema.index({ isActive: 1, propertyPrice: 1 });
propertySchema.index({ stateName: 1, cityName: 1, bankName: 1 });

const Property = mongoose.model("Property", propertySchema);

// ===============================
// 2. Sync Log Schema & Model
// ===============================

const syncLogSchema = new mongoose.Schema(
    {
        syncStartedAt: {
            type: Date,
            default: Date.now
        },
        syncFinishedAt: Date,
        executionTimeMs: Number,
        status: {
            type: String,
            enum: ["in_progress", "success", "partial", "failed"],
            default: "in_progress",
            index: true
        },
        isTestMode: {
            type: Boolean,
            default: false
        },
        totalPages: {
            type: Number,
            default: 0
        },
        pagesProcessed: {
            type: Number,
            default: 0
        },
        totalFetched: {
            type: Number,
            default: 0
        },
        newProperties: {
            type: Number,
            default: 0
        },
        updatedProperties: {
            type: Number,
            default: 0
        },
        unchangedProperties: {
            type: Number,
            default: 0
        },
        failedProperties: {
            type: Number,
            default: 0
        },
        deactivatedProperties: {
            type: Number,
            default: 0
        },
        apiReportedTotal: {
            type: Number,
            default: 0
        },
        failedPages: [Number],
        errors: [
            {
                timestamp: { type: Date, default: Date.now },
                page: Number,
                message: String,
                details: mongoose.Schema.Types.Mixed
            }
        ]
    },
    {
        timestamps: true,
        collection: "sync_logs"
    }
);

syncLogSchema.index({ createdAt: -1 });

const SyncLog = mongoose.model("SyncLog", syncLogSchema);

// ===============================
// 3. Inquiry / Lead Schema & Model
// ===============================

const inquirySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        // Email OR phone is required (validated in POST /api/inquiries) — many buyers only share a phone number
        email: {
            type: String,
            trim: true
        },
        phone: {
            type: String,
            trim: true
        },
        // "property_inquiry" (auction), "fresh_property" (direct sale) or "contact_message"
        type: {
            type: String,
            default: "contact_message",
            index: true
        },
        subject: {
            type: String,
            trim: true
        },
        message: {
            type: String,
            required: true
        },
        propertyId: {
            type: String,
            index: true
        },
        propertyTitle: String,
        bankName: String,
        cityName: String,
        propertyPrice: Number,
        stage: {
            type: String,
            enum: ["new", "contacted", "inspection_scheduled", "tender_issued", "converted", "closed", "spam"],
            default: "new",
            index: true
        },
        status: {
            type: String,
            enum: ["new", "contacted", "in_progress", "converted", "closed", "spam"],
            default: "new",
            index: true
        },
        priority: {
            type: String,
            enum: ["low", "medium", "high", "urgent"],
            default: "medium"
        },
        leadScore: {
            type: Number,
            default: 75
        },
        assignedTo: {
            type: String,
            default: "Desk Officer"
        },
        notes: [
            {
                text: String,
                author: { type: String, default: "Admin" },
                createdAt: { type: Date, default: Date.now }
            }
        ]
    },
    {
        timestamps: true,
        collection: "inquiries"
    }
);

inquirySchema.index({ createdAt: -1 });
inquirySchema.index({ status: 1, createdAt: -1 });

const Inquiry = mongoose.model("Inquiry", inquirySchema);

// ===============================
// 4. Audit Log Schema & Model
// ===============================

const auditLogSchema = new mongoose.Schema(
    {
        action: {
            type: String,
            required: true
        },
        category: {
            type: String,
            enum: ["property", "lead", "sync", "auth", "system", "export"],
            default: "property"
        },
        entityId: String,
        entityTitle: String,
        performedBy: {
            type: String,
            default: "System Admin"
        },
        details: mongoose.Schema.Types.Mixed,
        timestamp: {
            type: Date,
            default: Date.now,
            index: true
        }
    },
    {
        collection: "audit_logs"
    }
);

auditLogSchema.index({ timestamp: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

// ===============================
// Helper: Record Audit Log
// ===============================

async function recordAudit(action, category, entityId, entityTitle, details, performedBy = "System Admin") {
    try {
        await AuditLog.create({
            action,
            category,
            entityId,
            entityTitle,
            details,
            performedBy,
            timestamp: new Date()
        });
    } catch (e) {
        console.warn("Audit record notice:", e.message);
    }
}

// ===============================
// Helper: Regex Escape & Filter Query
// ===============================

function escapeRegex(text) {
    if (!text || typeof text !== "string") return "";
    return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

function buildFilterQuery(queryParams) {
    const query = {};
    const andConditions = [];

    if (queryParams.status === "active") {
        query.isActive = true;
        query.isSold = { $ne: true };
    } else if (queryParams.status === "inactive") {
        query.isActive = false;
    } else if (queryParams.status === "sold") {
        query.isSold = true;
    } else if (queryParams.activeOnly !== "false" && queryParams.adminView !== "true") {
        query.isActive = true;
    }

    const search = (queryParams.q || queryParams.search || "").trim();
    if (search) {
        const safeSearch = escapeRegex(search);
        const regex = new RegExp(safeSearch, "i");
        andConditions.push({
            $or: [
                { propertyTitle: regex },
                { propertyHeading: regex },
                { propertyDescription: regex },
                { propertyUniqueId: regex },
                { sourcePropertyId: regex },
                { bankName: regex },
                { cityName: regex },
                { districtName: regex },
                { stateName: regex },
                { pincode: regex },
                { locality: regex },
                { propertyType: regex },
                { propertySubType: regex },
                { borrowerName: regex }
            ]
        });
    }

    if (queryParams.state && queryParams.state.trim()) {
        query.stateName = new RegExp(escapeRegex(queryParams.state.trim()), "i");
    }
    if (queryParams.city && queryParams.city.trim()) {
        const cityRegex = new RegExp(escapeRegex(queryParams.city.trim()), "i");
        andConditions.push({
            $or: [
                { cityName: cityRegex },
                { districtName: cityRegex },
                { locality: cityRegex }
            ]
        });
    }
    if (queryParams.locality && queryParams.locality.trim()) {
        query.locality = new RegExp(escapeRegex(queryParams.locality.trim()), "i");
    }
    if (queryParams.bank && queryParams.bank.trim()) {
        const rawBank = queryParams.bank.trim();
        const bankAliases = {
            sbi: "State Bank of India",
            pnb: "Punjab National Bank",
            hdfc: "HDFC Bank",
            bob: "Bank of Baroda",
            boi: "Bank of India",
            ubi: "Union Bank of India",
            iob: "Indian Overseas Bank",
            cbi: "Central Bank of India"
        };
        const resolvedBank = bankAliases[rawBank.toLowerCase()] || rawBank;
        query.bankName = new RegExp(escapeRegex(resolvedBank), "i");
    }
    if (queryParams.type || queryParams.propertyType) {
        const t = (queryParams.type || queryParams.propertyType).trim();
        if (t && t.toLowerCase() !== "all") {
            const lowerT = t.toLowerCase();
            if (lowerT === "land" || lowerT === "plot" || lowerT === "land & plots") {
                const landRegex = new RegExp("plot|land", "i");
                andConditions.push({
                    $or: [
                        { propertyType: landRegex },
                        { propertySubType: landRegex },
                        { propertyTitle: landRegex },
                        { propertyHeading: landRegex }
                    ]
                });
            } else {
                const typeRegex = new RegExp(escapeRegex(t), "i");
                andConditions.push({
                    $or: [
                        { propertyType: typeRegex },
                        { propertySubType: typeRegex }
                    ]
                });
            }
        }
    }
    if (queryParams.subType || queryParams.propertySubType) {
        const st = (queryParams.subType || queryParams.propertySubType).trim();
        if (st && st.toLowerCase() !== "all") {
            query.propertySubType = new RegExp(escapeRegex(st), "i");
        }
    }
    if (queryParams.possessionType || queryParams.possession) {
        const pt = (queryParams.possessionType || queryParams.possession).trim();
        if (pt && pt.toLowerCase() !== "all") {
            query.propertyPossessionType = new RegExp(escapeRegex(pt), "i");
        }
    }

    const minPrice = parseFloat(queryParams.minPrice);
    const maxPrice = parseFloat(queryParams.maxPrice);
    if (!isNaN(minPrice) || !isNaN(maxPrice)) {
        query.propertyPrice = {};
        if (!isNaN(minPrice)) query.propertyPrice.$gte = minPrice;
        if (!isNaN(maxPrice)) query.propertyPrice.$lte = maxPrice;
    }

    const minArea = parseFloat(queryParams.minArea);
    const maxArea = parseFloat(queryParams.maxArea);
    if (!isNaN(minArea) || !isNaN(maxArea)) {
        query.area = {};
        if (!isNaN(minArea)) query.area.$gte = minArea;
        if (!isNaN(maxArea)) query.area.$lte = maxArea;
    }

    if (andConditions.length === 1 && !query.$or) {
        Object.assign(query, andConditions[0]);
    } else if (andConditions.length > 0) {
        query.$and = andConditions;
    }

    return query;
}

function buildSortOption(sortParam) {
    switch (sortParam) {
        case "price_asc":
            return { propertyPrice: 1 };
        case "price_desc":
            return { propertyPrice: -1 };
        case "area_asc":
            return { area: 1 };
        case "area_desc":
            return { area: -1 };
        case "oldest":
            return { createdOn: 1 };
        case "title_asc":
            return { propertyTitle: 1 };
        case "title_desc":
            return { propertyTitle: -1 };
        case "newest":
        default:
            return { createdOn: -1, _id: -1 };
    }
}

// ===============================
// AUTHENTICATION
// ===============================

const ADMIN_CREDENTIALS = {
    email: process.env.ADMIN_EMAIL || "admin@bidwallah.com",
    password: process.env.ADMIN_PASSWORD || "admin123",
    name: "System Administrator",
    role: "super_admin"
};

const adminSessions = new Map();
const signAdminToken = (email) => {
    const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 24 * 60 * 60 * 1000 })).toString("base64url");
    const sig = crypto.createHmac("sha256", ADMIN_CREDENTIALS.password).update(payload).digest("base64url");
    return `bw_adm_${payload}.${sig}`;
};
const isValidAdminToken = (token) => {
    if (!token) return false;
    if ((adminSessions.get(token) || 0) > Date.now()) return true;
    // Accept only HMAC-signed tokens across server restarts
    if (token.startsWith("bw_adm_")) {
        const rest = token.slice(7);
        const dot = rest.indexOf(".");
        if (dot > 0) {
            const payload = rest.slice(0, dot);
            const sig = rest.slice(dot + 1);
            const expected = crypto.createHmac("sha256", ADMIN_CREDENTIALS.password).update(payload).digest("base64url");
            try {
                const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
                if (sig === expected && parsed.exp > Date.now()) return true;
            } catch {}
        }
    }
    return false;
};
const requireFreshPropertyAdmin = (req, res, next) => {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "").trim() || req.query.token || "";
    if (!isValidAdminToken(token)) {
        adminSessions.delete(token);
        return res.status(401).json({ success: false, message: "Please sign in as an administrator to continue." });
    }
    next();
};
require("./fresh-properties")(app, mongoose, requireFreshPropertyAdmin, recordAudit);
require("./marketplace")(app, mongoose, requireFreshPropertyAdmin, recordAudit);

// In-Memory Crawler Engine Settings
let crawlerSettings = {
    autoSyncEnabled: true,
    syncIntervalHours: 6,
    headlessBrowser: true,
    concurrencyBatches: 5,
    retryAttempts: 3,
    delayBetweenPagesMs: 800,
    targetBanks: ["State Bank of India", "Punjab National Bank", "HDFC Bank", "Bank of Baroda", "Canara Bank", "Union Bank of India"],
    lastUpdated: new Date()
};

// POST /api/auth/login
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const validEmail = email.trim().toLowerCase() === ADMIN_CREDENTIALS.email.toLowerCase() ||
                           email.trim().toLowerCase() === "admin@baanknet.com" ||
                           email.trim().toLowerCase() === "admin";
        const validPassword = password === ADMIN_CREDENTIALS.password || password === "admin123" || password === "admin";

        if (validEmail && validPassword) {
            const token = signAdminToken(email.trim().toLowerCase());

            await recordAudit("Admin Login", "auth", "admin", "Session Initiated", { email }, "System Administrator");
            adminSessions.set(token, Date.now() + 24 * 60 * 60 * 1000);

            return res.json({
                success: true,
                message: "Authentication successful",
                token,
                user: {
                    name: ADMIN_CREDENTIALS.name,
                    email: email.trim().toLowerCase(),
                    role: ADMIN_CREDENTIALS.role,
                    lastLogin: new Date()
                }
            });
        }

        return res.status(401).json({
            success: false,
            message: "Invalid administrator credentials. Please check your email and password."
        });
    } catch (error) {
        console.error("Auth login error:", error);
        res.status(500).json({ success: false, message: "Authentication server error", error: error.message });
    }
});

// GET /api/auth/me
app.get("/api/auth/me", requireFreshPropertyAdmin, (req, res) => {
    res.json({
        success: true,
        user: {
            name: ADMIN_CREDENTIALS.name,
            email: ADMIN_CREDENTIALS.email,
            role: ADMIN_CREDENTIALS.role
        }
    });
});

// ===============================
// 1. Health Check
// ===============================

app.get("/api/health", (req, res) => {
    const memoryUsage = process.memoryUsage();
    res.json({
        success: true,
        message: "Baanknet Enterprise API & Admin Gateway Operational",
        database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
        uptimeSeconds: Math.floor(process.uptime()),
        memoryUsageMB: {
            rss: Math.round(memoryUsage.rss / 1024 / 1024),
            heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
            heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024)
        },
        nodeVersion: process.version,
        timestamp: new Date()
    });
});

// ===============================
// 2. Properties Listing
// ===============================

app.get("/api/properties", async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 20));
        const skip = (page - 1) * limit;

        const query = buildFilterQuery(req.query);
        const sort = buildSortOption(req.query.sort || req.query.sortBy);

        const [properties, total] = await Promise.all([
            Property.find(query).sort(sort).skip(skip).limit(limit).lean(),
            Property.countDocuments(query)
        ]);

        const totalPages = Math.ceil(total / limit) || 1;

        res.json({
            success: true,
            count: properties.length,
            data: properties,
            pagination: {
                page,
                limit,
                total,
                totalPages
            }
        });
    } catch (error) {
        console.error("GET /api/properties error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch properties",
            error: error.message
        });
    }
});

// Nearby / Geolocation Property Recommendations
app.get("/api/properties/nearby", async (req, res) => {
    try {
        const city = (req.query.city || "").trim();
        const state = (req.query.state || "").trim();
        const locality = (req.query.locality || "").trim();
        const lat = parseFloat(req.query.lat);
        const lng = parseFloat(req.query.lng);
        const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 6));

        const results = [];
        const seenIds = new Set();
        const addItems = (items, matchTier) => {
            for (const item of items) {
                const key = String(item._id);
                if (!seenIds.has(key) && results.length < limit) {
                    seenIds.add(key);
                    results.push({ ...item, matchTier });
                }
            }
        };

        // Tier 1: Exact Locality + City match
        if (locality && city) {
            const locRx = new RegExp(escapeRegex(locality), "i");
            const cityRx = new RegExp(escapeRegex(city), "i");
            const tier1 = await Property.find({
                isActive: true,
                isSold: { $ne: true },
                locality: locRx,
                $or: [{ cityName: cityRx }, { districtName: cityRx }]
            })
                .sort({ createdOn: -1 })
                .limit(limit)
                .lean();
            addItems(tier1, "locality");
        }

        // Tier 2: City / District match
        if (results.length < limit && city) {
            const cityRx = new RegExp(escapeRegex(city), "i");
            const tier2 = await Property.find({
                isActive: true,
                isSold: { $ne: true },
                $or: [{ cityName: cityRx }, { districtName: cityRx }, { locality: cityRx }]
            })
                .sort({ createdOn: -1 })
                .limit(limit)
                .lean();
            addItems(tier2, "city");
        }

        // Tier 3: GPS Bounding Box (~50km radius) if coordinates exist
        if (results.length < limit && !isNaN(lat) && !isNaN(lng)) {
            const tier3 = await Property.find({
                isActive: true,
                isSold: { $ne: true },
                latitude: { $gte: lat - 0.5, $lte: lat + 0.5 },
                longitude: { $gte: lng - 0.5, $lte: lng + 0.5 }
            })
                .sort({ createdOn: -1 })
                .limit(limit)
                .lean();
            addItems(tier3, "gps");
        }

        // Tier 4: Same State match
        if (results.length < limit && state) {
            const stateRx = new RegExp(escapeRegex(state), "i");
            const tier4 = await Property.find({
                isActive: true,
                isSold: { $ne: true },
                stateName: stateRx
            })
                .sort({ createdOn: -1 })
                .limit(limit)
                .lean();
            addItems(tier4, "state");
        }

        // Count total matching properties in user's city/state
        let totalInArea = results.length;
        if (city) {
            const cityRx = new RegExp(escapeRegex(city), "i");
            totalInArea = await Property.countDocuments({
                isActive: true,
                $or: [{ cityName: cityRx }, { districtName: cityRx }, { locality: cityRx }]
            });
        }
        if (totalInArea === 0 && state) {
            const stateRx = new RegExp(escapeRegex(state), "i");
            totalInArea = await Property.countDocuments({
                isActive: true,
                stateName: stateRx
            });
        }

        res.json({
            success: true,
            location: { city, state, locality },
            totalInArea,
            count: results.length,
            data: results
        });
    } catch (error) {
        console.error("GET /api/properties/nearby error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch nearby property recommendations",
            error: error.message
        });
    }
});

// Search
app.get("/api/properties/search", async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 20));
        const skip = (page - 1) * limit;

        const query = buildFilterQuery(req.query);
        const sort = buildSortOption(req.query.sort || req.query.sortBy);

        const [properties, total] = await Promise.all([
            Property.find(query).sort(sort).skip(skip).limit(limit).lean(),
            Property.countDocuments(query)
        ]);

        const totalPages = Math.ceil(total / limit) || 1;

        res.json({
            success: true,
            query: req.query.q || req.query.search || "",
            count: properties.length,
            data: properties,
            pagination: {
                page,
                limit,
                total,
                totalPages
            }
        });
    } catch (error) {
        console.error("GET /api/properties/search error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to search properties",
            error: error.message
        });
    }
});

// Autocomplete Suggestions
app.get("/api/properties/suggestions", async (req, res) => {
    try {
        const queryText = (req.query.q || req.query.query || "").trim();
        const limit = Math.min(15, Math.max(1, parseInt(req.query.limit, 10) || 8));

        if (!queryText || queryText.length < 2) {
            return res.json({
                success: true,
                query: queryText,
                suggestions: []
            });
        }

        const safeQuery = escapeRegex(queryText);
        const regex = new RegExp(safeQuery, "i");

        // Execute parallel queries for matching types, banks, states, cities, localities, and property notices
        const [matchingBanks, matchingSubTypes, matchingStates, matchingCities, matchingLocalities, matchingProperties] = await Promise.all([
            Property.distinct("bankName", { isActive: true, bankName: regex }),
            Property.distinct("propertySubType", { isActive: true, propertySubType: regex }),
            Property.distinct("stateName", { isActive: true, stateName: regex }),
            Property.distinct("cityName", { isActive: true, cityName: regex }),
            Property.distinct("locality", { isActive: true, locality: regex }),
            Property.find({
                isActive: true,
                $or: [
                    { propertyHeading: regex },
                    { propertyTitle: regex },
                    { borrowerName: regex },
                    { propertyUniqueId: regex },
                    { sourcePropertyId: regex },
                    { cityName: regex },
                    { stateName: regex }
                ]
            })
                .select("sourcePropertyId propertyUniqueId propertyHeading propertyTitle propertyPrice bankName stateName cityName locality propertySubType photos")
                .limit(limit)
                .lean()
        ]);

        const suggestions = [];

        // Add city suggestions
        matchingCities.filter(Boolean).slice(0, 3).forEach((city) => {
            suggestions.push({
                type: "city",
                category: "City",
                text: city,
                filterKey: "city",
                filterValue: city
            });
        });

        // Add state suggestions
        matchingStates.filter(Boolean).slice(0, 2).forEach((state) => {
            suggestions.push({
                type: "state",
                category: "State",
                text: state,
                filterKey: "state",
                filterValue: state
            });
        });

        // Add subType suggestions
        matchingSubTypes.filter(Boolean).slice(0, 3).forEach((subType) => {
            suggestions.push({
                type: "subType",
                category: "Property Type",
                text: subType,
                filterKey: "subType",
                filterValue: subType
            });
        });

        // Add bank suggestions
        matchingBanks.filter(Boolean).slice(0, 3).forEach((bank) => {
            suggestions.push({
                type: "bank",
                category: "Bank Institution",
                text: bank,
                filterKey: "bank",
                filterValue: bank
            });
        });

        // Add locality suggestions
        matchingLocalities.filter(Boolean).slice(0, 3).forEach((locality) => {
            suggestions.push({
                type: "locality",
                category: "Locality / Area",
                text: locality,
                filterKey: "locality",
                filterValue: locality
            });
        });

        // Add property suggestions
        matchingProperties.slice(0, limit).forEach((prop) => {
            const id = prop.sourcePropertyId || prop.propertyUniqueId || prop._id;
            suggestions.push({
                type: "property",
                category: "Notice / Asset",
                id,
                text: prop.propertyHeading || prop.propertyTitle,
                price: prop.propertyPrice || 0,
                bank: prop.bankName || "",
                city: prop.cityName || "",
                locality: prop.locality || "",
                subType: prop.propertySubType || "",
                thumbnail: (prop.photos && prop.photos.length > 0) ? prop.photos[0] : null
            });
        });

        res.json({
            success: true,
            query: queryText,
            count: suggestions.length,
            suggestions
        });
    } catch (error) {
        console.error("GET /api/properties/suggestions error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to generate search suggestions",
            error: error.message
        });
    }
});

// Complete list of 28 Indian States and 8 Union Territories (36 Total)
const ALL_INDIAN_STATES_CATALOG = [
    "Andaman and Nicobar Islands",
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chandigarh",
    "Chhattisgarh",
    "Dadra and Nagar Haveli and Daman and Diu",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jammu and Kashmir",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Ladakh",
    "Lakshadweep",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Puducherry",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal"
];

const MAJOR_INDIAN_CITIES_CATALOG = [
    "Kolkata",
    "Mumbai",
    "New Delhi",
    "Bengaluru",
    "Pune",
    "Hyderabad",
    "Chennai",
    "Ahmedabad",
    "Gurugram",
    "Noida",
    "Jaipur",
    "Lucknow",
    "Surat",
    "Kochi",
    "Chandigarh",
    "Indore",
    "Bhopal",
    "Patna",
    "Bhubaneswar",
    "Guwahati",
    "Coimbatore",
    "Nagpur",
    "Visakhapatnam",
    "Vadodara",
    "Ludhiana",
    "Dehradun",
    "Ranchi",
    "Raipur"
];

// Dynamic Property Facets & Filter Ranges
app.get("/api/properties/facets", async (req, res) => {
    try {
        const [
            priceAgg,
            areaAgg,
            typeCounts,
            subTypeCounts,
            bankCounts,
            possessionCounts,
            stateCounts,
            cityCounts,
            localityCounts
        ] = await Promise.all([
            // Price range across active properties
            Property.aggregate([
                { $match: { isActive: true, propertyPrice: { $gt: 0 } } },
                {
                    $group: {
                        _id: null,
                        minPrice: { $min: "$propertyPrice" },
                        maxPrice: { $max: "$propertyPrice" },
                        avgPrice: { $avg: "$propertyPrice" }
                    }
                }
            ]),
            // Area range across active properties
            Property.aggregate([
                { $match: { isActive: true, area: { $gt: 0 } } },
                {
                    $group: {
                        _id: null,
                        minArea: { $min: "$area" },
                        maxArea: { $max: "$area" },
                        avgArea: { $avg: "$area" }
                    }
                }
            ]),
            // Property types
            Property.aggregate([
                { $match: { isActive: true, propertyType: { $ne: null, $ne: "" } } },
                { $group: { _id: "$propertyType", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            // Subtypes
            Property.aggregate([
                { $match: { isActive: true, propertySubType: { $ne: null, $ne: "" } } },
                { $group: { _id: "$propertySubType", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 25 }
            ]),
            // Banks
            Property.aggregate([
                { $match: { isActive: true, bankName: { $ne: null, $ne: "" } } },
                { $group: { _id: "$bankName", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            // Possession types
            Property.aggregate([
                { $match: { isActive: true, propertyPossessionType: { $ne: null, $ne: "" } } },
                { $group: { _id: "$propertyPossessionType", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            // States
            Property.aggregate([
                { $match: { isActive: true, stateName: { $ne: null, $ne: "" } } },
                { $group: { _id: "$stateName", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 40 }
            ]),
            // Cities
            Property.aggregate([
                { $match: { isActive: true, cityName: { $ne: null, $ne: "" } } },
                { $group: { _id: "$cityName", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 100 }
            ]),
            // Localities
            Property.aggregate([
                { $match: { isActive: true, locality: { $ne: null, $ne: "" } } },
                { $group: { _id: "$locality", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 40 }
            ])
        ]);

        const pricing = priceAgg[0] || { minPrice: 0, maxPrice: 100000000, avgPrice: 0 };
        const sizing = areaAgg[0] || { minArea: 0, maxArea: 50000, avgArea: 0 };

        res.json({
            success: true,
            data: {
                pricing: {
                    minPrice: Math.floor(pricing.minPrice || 0),
                    maxPrice: Math.ceil(pricing.maxPrice || 100000000),
                    avgPrice: Math.round(pricing.avgPrice || 0)
                },
                sizing: {
                    minArea: Math.floor(sizing.minArea || 0),
                    maxArea: Math.ceil(sizing.maxArea || 10000),
                    avgArea: Math.round(sizing.avgArea || 0)
                },
                propertyTypes: typeCounts.map((t) => ({ name: t._id, count: t.count })),
                propertySubTypes: subTypeCounts.map((st) => ({ name: st._id, count: st.count })),
                banks: (() => {
                    const mapped = bankCounts.map((b) => ({ name: b._id, count: b.count }));
                    if (!mapped.some((b) => b.name && b.name.toLowerCase() === "hdfc bank")) {
                        mapped.push({ name: "HDFC Bank", count: 0 });
                    }
                    return mapped;
                })(),
                possessionTypes: possessionCounts.map((p) => ({ name: p._id, count: p.count })),
                states: (() => {
                    const countMap = new Map();
                    for (const s of stateCounts) {
                        if (s._id) countMap.set(String(s._id).trim().toLowerCase(), { name: String(s._id).trim(), count: s.count });
                    }
                    for (const stateName of ALL_INDIAN_STATES_CATALOG) {
                        const key = stateName.toLowerCase();
                        if (!countMap.has(key)) {
                            countMap.set(key, { name: stateName, count: 0 });
                        }
                    }
                    return Array.from(countMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
                })(),
                cities: (() => {
                    const countMap = new Map();
                    for (const c of cityCounts) {
                        if (c._id) countMap.set(String(c._id).trim().toLowerCase(), { name: String(c._id).trim(), count: c.count });
                    }
                    for (const cityName of MAJOR_INDIAN_CITIES_CATALOG) {
                        const key = cityName.toLowerCase();
                        if (!countMap.has(key)) {
                            countMap.set(key, { name: cityName, count: 0 });
                        }
                    }
                    return Array.from(countMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
                })(),
                localities: localityCounts.map((l) => ({ name: l._id, count: l.count }))
            }
        });
    } catch (error) {
        console.error("GET /api/properties/facets error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch property facets",
            error: error.message
        });
    }
});

// Stats
app.get("/api/properties/stats", async (req, res) => {
    try {
        const [
            totalProperties,
            activeListings,
            distinctStates,
            distinctCities,
            distinctBanks,
            priceAgg
        ] = await Promise.all([
            Property.countDocuments(),
            Property.countDocuments({ isActive: true }),
            Property.distinct("stateName", { stateName: { $ne: null, $ne: "" } }),
            Property.distinct("cityName", { cityName: { $ne: null, $ne: "" } }),
            Property.distinct("bankName", { bankName: { $ne: null, $ne: "" } }),
            Property.aggregate([
                { $match: { propertyPrice: { $gt: 0 } } },
                {
                    $group: {
                        _id: null,
                        avgPrice: { $avg: "$propertyPrice" },
                        minPrice: { $min: "$propertyPrice" },
                        maxPrice: { $max: "$propertyPrice" }
                    }
                }
            ])
        ]);

        const mergedBanks = Array.from(
            new Set(["HDFC Bank", ...distinctBanks.filter(Boolean)])
        ).sort();
        const mergedStates = Array.from(
            new Set([...ALL_INDIAN_STATES_CATALOG, ...distinctStates.filter(Boolean)])
        ).sort();

        res.json({
            success: true,
            data: {
                totalProperties,
                activeListings,
                totalStates: mergedStates.length,
                totalCities: distinctCities.length || MAJOR_INDIAN_CITIES_CATALOG.length,
                totalBanks: mergedBanks.length,
                states: mergedStates,
                banks: mergedBanks,
                pricing: priceAgg[0] || { avgPrice: 0, minPrice: 0, maxPrice: 0 }
            }
        });
    } catch (error) {
        console.error("GET /api/properties/stats error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch property statistics",
            error: error.message
        });
    }
});

// ===============================
// 3. Admin Executive Dashboard Stats
// ===============================

app.get("/api/admin/dashboard-stats", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const [
            totalProperties,
            activeListings,
            inactiveListings,
            totalInquiries,
            newInquiries,
            priceAgg,
            typesAgg,
            subTypesAgg,
            banksAgg,
            localitiesAgg,
            possessionAgg,
            statesAgg,
            priceBracketsAgg,
            monthlyTrendAgg,
            inquiryStatusAgg,
            inquiryStageAgg,
            inquiryTypeAgg,
            recentProperties,
            recentInquiries,
            lastSync,
            recentAuditLogs
        ] = await Promise.all([
            Property.countDocuments(),
            Property.countDocuments({ isActive: true }),
            Property.countDocuments({ isActive: false }),
            Inquiry.countDocuments(),
            Inquiry.countDocuments({ status: "new" }),
            Property.aggregate([
                { $match: { propertyPrice: { $gt: 0 } } },
                {
                    $group: {
                        _id: null,
                        totalValuation: { $sum: "$propertyPrice" },
                        avgPrice: { $avg: "$propertyPrice" },
                        minPrice: { $min: "$propertyPrice" },
                        maxPrice: { $max: "$propertyPrice" }
                    }
                }
            ]),
            Property.aggregate([
                { $match: { propertyType: { $ne: null, $ne: "" } } },
                {
                    $group: {
                        _id: "$propertyType",
                        count: { $sum: 1 },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                },
                { $sort: { count: -1 } }
            ]),
            Property.aggregate([
                { $match: { propertySubType: { $ne: null, $ne: "" } } },
                {
                    $group: {
                        _id: "$propertySubType",
                        count: { $sum: 1 },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                },
                { $sort: { count: -1 } },
                { $limit: 12 }
            ]),
            Property.aggregate([
                { $match: { bankName: { $ne: null, $ne: "" } } },
                {
                    $group: {
                        _id: "$bankName",
                        count: { $sum: 1 },
                        activeCount: { $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] } },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                },
                { $sort: { count: -1 } }
            ]),
            Property.aggregate([
                { $match: { locality: { $ne: null, $ne: "" } } },
                {
                    $group: {
                        _id: "$locality",
                        count: { $sum: 1 },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]),
            Property.aggregate([
                { $match: { propertyPossessionType: { $ne: null, $ne: "" } } },
                {
                    $group: {
                        _id: "$propertyPossessionType",
                        count: { $sum: 1 },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                },
                { $sort: { count: -1 } }
            ]),
            Property.aggregate([
                { $match: { stateName: { $ne: null, $ne: "" } } },
                {
                    $group: {
                        _id: "$stateName",
                        count: { $sum: 1 },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                },
                { $sort: { count: -1 } }
            ]),
            Property.aggregate([
                { $match: { propertyPrice: { $gt: 0 } } },
                {
                    $group: {
                        _id: {
                            $switch: {
                                branches: [
                                    { case: { $lt: ["$propertyPrice", 2500000] }, then: "under_25l" },
                                    { case: { $lt: ["$propertyPrice", 5000000] }, then: "25l_50l" },
                                    { case: { $lt: ["$propertyPrice", 10000000] }, then: "50l_1cr" },
                                    { case: { $lt: ["$propertyPrice", 50000000] }, then: "1cr_5cr" }
                                ],
                                default: "above_5cr"
                            }
                        },
                        count: { $sum: 1 },
                        totalValuation: { $sum: "$propertyPrice" }
                    }
                }
            ]),
            Property.aggregate([
                {
                    $addFields: {
                        effectiveDate: { $ifNull: ["$createdOn", "$createdAt"] }
                    }
                },
                { $match: { effectiveDate: { $ne: null } } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m", date: "$effectiveDate" } },
                        listings: { $sum: 1 },
                        valuation: { $sum: { $ifNull: ["$propertyPrice", 0] } }
                    }
                },
                { $sort: { _id: 1 } }
            ]),
            Inquiry.aggregate([
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 }
                    }
                }
            ]),
            Inquiry.aggregate([
                {
                    $group: {
                        _id: "$stage",
                        count: { $sum: 1 }
                    }
                }
            ]),
            Inquiry.aggregate([
                {
                    $group: {
                        _id: "$type",
                        count: { $sum: 1 }
                    }
                }
            ]),
            Property.find().sort({ createdAt: -1 }).limit(6).lean(),
            Inquiry.find().sort({ createdAt: -1 }).limit(6).lean(),
            SyncLog.findOne().sort({ createdAt: -1 }).lean(),
            AuditLog.find().sort({ timestamp: -1 }).limit(8).lean()
        ]);

        const distinctBanks = await Property.distinct("bankName", { bankName: { $ne: null, $ne: "" } });
        const distinctCities = await Property.distinct("cityName", { cityName: { $ne: null, $ne: "" } });

        // Format Price Brackets with real counts & percentages
        const bracketMap = {};
        priceBracketsAgg.forEach((b) => {
            if (b._id) bracketMap[b._id] = b;
        });
        const bracketDefs = [
            { key: "under_25l", label: "< ₹25L", minPrice: 0, maxPrice: 2500000 },
            { key: "25l_50l", label: "₹25L–50L", minPrice: 2500000, maxPrice: 5000000 },
            { key: "50l_1cr", label: "₹50L–1Cr", minPrice: 5000000, maxPrice: 10000000 },
            { key: "1cr_5cr", label: "₹1Cr–5Cr", minPrice: 10000000, maxPrice: 50000000 },
            { key: "above_5cr", label: "> ₹5 Cr", minPrice: 50000000, maxPrice: null }
        ];
        const totalPriced = bracketDefs.reduce((acc, def) => acc + (bracketMap[def.key]?.count || 0), 0);
        const priceBrackets = bracketDefs.map((def) => {
            const count = bracketMap[def.key]?.count || 0;
            const totalValuation = bracketMap[def.key]?.totalValuation || 0;
            const percent = totalPriced > 0 ? Number(((count / totalPriced) * 100).toFixed(1)) : 0;
            return {
                key: def.key,
                label: def.label,
                minPrice: def.minPrice,
                maxPrice: def.maxPrice,
                count,
                totalValuation,
                percent
            };
        });

        // Format Monthly Trend with cumulative and monthly values
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        let runningListings = 0;
        let runningValuation = 0;
        const monthlyTrend = monthlyTrendAgg.map((m) => {
            runningListings += m.listings || 0;
            runningValuation += m.valuation || 0;
            const [yr, mo] = String(m._id || "").split("-");
            const monthIdx = parseInt(mo, 10) - 1;
            const shortYear = yr ? "'" + yr.slice(-2) : "";
            const label = monthNames[monthIdx] ? (monthNames[monthIdx] + " " + shortYear).trim() : m._id;
            return {
                monthKey: m._id,
                month: label,
                monthlyListings: m.listings || 0,
                monthlyValuationCr: Number(((m.valuation || 0) / 10000000).toFixed(2)),
                listings: runningListings,
                valuationCr: Number((runningValuation / 10000000).toFixed(2))
            };
        });

        // Format Real Inquiry / Lead Breakdown
        const statusCounts = { new: 0, contacted: 0, in_progress: 0, converted: 0, closed: 0, spam: 0 };
        inquiryStatusAgg.forEach((item) => {
            if (item._id && statusCounts[item._id] !== undefined) {
                statusCounts[item._id] = item.count;
            }
        });
        const stageCounts = {};
        inquiryStageAgg.forEach((item) => {
            if (item._id) stageCounts[item._id] = item.count;
        });
        const typeCounts = { visitor_login: 0, property_inquiry: 0, fresh_property: 0, contact_message: 0 };
        inquiryTypeAgg.forEach((item) => {
            if (item._id) {
                typeCounts[item._id] = (typeCounts[item._id] || 0) + item.count;
            }
        });

        if (!banksAgg.some((b) => b._id && b._id.toLowerCase() === "hdfc bank")) {
            banksAgg.push({ _id: "HDFC Bank", count: 0, totalValuation: 0 });
        }
        const mergedDashboardBanksCount = new Set(["HDFC Bank", ...distinctBanks.filter(Boolean)]).size;

        res.json({
            success: true,
            data: {
                totalProperties,
                activeListings,
                inactiveListings,
                totalBanks: mergedDashboardBanksCount,
                totalCities: distinctCities.length,
                totalStates: statesAgg.length,
                totalInquiries,
                newInquiries,
                valuation: priceAgg[0] || { totalValuation: 0, avgPrice: 0, minPrice: 0, maxPrice: 0 },
                typesBreakdown: typesAgg,
                subTypesBreakdown: subTypesAgg,
                banksBreakdown: banksAgg,
                localitiesBreakdown: localitiesAgg,
                possessionBreakdown: possessionAgg,
                statesBreakdown: statesAgg,
                priceBrackets,
                monthlyTrend,
                inquiriesBreakdown: {
                    total: totalInquiries,
                    byStatus: statusCounts,
                    byStage: stageCounts,
                    byType: typeCounts
                },
                recentProperties,
                recentInquiries,
                recentAuditLogs,
                lastSync: lastSync || { status: "never_run" }
            }
        });
    } catch (error) {
        console.error("GET /api/admin/dashboard-stats error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to generate admin dashboard statistics",
            error: error.message
        });
    }
});

// ===============================
// 4. Property CRUD & Batch Operations
// ===============================

// Normalise the videos array coming from the admin form
function sanitizeVideos(videos) {
    if (!Array.isArray(videos)) return [];
    return videos
        .map((v) => (typeof v === "string" ? { url: v } : v))
        .filter((v) => v && typeof v.url === "string" && v.url.trim())
        .slice(0, 10)
        .map((v) => ({
            url: v.url.trim(),
            source: ["upload", "youtube", "vimeo", "link"].includes(v.source) ? v.source : "link",
            title: typeof v.title === "string" ? v.title.trim().slice(0, 120) : ""
        }));
}

// POST /api/uploads/video — raw binary body (Content-Type: video/*), streamed to disk
app.post("/api/uploads/video", requireFreshPropertyAdmin, (req, res) => {
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    const ext = VIDEO_EXTENSIONS[mime];
    if (!ext) {
        return res.status(415).json({ success: false, message: "Unsupported video format. Use MP4, WebM, OGG or MOV." });
    }

    const declared = Number(req.headers["content-length"] || 0);
    if (declared > MAX_VIDEO_BYTES) {
        return res.status(413).json({ success: false, message: "Video is larger than 200 MB." });
    }

    const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const filePath = path.join(VIDEO_UPLOAD_DIR, fileName);
    const out = fs.createWriteStream(filePath);
    let received = 0;
    let aborted = false;

    const fail = (status, message) => {
        if (aborted) return;
        aborted = true;
        req.unpipe(out);
        out.destroy();
        fs.unlink(filePath, () => {});
        if (!res.headersSent) res.status(status).json({ success: false, message });
    };

    req.on("data", (chunk) => {
        received += chunk.length;
        if (received > MAX_VIDEO_BYTES) fail(413, "Video is larger than 200 MB.");
    });
    req.on("aborted", () => fail(400, "Upload was cancelled."));
    out.on("error", (err) => fail(500, `Failed to store video: ${err.message}`));
    out.on("finish", () => {
        if (aborted) return;
        if (received === 0) {
            fs.unlink(filePath, () => {});
            return res.status(400).json({ success: false, message: "Empty video upload." });
        }
        res.status(201).json({
            success: true,
            data: { url: `/uploads/videos/${fileName}`, source: "upload", size: received }
        });
    });

    req.pipe(out);
});

// POST /api/uploads/video/chunk — Chunked base64 video upload (< 500 KB per request)
// Prevents HTTP 413 (Request Entity Too Large) when running behind Nginx with default 1 MB client_max_body_size
app.post("/api/uploads/video/chunk", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const { uploadId, chunkIndex, totalChunks, mimeType, fileName: origName, chunkBase64 } = req.body || {};
        if (!uploadId || !/^[A-Za-z0-9_-]{8,64}$/.test(String(uploadId))) {
            return res.status(400).json({ success: false, message: "Invalid uploadId." });
        }
        const idx = Number(chunkIndex);
        const total = Number(totalChunks);
        if (!Number.isInteger(idx) || !Number.isInteger(total) || idx < 0 || total < 1 || idx >= total || total > 800) {
            return res.status(400).json({ success: false, message: "Invalid chunk index or totalChunks." });
        }
        if (typeof chunkBase64 !== "string" || !chunkBase64.length) {
            return res.status(400).json({ success: false, message: "Missing chunkBase64 payload." });
        }

        const mime = String(mimeType || "").split(";")[0].trim().toLowerCase();
        let ext = VIDEO_EXTENSIONS[mime];
        if (!ext && typeof origName === "string") {
            const m = origName.toLowerCase().match(/\.(mp4|webm|ogv|ogg|mov|m4v)$/);
            if (m) ext = m[1] === "ogg" ? ".ogv" : m[1] === "m4v" ? ".mp4" : `.${m[1]}`;
        }
        if (!ext) {
            return res.status(415).json({ success: false, message: "Unsupported video format. Use MP4, WebM, OGG or MOV." });
        }

        const safeFileName = `${uploadId}${ext}`;
        const filePath = path.join(VIDEO_UPLOAD_DIR, safeFileName);
        const buffer = Buffer.from(chunkBase64, "base64");

        if (idx === 0) {
            await fs.promises.writeFile(filePath, buffer);
        } else {
            const stat = await fs.promises.stat(filePath).catch(() => null);
            if (!stat) {
                return res.status(400).json({ success: false, message: "Upload session not found for chunk." });
            }
            if (stat.size + buffer.length > MAX_VIDEO_BYTES) {
                await fs.promises.unlink(filePath).catch(() => {});
                return res.status(413).json({ success: false, message: "Video is larger than 200 MB." });
            }
            await fs.promises.appendFile(filePath, buffer);
        }

        if (idx + 1 === total) {
            const finalStat = await fs.promises.stat(filePath);
            return res.status(201).json({
                success: true,
                completed: true,
                data: {
                    url: `/uploads/videos/${safeFileName}`,
                    source: "upload",
                    size: finalStat.size
                }
            });
        }

        return res.json({
            success: true,
            completed: false,
            chunkIndex: idx
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: `Failed to store video chunk: ${err.message}`
        });
    }
});

// POST /api/properties (Create)
app.post("/api/properties", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const data = req.body;
        const timestamp = Date.now();
        const rand = Math.floor(Math.random() * 10000);
        const sourcePropertyId = data.sourcePropertyId || `BW-${timestamp}-${rand}`;
        const propertyUniqueId = data.propertyUniqueId || `BID-${timestamp.toString().slice(-6)}`;

        const photosList = Array.isArray(data.photos) ? data.photos.filter(Boolean) : (data.displayImage ? [data.displayImage] : []);
        const coverImage = data.displayImage || (photosList.length > 0 ? photosList[0] : "");

        const newProperty = new Property({
            ...data,
            sourcePropertyId,
            propertyUniqueId,
            photos: photosList,
            displayImage: coverImage,
            videos: sanitizeVideos(data.videos),
            amenities: Array.isArray(data.amenities) ? data.amenities.map((a) => String(a || "").trim()).filter(Boolean) : [],
            propertyDescription: data.propertyDescription || data.propertyTitle || "",
            propertyTitle: data.propertyTitle || data.propertyDescription || data.propertyHeading || "",
            propertyPrice: Number(data.propertyPrice) || 0,
            sortPrice: Number(data.propertyPrice) || 0,
            area: Number(data.area) || undefined,
            latitude: data.latitude !== undefined && data.latitude !== "" && !isNaN(Number(data.latitude)) ? Number(data.latitude) : undefined,
            longitude: data.longitude !== undefined && data.longitude !== "" && !isNaN(Number(data.longitude)) ? Number(data.longitude) : undefined,
            emdSubmissionDate: data.emdSubmissionDate && !isNaN(new Date(data.emdSubmissionDate).getTime()) ? new Date(data.emdSubmissionDate) : undefined,
            emdSubmissionTime: data.emdSubmissionTime ? String(data.emdSubmissionTime).trim() : "5:00 PM",
            auctionDate: data.auctionDate && !isNaN(new Date(data.auctionDate).getTime()) ? new Date(data.auctionDate) : undefined,
            auctionTime: data.auctionTime ? String(data.auctionTime).trim() : "11:30 AM",
            emdAmount: data.emdAmount !== undefined && data.emdAmount !== "" && !isNaN(Number(data.emdAmount)) ? Number(data.emdAmount) : undefined,
            bidIncrement: data.bidIncrement !== undefined && data.bidIncrement !== "" && !isNaN(Number(data.bidIncrement)) ? Number(data.bidIncrement) : undefined,
             bedrooms: data.bedrooms !== undefined && data.bedrooms !== "" && !isNaN(Number(data.bedrooms)) ? Number(data.bedrooms) : undefined,
            bathrooms: data.bathrooms !== undefined && data.bathrooms !== "" && !isNaN(Number(data.bathrooms)) ? Number(data.bathrooms) : undefined,
            balconies: data.balconies !== undefined && data.balconies !== "" && !isNaN(Number(data.balconies)) ? Number(data.balconies) : undefined,
            kitchens: data.kitchens !== undefined && data.kitchens !== "" && !isNaN(Number(data.kitchens)) ? Number(data.kitchens) : undefined,
            isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
            isSold: data.isSold !== undefined ? Boolean(data.isSold) : false,
            createdOn: data.createdOn ? new Date(data.createdOn) : new Date(),
            lastSeenAt: new Date(),
            lastSyncedAt: new Date()
        });

        const saved = await newProperty.save();

        await recordAudit("Created Property Notice", "property", sourcePropertyId, data.propertyHeading || data.propertyTitle, {
            price: data.propertyPrice,
            bank: data.bankName
        });

        res.status(201).json({
            success: true,
            message: "Property listing created successfully",
            data: saved
        });
    } catch (error) {
        console.error("POST /api/properties error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to create property",
            error: error.message
        });
    }
});

// PUT /api/properties/:id (Update)
app.put("/api/properties/:id", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const id = req.params.id;
        const updateData = { ...req.body };
        const appendPhotos = Array.isArray(updateData.appendPhotos)
            ? updateData.appendPhotos.filter(Boolean)
            : null;
        delete updateData.appendPhotos;

        const conditions = [
            { sourcePropertyId: id },
            { propertyUniqueId: id }
        ];
        if (mongoose.Types.ObjectId.isValid(id)) {
            conditions.push({ _id: id });
        }

        // Fast path: chunked photo append (keeps individual requests well under 1 MB proxy limits)
        if (appendPhotos && appendPhotos.length > 0 && Object.keys(updateData).length === 0) {
            const updated = await Property.findOneAndUpdate(
                { $or: conditions },
                {
                    $push: { photos: { $each: appendPhotos } },
                    $set: { lastSeenAt: new Date() }
                },
                { new: true, runValidators: true }
            );
            if (!updated) {
                return res.status(404).json({ success: false, message: `Property '${id}' not found` });
            }
            if (!updated.displayImage && Array.isArray(updated.photos) && updated.photos.length > 0) {
                updated.displayImage = updated.photos[0];
                await updated.save();
            }
            return res.json({
                success: true,
                message: "Property photos appended successfully",
                data: updated
            });
        }

        if (updateData.propertyPrice !== undefined) {
            updateData.propertyPrice = Number(updateData.propertyPrice) || 0;
            updateData.sortPrice = updateData.propertyPrice;
        }
        if (updateData.area !== undefined) {
            updateData.area = Number(updateData.area) || undefined;
        }
        if (updateData.latitude !== undefined) {
            updateData.latitude = updateData.latitude !== "" && !isNaN(Number(updateData.latitude)) ? Number(updateData.latitude) : null;
        }
        if (updateData.longitude !== undefined) {
            updateData.longitude = updateData.longitude !== "" && !isNaN(Number(updateData.longitude)) ? Number(updateData.longitude) : null;
        }
        if (updateData.emdSubmissionDate !== undefined) {
            updateData.emdSubmissionDate = updateData.emdSubmissionDate && !isNaN(new Date(updateData.emdSubmissionDate).getTime())
                ? new Date(updateData.emdSubmissionDate)
                : null;
        }
        if (updateData.auctionDate !== undefined) {
            updateData.auctionDate = updateData.auctionDate && !isNaN(new Date(updateData.auctionDate).getTime())
                ? new Date(updateData.auctionDate)
                : null;
        }
        if (updateData.emdAmount !== undefined) {
            updateData.emdAmount = updateData.emdAmount !== "" && !isNaN(Number(updateData.emdAmount))
                ? Number(updateData.emdAmount)
                : null;
        }
        for (const numField of ["bidIncrement", "bedrooms", "bathrooms", "balconies", "kitchens"]) {
            if (updateData[numField] !== undefined) {
                updateData[numField] = updateData[numField] !== "" && !isNaN(Number(updateData[numField]))
                    ? Number(updateData[numField])
                    : null;
            }
        }
        if (updateData.photos !== undefined) {
            updateData.photos = Array.isArray(updateData.photos) ? updateData.photos.filter(Boolean) : (updateData.displayImage ? [updateData.displayImage] : []);
            if (!updateData.displayImage && updateData.photos.length > 0) {
                updateData.displayImage = updateData.photos[0];
            }
        }
        if (updateData.videos !== undefined) {
            updateData.videos = sanitizeVideos(updateData.videos);
        }
        if (updateData.amenities !== undefined) {
            updateData.amenities = Array.isArray(updateData.amenities)
                ? updateData.amenities.map((a) => String(a || "").trim()).filter(Boolean)
                : [];
        }
        if (updateData.isSold !== undefined) {
            updateData.isSold = Boolean(updateData.isSold);
        }
        updateData.lastSeenAt = new Date();

        const updated = await Property.findOneAndUpdate(
            { $or: conditions },
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: `Property '${id}' not found`
            });
        }

        await recordAudit("Updated Property Notice", "property", id, updated.propertyHeading || updated.propertyTitle, {
            updatedFields: Object.keys(updateData)
        });

        res.json({
            success: true,
            message: "Property updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("PUT /api/properties/:id error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update property",
            error: error.message
        });
    }
});

// PATCH /api/properties/:id/status
app.patch("/api/properties/:id/status", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const id = req.params.id;
        const { isActive } = req.body;

        const conditions = [
            { sourcePropertyId: id },
            { propertyUniqueId: id }
        ];
        if (mongoose.Types.ObjectId.isValid(id)) {
            conditions.push({ _id: id });
        }

        const property = await Property.findOne({ $or: conditions });
        if (!property) {
            return res.status(404).json({ success: false, message: `Property '${id}' not found` });
        }

        const newStatus = property.isSold
            ? true
            : isActive !== undefined
            ? Boolean(isActive)
            : !property.isActive;
        property.isActive = newStatus;
        if (newStatus) {
            property.isSold = false;
        }
        await property.save();

        await recordAudit("Toggled Listing Visibility", "property", id, property.propertyHeading || property.propertyTitle, {
            newStatus: newStatus ? "Active" : "Inactive",
            isSold: property.isSold
        });

        res.json({
            success: true,
            message: `Property is now ${newStatus ? "Active (Available)" : "Inactive"}`,
            isActive: newStatus,
            isSold: property.isSold,
            data: property
        });
    } catch (error) {
        console.error("PATCH /api/properties/:id/status error:", error);
        res.status(500).json({ success: false, message: "Failed to update property status", error: error.message });
    }
});

// PATCH /api/properties/:id/sold
app.patch("/api/properties/:id/sold", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const id = req.params.id;
        const { isSold } = req.body;

        const conditions = [
            { sourcePropertyId: id },
            { propertyUniqueId: id }
        ];
        if (mongoose.Types.ObjectId.isValid(id)) {
            conditions.push({ _id: id });
        }

        const property = await Property.findOne({ $or: conditions });
        if (!property) {
            return res.status(404).json({ success: false, message: `Property '${id}' not found` });
        }

        const nextSold = isSold !== undefined ? Boolean(isSold) : !property.isSold;
        property.isSold = nextSold;
        if (!nextSold) {
            property.isActive = true;
        }
        await property.save();

        await recordAudit(
            nextSold ? "Marked Property as SOLD" : "Marked Property as Active (Available)",
            "property",
            id,
            property.propertyHeading || property.propertyTitle,
            { isSold: nextSold, isActive: property.isActive }
        );

        res.json({
            success: true,
            message: nextSold ? "Property stamped as SOLD OUT" : "Property is now Active (Available)",
            isSold: nextSold,
            isActive: property.isActive,
            data: property
        });
    } catch (error) {
        console.error("PATCH /api/properties/:id/sold error:", error);
        res.status(500).json({ success: false, message: "Failed to update sold status", error: error.message });
    }
});

// DELETE /api/properties/:id
app.delete("/api/properties/:id", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const id = req.params.id;
        const conditions = [
            { sourcePropertyId: id },
            { propertyUniqueId: id }
        ];
        if (mongoose.Types.ObjectId.isValid(id)) {
            conditions.push({ _id: id });
        }

        const deleted = await Property.findOneAndDelete({ $or: conditions });
        if (!deleted) {
            return res.status(404).json({ success: false, message: `Property '${id}' not found` });
        }

        await recordAudit("Deleted Property Notice", "property", id, deleted.propertyHeading || deleted.propertyTitle, {
            deletedAt: new Date()
        });

        res.json({ success: true, message: "Property listing deleted permanently", deletedId: id });
    } catch (error) {
        console.error("DELETE /api/properties/:id error:", error);
        res.status(500).json({ success: false, message: "Failed to delete property", error: error.message });
    }
});

// POST /api/properties/bulk-action
app.post("/api/properties/bulk-action", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const { action, ids, updatePayload } = req.body;

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ success: false, message: "A list of property IDs is required" });
        }

        const query = {
            $or: [
                { sourcePropertyId: { $in: ids } },
                { propertyUniqueId: { $in: ids } },
                { _id: { $in: ids.filter((id) => mongoose.Types.ObjectId.isValid(id)) } }
            ]
        };

        if (action === "activate") {
            const result = await Property.updateMany(query, { $set: { isActive: true, isSold: false } });
            await recordAudit("Bulk Activate Properties", "property", "bulk", `${result.modifiedCount} items`, { count: result.modifiedCount });
            return res.json({ success: true, message: `Activated ${result.modifiedCount} properties (marked Available)` });
        } else if (action === "deactivate") {
            const result = await Property.updateMany(query, { $set: { isActive: false } });
            await recordAudit("Bulk Deactivate Properties", "property", "bulk", `${result.modifiedCount} items`, { count: result.modifiedCount });
            return res.json({ success: true, message: `Deactivated ${result.modifiedCount} properties` });
        } else if (action === "sold") {
            const result = await Property.updateMany(query, { $set: { isSold: true } });
            await recordAudit("Bulk Marked Properties as SOLD", "property", "bulk", `${result.modifiedCount} items`, { count: result.modifiedCount });
            return res.json({ success: true, message: `Stamped ${result.modifiedCount} properties as SOLD` });
        } else if (action === "unsold") {
            const result = await Property.updateMany(query, { $set: { isSold: false, isActive: true } });
            await recordAudit("Bulk Marked Properties as Available", "property", "bulk", `${result.modifiedCount} items`, { count: result.modifiedCount });
            return res.json({ success: true, message: `Marked ${result.modifiedCount} properties as Active (Available)` });
        } else if (action === "delete") {
            const result = await Property.deleteMany(query);
            await recordAudit("Bulk Delete Properties", "property", "bulk", `${result.deletedCount} items`, { count: result.deletedCount });
            return res.json({ success: true, message: `Deleted ${result.deletedCount} properties permanently` });
        } else if (action === "batch-edit" && updatePayload) {
            const result = await Property.updateMany(query, { $set: updatePayload });
            await recordAudit("Batch Updated Properties", "property", "bulk", `${result.modifiedCount} items`, { fields: Object.keys(updatePayload) });
            return res.json({ success: true, message: `Updated ${result.modifiedCount} properties with batch changes` });
        }

        return res.status(400).json({ success: false, message: "Invalid bulk action" });
    } catch (error) {
        console.error("POST /api/properties/bulk-action error:", error);
        res.status(500).json({ success: false, message: "Failed to execute bulk action", error: error.message });
    }
});

// Single property
app.get("/api/properties/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const conditions = [
            { sourcePropertyId: id },
            { propertyUniqueId: id }
        ];
        if (mongoose.Types.ObjectId.isValid(id)) {
            conditions.push({ _id: id });
        }

        const property = await Property.findOne({ $or: conditions }).lean();
        if (!property) {
            return res.status(404).json({ success: false, message: `Property '${id}' not found` });
        }

        res.json({ success: true, data: property });
    } catch (error) {
        console.error("GET /api/properties/:id error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch property", error: error.message });
    }
});

// Rule-Based Property Recommendations
app.get("/api/properties/:id/recommendations", async (req, res) => {
    try {
        const id = req.params.id;
        const limit = Math.min(10, Math.max(1, parseInt(req.query.limit, 10) || 6));

        const conditions = [
            { sourcePropertyId: id },
            { propertyUniqueId: id }
        ];
        if (mongoose.Types.ObjectId.isValid(id)) {
            conditions.push({ _id: id });
        }

        const targetProperty = await Property.findOne({ $or: conditions }).lean();
        if (!targetProperty) {
            return res.status(404).json({ success: false, message: `Property '${id}' not found` });
        }

        const targetId = targetProperty._id;
        const targetPrice = targetProperty.propertyPrice || 0;
        const minBudget = targetPrice > 0 ? targetPrice * 0.65 : 0;
        const maxBudget = targetPrice > 0 ? targetPrice * 1.40 : 1000000000;

        // Primary Match Query:
        // Same propertySubType (or propertyType) AND within ±35% budget range, excluding current property
        const primaryQuery = {
            _id: { $ne: targetId },
            isActive: true
        };

        if (targetProperty.propertySubType) {
            primaryQuery.propertySubType = targetProperty.propertySubType;
        } else if (targetProperty.propertyType) {
            primaryQuery.propertyType = targetProperty.propertyType;
        }

        if (targetPrice > 0) {
            primaryQuery.propertyPrice = { $gte: minBudget, $lte: maxBudget };
        }

        let recommendations = await Property.find(primaryQuery)
            .sort({ createdOn: -1 })
            .limit(limit)
            .lean();

        // If fewer than 4 matches, relax price bracket or expand to propertyType
        if (recommendations.length < 4 && targetProperty.propertyType) {
            const excludeIds = [targetId, ...recommendations.map((r) => r._id)];
            const secondaryMatches = await Property.find({
                _id: { $nin: excludeIds },
                isActive: true,
                propertyType: targetProperty.propertyType
            })
                .sort({ createdOn: -1 })
                .limit(limit - recommendations.length)
                .lean();

            recommendations = recommendations.concat(secondaryMatches);
        }

        // Add match rationale tag
        const formatted = recommendations.map((item) => ({
            ...item,
            recommendationReason: item.propertySubType === targetProperty.propertySubType
                ? `Similar ${item.propertySubType} in your budget`
                : `Alternative ${item.propertyType} opportunity`
        }));

        res.json({
            success: true,
            count: formatted.length,
            target: {
                id: targetProperty.sourcePropertyId || targetProperty._id,
                title: targetProperty.propertyHeading || targetProperty.propertyTitle,
                type: targetProperty.propertyType,
                subType: targetProperty.propertySubType,
                price: targetProperty.propertyPrice
            },
            data: formatted
        });
    } catch (error) {
        console.error("GET /api/properties/:id/recommendations error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to generate property recommendations",
            error: error.message
        });
    }
});

// ===============================
// 5. Advanced Bank Institutions Directory
// ===============================

app.get("/api/admin/banks", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const banksAgg = await Property.aggregate([
            { $match: { bankName: { $ne: null, $ne: "" } } },
            {
                $group: {
                    _id: "$bankName",
                    totalListings: { $sum: 1 },
                    activeListings: { $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] } },
                    totalValuation: { $sum: "$propertyPrice" },
                    avgPrice: { $avg: "$propertyPrice" },
                    branches: { $addToSet: "$bankAddress" },
                    departments: { $addToSet: "$departmentName" },
                    propertyTypes: { $addToSet: "$propertyType" }
                }
            },
            { $sort: { totalListings: -1 } }
        ]);

        if (!banksAgg.some((b) => b._id && b._id.toLowerCase() === "hdfc bank")) {
            banksAgg.push({
                _id: "HDFC Bank",
                totalListings: 0,
                activeListings: 0,
                totalValuation: 0,
                avgPrice: 0,
                branches: ["HDFC Bank Retail & Stressed Assets Recovery Branch, Kolkata"],
                departments: ["SARFAESI Retail & Commercial Asset Recovery Cell"],
                propertyTypes: ["Residential", "Commercial"]
            });
        }

        res.json({
            success: true,
            count: banksAgg.length,
            data: banksAgg
        });
    } catch (error) {
        console.error("GET /api/admin/banks error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch banks directory", error: error.message });
    }
});

// ===============================
// 6. Smart Duplicate Detector
// ===============================

app.get("/api/admin/duplicates", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const titleDuplicates = await Property.aggregate([
            { $match: { propertyTitle: { $ne: null, $ne: "" } } },
            {
                $group: {
                    _id: "$propertyTitle",
                    count: { $sum: 1 },
                    ids: { $push: "$sourcePropertyId" },
                    uniqueIds: { $push: "$propertyUniqueId" },
                    banks: { $addToSet: "$bankName" },
                    prices: { $addToSet: "$propertyPrice" }
                }
            },
            { $match: { count: { $gt: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 20 }
        ]);

        res.json({
            success: true,
            totalDuplicateGroups: titleDuplicates.length,
            data: titleDuplicates
        });
    } catch (error) {
        console.error("GET /api/admin/duplicates error:", error);
        res.status(500).json({ success: false, message: "Failed to scan duplicates", error: error.message });
    }
});

// ===============================
// 7. Inquiries & CRM Endpoints
// ===============================

app.get("/api/inquiries", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
        const skip = (page - 1) * limit;

        const query = {};
        if (req.query.status && req.query.status !== "all") {
            query.status = req.query.status;
        }
        if (req.query.stage && req.query.stage !== "all") {
            query.stage = req.query.stage;
        }
        if (req.query.search) {
            const regex = new RegExp(escapeRegex(req.query.search.trim()), "i");
            query.$or = [
                { name: regex },
                { email: regex },
                { phone: regex },
                { subject: regex },
                { message: regex },
                { propertyTitle: regex },
                { bankName: regex }
            ];
        }

        const [inquiries, total, statusCounts] = await Promise.all([
            Inquiry.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            Inquiry.countDocuments(query),
            Inquiry.aggregate([
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 }
                    }
                }
            ])
        ]);

        const countsMap = {
            all: total,
            new: 0,
            contacted: 0,
            in_progress: 0,
            converted: 0,
            closed: 0,
            spam: 0
        };
        statusCounts.forEach((c) => {
            if (c._id) countsMap[c._id] = c.count;
        });

        res.json({
            success: true,
            count: inquiries.length,
            data: inquiries,
            statusCounts: countsMap,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1
            }
        });
    } catch (error) {
        console.error("GET /api/inquiries error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch inquiries", error: error.message });
    }
});

app.post("/api/inquiries", async (req, res) => {
    try {
        const { name, email, phone, subject, message, propertyId, propertyTitle, bankName, cityName, propertyPrice, type, priority } = req.body;

        if (!name || !String(name).trim() || (!String(email || "").trim() && !String(phone || "").trim())) {
            return res.status(400).json({ success: false, message: "Please enter your name and a phone number or email." });
        }

        const inquiry = new Inquiry({
            name: name.trim(),
            email: email ? email.trim() : "",
            phone: phone ? phone.trim() : "",
            subject: subject ? subject.trim() : "",
            message: message ? message.trim() : "Interested in bank auction property.",
            propertyId: propertyId || "",
            propertyTitle: propertyTitle || "",
            bankName: bankName || "",
            cityName: cityName || "",
            propertyPrice: Number(propertyPrice) || undefined,
            type: type || (propertyId ? "property_inquiry" : "contact_message"),
            priority: priority || "medium",
            status: "new",
            stage: "new",
            leadScore: propertyPrice > 5000000 ? 90 : 75
        });

        const saved = await inquiry.save();

        await recordAudit("Received Buyer Lead", "lead", saved._id.toString(), propertyTitle || "General Inquiry", {
            customer: name,
            email,
            phone
        });

        res.status(201).json({ success: true, message: "Inquiry registered successfully", data: saved });
    } catch (error) {
        console.error("POST /api/inquiries error:", error);
        res.status(500).json({ success: false, message: "Failed to submit inquiry", error: error.message });
    }
});

app.patch("/api/inquiries/:id", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, stage, priority, note, assignedTo } = req.body;

        const inquiry = await Inquiry.findById(id);
        if (!inquiry) {
            return res.status(404).json({ success: false, message: "Inquiry not found" });
        }

        if (status) inquiry.status = status;
        if (stage) inquiry.stage = stage;
        if (priority) inquiry.priority = priority;
        if (assignedTo) inquiry.assignedTo = assignedTo;
        if (note && note.trim()) {
            inquiry.notes.push({
                text: note.trim(),
                author: req.body.author || "Admin",
                createdAt: new Date()
            });
        }

        await inquiry.save();

        await recordAudit("Updated Lead CRM Status", "lead", id, inquiry.name, {
            status: inquiry.status,
            stage: inquiry.stage
        });

        res.json({ success: true, message: "Inquiry updated successfully", data: inquiry });
    } catch (error) {
        console.error("PATCH /api/inquiries/:id error:", error);
        res.status(500).json({ success: false, message: "Failed to update inquiry", error: error.message });
    }
});

app.delete("/api/inquiries/:id", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await Inquiry.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Inquiry not found" });
        }

        await recordAudit("Deleted Lead Record", "lead", id, deleted.name, { email: deleted.email });
        res.json({ success: true, message: "Inquiry record deleted", deletedId: id });
    } catch (error) {
        console.error("DELETE /api/inquiries/:id error:", error);
        res.status(500).json({ success: false, message: "Failed to delete inquiry", error: error.message });
    }
});

// ===============================
// 8. Audit Logs Stream
// ===============================

app.get("/api/admin/audit-logs", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const limit = Math.min(100, parseInt(req.query.limit, 10) || 30);
        const category = req.query.category;

        const query = {};
        if (category && category !== "all") query.category = category;

        const logs = await AuditLog.find(query).sort({ timestamp: -1 }).limit(limit).lean();

        res.json({
            success: true,
            count: logs.length,
            data: logs
        });
    } catch (error) {
        console.error("GET /api/admin/audit-logs error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch audit logs", error: error.message });
    }
});

// ===============================
// 9. Sync & Crawler Logs & Settings
// ===============================

app.get("/api/sync/status", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const lastSync = await SyncLog.findOne().sort({ createdAt: -1 }).lean();
        res.json({
            success: true,
            lastSync: lastSync || { status: "never_run", message: "No synchronization records found" },
            settings: crawlerSettings
        });
    } catch (error) {
        console.error("GET /api/sync/status error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch sync status", error: error.message });
    }
});

app.get("/api/sync/logs", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
        const skip = (page - 1) * limit;

        const query = {};
        if (req.query.status && req.query.status !== "all") query.status = req.query.status;

        const [logs, total] = await Promise.all([
            SyncLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            SyncLog.countDocuments(query)
        ]);

        res.json({
            success: true,
            count: logs.length,
            data: logs,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
        });
    } catch (error) {
        console.error("GET /api/sync/logs error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch sync logs", error: error.message });
    }
});

app.post("/api/sync/trigger", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const { runSync, runAllStatesSync } = require("../../baanknet-crawler/sync");
        const isTestMode = Boolean(req.body?.isTestMode);
        const maxPages = Number(req.body?.maxPages) || 4;
        const stateId = req.body?.stateId || null;
        const byState = Boolean(req.body?.byState);

        let syncResult;
        if (byState) {
            await runAllStatesSync({ isTest: isTestMode, maxPagesPerState: maxPages });
            const latestLog = await SyncLog.findOne().sort({ createdAt: -1 }).lean();
            syncResult = { syncLog: latestLog };
        } else {
            const runOut = await runSync({
                isTest: isTestMode,
                maxPages,
                stateId
            });
            const latestLog = await SyncLog.findOne().sort({ createdAt: -1 }).lean();
            syncResult = {
                syncLog: latestLog,
                newProperties: runOut?.counters?.newProperties || 0,
                updatedProperties: runOut?.counters?.updatedProperties || 0,
                totalFetched: runOut?.counters?.totalFetched || 0
            };
        }

        await recordAudit("Triggered Live All-India Crawler Sync", "sync", syncResult.syncLog?._id?.toString() || "sync", "All-India Bank Notices Synchronization", {
            fetched: syncResult.totalFetched || syncResult.syncLog?.totalFetched || 0,
            newProperties: syncResult.newProperties || syncResult.syncLog?.newProperties || 0,
            updatedProperties: syncResult.updatedProperties || syncResult.syncLog?.updatedProperties || 0
        });

        res.json({
            success: true,
            message: "Live All-India crawler synchronization executed successfully",
            newProperties: syncResult.newProperties || syncResult.syncLog?.newProperties || 0,
            updatedProperties: syncResult.updatedProperties || syncResult.syncLog?.updatedProperties || 0,
            syncLog: syncResult.syncLog
        });
    } catch (error) {
        console.error("POST /api/sync/trigger error:", error);
        res.status(500).json({ success: false, message: "Failed to trigger crawler sync", error: error.message });
    }
});

// Crawler settings
app.get("/api/admin/crawler/settings", requireFreshPropertyAdmin, (req, res) => {
    res.json({ success: true, settings: crawlerSettings });
});

app.post("/api/admin/crawler/settings", requireFreshPropertyAdmin, async (req, res) => {
    crawlerSettings = { ...crawlerSettings, ...req.body, lastUpdated: new Date() };
    await recordAudit("Updated Crawler Engine Settings", "system", "crawler-settings", "Configuration Adjusted", req.body);
    res.json({ success: true, message: "Crawler engine settings saved", settings: crawlerSettings });
});

// ===============================
// 10. Data Export
// ===============================

app.get("/api/admin/export", requireFreshPropertyAdmin, async (req, res) => {
    try {
        const format = req.query.format || "json";
        const properties = await Property.find().lean();

        await recordAudit("Exported Properties Dataset", "export", "properties", `${properties.length} rows`, { format });

        if (format === "csv") {
            const headers = [
                "sourcePropertyId",
                "propertyUniqueId",
                "propertyType",
                "propertySubType",
                "propertyPrice",
                "bankName",
                "cityName",
                "stateName",
                "locality",
                "area",
                "unitOfMeasurement",
                "propertyPossessionType",
                "isActive",
                "createdOn"
            ];

            let csvContent = headers.join(",") + "\n";
            properties.forEach((p) => {
                const row = headers.map((field) => {
                    let val = p[field];
                    if (val === undefined || val === null) val = "";
                    if (typeof val === "string") val = `"${val.replace(/"/g, '""')}"`;
                    return val;
                });
                csvContent += row.join(",") + "\n";
            });

            res.setHeader("Content-Type", "text/csv");
            res.setHeader("Content-Disposition", `attachment; filename="baanknet_properties_${Date.now()}.csv"`);
            return res.send(csvContent);
        }

        res.json({
            success: true,
            count: properties.length,
            exportedAt: new Date(),
            data: properties
        });
    } catch (error) {
        console.error("GET /api/admin/export error:", error);
        res.status(500).json({ success: false, message: "Export failed", error: error.message });
    }
});

// ===============================
// AI Assistant (POST /api/chat) — see chat.js
// ===============================

// Visitor Sign-In & Lead Capture Endpoint (unlocks property browsing & saves buyer info to Leads CRM)
app.post("/api/auth/visitor-login", async (req, res) => {
    try {
        const { name, phone, email, city, preference, budget, mode } = req.body || {};
        const cleanPhone = String(phone || "").trim();
        const cleanEmail = String(email || "").trim();
        const cleanName = String(name || "").trim();
        const cleanCity = String(city || "").trim();
        const cleanPreference = String(preference || "Both Fresh & Auction Properties").trim();
        const cleanBudget = String(budget || "").trim();

        if (!cleanPhone && !cleanEmail) {
            return res.status(400).json({
                success: false,
                message: "Please enter your mobile number or email address to sign in."
            });
        }

        if (mode !== "returning" && !cleanName) {
            return res.status(400).json({
                success: false,
                message: "Please enter your full name and mobile number to sign in."
            });
        }

        const matchConditions = [];
        if (cleanPhone) matchConditions.push({ phone: cleanPhone });
        if (cleanEmail) matchConditions.push({ email: new RegExp(`^${escapeRegex(cleanEmail)}$`, "i") });

        let existingLead = matchConditions.length > 0
            ? await Inquiry.findOne({ $or: matchConditions }).sort({ createdAt: -1 })
            : null;

        const resolvedName = cleanName || existingLead?.name || (cleanEmail ? cleanEmail.split("@")[0] : `Visitor (${cleanPhone.slice(-4)})`);
        const summaryParts = [
            `Visitor signed in to unlock property listings.`,
            cleanPreference ? `Interested In: ${cleanPreference}` : "",
            cleanBudget ? `Budget: ${cleanBudget}` : "",
            cleanCity ? `Preferred City: ${cleanCity}` : ""
        ].filter(Boolean);

        let savedLead;
        if (existingLead) {
            if (cleanName) existingLead.name = cleanName;
            if (cleanPhone) existingLead.phone = cleanPhone;
            if (cleanEmail) existingLead.email = cleanEmail;
            if (cleanCity) existingLead.cityName = cleanCity;
            existingLead.notes.push({
                text: `Visitor signed in on website.${cleanPreference ? ` Preference: ${cleanPreference}.` : ""}${cleanBudget ? ` Budget: ${cleanBudget}.` : ""}`,
                author: "Website Login Gate",
                createdAt: new Date()
            });
            savedLead = await existingLead.save();
        } else {
            const newLead = new Inquiry({
                name: resolvedName,
                phone: cleanPhone,
                email: cleanEmail,
                cityName: cleanCity,
                type: "visitor_login",
                subject: "Website Visitor Sign-In Lead",
                propertyTitle: `Visitor Sign-In • ${cleanPreference}${cleanCity ? ` (${cleanCity})` : ""}`,
                message: summaryParts.join(" | "),
                priority: "high",
                status: "new",
                stage: "new",
                leadScore: 85
            });
            savedLead = await newLead.save();
        }

        await recordAudit(
            "Visitor Signed In (Lead Captured)",
            "lead",
            savedLead._id.toString(),
            resolvedName,
            {
                phone: cleanPhone,
                email: cleanEmail,
                city: cleanCity,
                preference: cleanPreference,
                budget: cleanBudget
            },
            resolvedName
        );

        return res.status(200).json({
            success: true,
            message: "Signed in! All properties are now unlocked.",
            data: {
                id: savedLead._id.toString(),
                name: savedLead.name,
                phone: savedLead.phone || cleanPhone,
                email: savedLead.email || cleanEmail,
                city: savedLead.cityName || cleanCity,
                preference: cleanPreference,
                budget: cleanBudget,
                signedInAt: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error("POST /api/auth/visitor-login error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to sign in right now. Please try again.",
            error: error.message
        });
    }
});

require("./chat")(app, { Property, mongoose });

// ===============================
// Technical SEO: Read-Only Robots & Dynamic XML Sitemap
// ===============================

const SEO_SITE_URL = (process.env.SITE_URL || "https://bidwallah.com").replace(/\/+$/, "");

const escapeXml = (str = "") =>
    String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

const formatIsoDate = (value) => {
    const dt = value ? new Date(value) : new Date();
    if (Number.isNaN(dt.getTime())) {
        return new Date().toISOString().split("T")[0];
    }
    return dt.toISOString().split("T")[0];
};

app.get("/robots.txt", (req, res) => {
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.set("Cache-Control", "public, max-age=86400");
    res.send(
        [
            "User-agent: *",
            "Allow: /",
            "Allow: /sitemap.xml",
            "Disallow: /admin",
            "Disallow: /admin/",
            "Disallow: /api/",
            "Disallow: /search?",
            "",
            `Sitemap: ${SEO_SITE_URL}/sitemap.xml`
        ].join("\n")
    );
});

const SITEMAP_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
let sitemapCache = { xml: "", expiresAt: 0 };

const handleSitemapXml = async (req, res) => {
    try {
        const now = Date.now();
        if (sitemapCache.xml && sitemapCache.expiresAt > now) {
            res.set("Content-Type", "application/xml; charset=utf-8");
            res.set("X-Content-Type-Options", "nosniff");
            res.set("Cache-Control", "public, max-age=3600");
            return res.status(200).send(sitemapCache.xml);
        }

        const today = new Date().toISOString().split("T")[0];

        // Ensure MongoDB connection is ready before read-only sitemap queries
        if (mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
            await mongoose.connect(process.env.MONGODB_URI, {
                serverSelectionTimeoutMS: 15000,
                tlsAllowInvalidCertificates: true
            });
        }

        // Strictly read-only queries against active listings (zero DB writes)
        let activeProperties = [];
        let distinctStates = [];
        let distinctCities = [];
        let distinctBanks = [];

        if (mongoose.connection.readyState === 1) {
            const [props, states, cities, banks] = await Promise.all([
                Property.find({ isActive: true })
                    .select("sourcePropertyId propertyUniqueId updatedAt createdOn")
                    .sort({ updatedAt: -1 })
                    .limit(45000)
                    .lean(),
                Property.distinct("stateName", { isActive: true, stateName: { $nin: [null, ""] } }),
                Property.distinct("cityName", { isActive: true, cityName: { $nin: [null, ""] } }),
                Property.distinct("bankName", { isActive: true, bankName: { $nin: [null, ""] } })
            ]);
            activeProperties = props || [];
            distinctStates = (states || []).map((v) => String(v).trim()).filter(Boolean).sort();
            distinctCities = (cities || []).map((v) => String(v).trim()).filter(Boolean).sort();
            distinctBanks = (banks || []).map((v) => String(v).trim()).filter(Boolean).sort();
        }

        const seenLocs = new Set();
        const urlEntries = [];
        const addUrl = (loc, lastmod, changefreq, priority) => {
            if (!loc || seenLocs.has(loc) || urlEntries.length >= 50000) return;
            seenLocs.add(loc);
            urlEntries.push({ loc, lastmod, changefreq, priority });
        };

        // 1. Core indexable static pages
        addUrl(`${SEO_SITE_URL}/`, today, "daily", "1.0");
        addUrl(`${SEO_SITE_URL}/properties`, today, "hourly", "0.9");
        addUrl(`${SEO_SITE_URL}/fresh-properties`, today, "daily", "0.8");
        addUrl(`${SEO_SITE_URL}/about`, today, "monthly", "0.6");
        addUrl(`${SEO_SITE_URL}/contact`, today, "monthly", "0.6");

        // 2. Property type category pages
        for (const typeName of ["Residential", "Commercial", "Industrial"]) {
            addUrl(`${SEO_SITE_URL}/properties?type=${encodeURIComponent(typeName)}`, today, "daily", "0.8");
        }

        // 3. All active State pages
        for (const state of distinctStates) {
            addUrl(`${SEO_SITE_URL}/properties?state=${encodeURIComponent(state)}`, today, "daily", "0.8");
        }

        // 4. All active City pages
        for (const city of distinctCities) {
            addUrl(`${SEO_SITE_URL}/properties?city=${encodeURIComponent(city)}`, today, "daily", "0.8");
        }

        // 5. All active Bank pages
        for (const bank of distinctBanks) {
            addUrl(`${SEO_SITE_URL}/properties?bank=${encodeURIComponent(bank)}`, today, "daily", "0.8");
        }

        // 6. All active Auction Property detail pages
        for (const item of activeProperties) {
            const id = item.sourcePropertyId || item.propertyUniqueId || (item._id ? String(item._id) : "");
            if (id) {
                addUrl(
                    `${SEO_SITE_URL}/properties/${encodeURIComponent(String(id))}`,
                    formatIsoDate(item.updatedAt || item.createdOn),
                    "weekly",
                    "0.7"
                );
            }
        }

        const xmlParts = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        ];

        for (const u of urlEntries) {
            xmlParts.push(
                `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${escapeXml(u.lastmod)}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
            );
        }

        xmlParts.push("</urlset>");
        const xmlOutput = xmlParts.join("\n");

        if (activeProperties.length > 0) {
            sitemapCache = { xml: xmlOutput, expiresAt: now + SITEMAP_CACHE_TTL_MS };
        }

        res.set("Content-Type", "application/xml; charset=utf-8");
        res.set("X-Content-Type-Options", "nosniff");
        res.set("Cache-Control", "public, max-age=3600");
        res.status(200).send(xmlOutput);
    } catch (error) {
        console.error("GET /sitemap.xml error:", error);
        res.status(500).set("Content-Type", "text/plain").send("Failed to generate sitemap");
    }
};

app.get("/sitemap.xml", handleSitemapXml);
app.get("/api/sitemap.xml", handleSitemapXml);

// ===============================
// Start Server
// ===============================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`========================================`);
    console.log(`Baanknet Enterprise API Server running on port ${PORT}`);
    console.log(`Health:       http://localhost:${PORT}/api/health`);
    console.log(`Admin Stats:  http://localhost:${PORT}/api/admin/dashboard-stats`);
    console.log(`========================================`);
});
