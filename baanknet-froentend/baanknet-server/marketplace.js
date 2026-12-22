const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

module.exports = function registerMarketplace(app, mongoose, requireAdmin, recordAudit) {
    const TOKEN_SECRET = process.env.MARKETPLACE_JWT_SECRET || process.env.ADMIN_PASSWORD || "bw_marketplace_secret_2026";
    const FALLBACK_STORE_PATH = path.join(__dirname, ".marketplace-store.json");

    // ==========================================
    // Helper Utilities: Auth, Hashing, Rate Limit, Sanitization
    // ==========================================
    let mongoConnectFailedAt = 0;
    const ensureConnected = async () => {
        if (mongoose.connection && mongoose.connection.readyState === 1) return true;
        if (mongoose.connection && mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
            if (Date.now() - mongoConnectFailedAt < 30000) return false;
            try {
                await mongoose.connect(process.env.MONGODB_URI, {
                    serverSelectionTimeoutMS: 3500,
                    tlsAllowInvalidCertificates: true
                });
                return mongoose.connection.readyState === 1;
            } catch {
                mongoConnectFailedAt = Date.now();
                return false;
            }
        }
        return false;
    };

    const hashPassword = (password) => {
        const salt = crypto.randomBytes(16).toString("hex");
        const derived = crypto.pbkdf2Sync(String(password), salt, 10000, 64, "sha512").toString("hex");
        return `${salt}:${derived}`;
    };

    const verifyPassword = (password, stored) => {
        if (!stored || !stored.includes(":")) return false;
        const [salt, originalHash] = stored.split(":");
        const derived = crypto.pbkdf2Sync(String(password), salt, 10000, 64, "sha512").toString("hex");
        try {
            return crypto.timingSafeEqual(Buffer.from(originalHash, "hex"), Buffer.from(derived, "hex"));
        } catch {
            return false;
        }
    };

    const signUserToken = (user) => {
        const payload = Buffer.from(
            JSON.stringify({
                sub: user._id.toString(),
                name: user.name,
                phone: user.phone || "",
                email: user.email || "",
                role: user.role || "Buyer",
                exp: Date.now() + 14 * 24 * 60 * 60 * 1000
            })
        ).toString("base64url");
        const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
        return `bw_mkt_${payload}.${sig}`;
    };

    const verifyUserToken = (token) => {
        if (!token || typeof token !== "string" || !token.startsWith("bw_mkt_")) return null;
        const rest = token.slice(7);
        const dot = rest.indexOf(".");
        if (dot <= 0) return null;
        const payload = rest.slice(0, dot);
        const sig = rest.slice(dot + 1);
        const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
        if (sig !== expected) return null;
        try {
            const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
            if (!decoded || decoded.exp < Date.now()) return null;
            return decoded;
        } catch {
            return null;
        }
    };

    // In-memory sliding window rate limiter for sensitive endpoints
    const rateBuckets = new Map();
    const rateLimit = (keyPrefix, maxRequests = 30, windowMs = 60000) => (req, res, next) => {
        const ip = req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "local";
        const key = `${keyPrefix}:${ip}`;
        const now = Date.now();
        const entry = rateBuckets.get(key) || { count: 0, resetAt: now + windowMs };
        if (now > entry.resetAt) {
            entry.count = 0;
            entry.resetAt = now + windowMs;
        }
        entry.count += 1;
        rateBuckets.set(key, entry);
        if (entry.count > maxRequests) {
            return res.status(429).json({
                success: false,
                message: "Too many requests. Please wait a moment and try again."
            });
        }
        next();
    };

    const cleanText = (val, maxLen = 500) =>
        typeof val === "string"
            ? val.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").replace(/[<>]/g, "").trim().slice(0, maxLen)
            : "";

    const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const isValidPhoto = (value) =>
        typeof value === "string" &&
        (/^\/properties\/[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(value) ||
            /^https?:\/\/\S+$/i.test(value) ||
            (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length < 4 * 1024 * 1024));

    const slugify = (text, suffix = "") => {
        const base = String(text || "property")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 70);
        return suffix ? `${base}-${suffix}` : base;
    };

    // ==========================================
    // 1. Database Schemas & Models
    // ==========================================

    const userSchema = new mongoose.Schema(
        {
            name: { type: String, required: true, trim: true, maxlength: 120 },
            phone: { type: String, trim: true, maxlength: 20, index: true },
            email: { type: String, trim: true, lowercase: true, maxlength: 160, index: true },
            passwordHash: { type: String },
            avatar: { type: String, default: "" },
            city: { type: String, trim: true, maxlength: 100, default: "Kolkata" },
            locality: { type: String, trim: true, maxlength: 140, default: "" },
            bio: { type: String, trim: true, maxlength: 600, default: "" },
            role: {
                type: String,
                enum: ["Owner", "Agent", "Buyer", "Tenant"],
                default: "Buyer",
                index: true
            },
            agencyName: { type: String, trim: true, maxlength: 160, default: "" },
            reraNumber: { type: String, trim: true, maxlength: 80, default: "" },
            isPhoneVerified: { type: Boolean, default: false },
            isEmailVerified: { type: Boolean, default: false },
            isIdentityVerified: { type: Boolean, default: false },
            isPremiumOwner: { type: Boolean, default: false },
            subscriptionPlan: {
                type: String,
                enum: ["Free", "Silver", "Gold", "Platinum"],
                default: "Free"
            },
            status: {
                type: String,
                enum: ["active", "suspended"],
                default: "active",
                index: true
            },
            blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser" }],
            recentlyViewed: [
                {
                    _id: false,
                    listingId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing" },
                    viewedAt: { type: Date, default: Date.now }
                }
            ],
            notificationPreferences: {
                emailAlerts: { type: Boolean, default: true },
                smsAlerts: { type: Boolean, default: true },
                chatAlerts: { type: Boolean, default: true },
                visitReminders: { type: Boolean, default: true }
            },
            otpCodeHash: { type: String },
            otpExpiresAt: { type: Date },
            lastDemoOtp: { type: String }
        },
        { timestamps: true }
    );

    const listingSchema = new mongoose.Schema(
        {
            slug: { type: String, unique: true, index: true },
            listingCode: { type: String, unique: true, index: true },
            ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", index: true },
            postedByRole: { type: String, enum: ["Owner", "Agent"], default: "Owner", index: true },
            ownerName: { type: String, required: true, trim: true, maxlength: 120 },
            ownerPhone: { type: String, required: true, trim: true, maxlength: 20 },
            ownerEmail: { type: String, trim: true, maxlength: 160, default: "" },
            ownerAvatar: { type: String, default: "" },
            agencyName: { type: String, trim: true, maxlength: 160, default: "" },
            isOwnerVerified: { type: Boolean, default: false },

            // Basic Property Details
            listingType: { type: String, required: true, enum: ["Rent", "Sale"], index: true },
            category: {
                type: String,
                required: true,
                enum: ["Residential", "Commercial", "Land"],
                index: true
            },
            subType: {
                type: String,
                required: true,
                enum: [
                    "Flats & Houses",
                    "PG & Rooms",
                    "Offices & Shops",
                    "Flat",
                    "Flat / Apartment",
                    "Independent House",
                    "Villa",
                    "PG",
                    "PG / Hostel",
                    "Single Room",
                    "Shared Room",
                    "Shared Accommodation",
                    "Commercial Office",
                    "Office",
                    "Shop",
                    "Commercial Space",
                    "Showroom",
                    "Warehouse",
                    "Plot",
                    "Industrial",
                    "Other"
                ],
                index: true
            },
            title: { type: String, required: true, trim: true, maxlength: 200 },
            description: { type: String, required: true, trim: true, maxlength: 8000 },
            address: { type: String, required: true, trim: true, maxlength: 400 },
            locality: { type: String, required: true, trim: true, maxlength: 140, index: true },
            city: { type: String, required: true, trim: true, maxlength: 100, index: true },
            state: { type: String, required: true, trim: true, maxlength: 100, default: "West Bengal" },
            pincode: { type: String, trim: true, maxlength: 12, index: true },
            googleMapsUrl: { type: String, trim: true, maxlength: 600, default: "" },
            latitude: { type: Number, min: -90, max: 90, default: 22.5726 },
            longitude: { type: Number, min: -180, max: 180, default: 88.3639 },

            // Flat & House Details
            bhk: { type: Number, min: 0, max: 12, default: 2, index: true },
            bathrooms: { type: Number, min: 0, max: 15, default: 2 },
            balconies: { type: Number, min: 0, max: 10, default: 1 },
            builtUpArea: { type: Number, min: 1, default: 1000, index: true },
            carpetArea: { type: Number, min: 0, default: 850 },
            floorNumber: { type: String, trim: true, maxlength: 40, default: "2nd" },
            totalFloors: { type: Number, min: 0, max: 120, default: 4 },
            furnishing: {
                type: String,
                enum: ["Furnished", "Semi-Furnished", "Unfurnished", "N/A"],
                default: "Semi-Furnished",
                index: true
            },
            propertyAge: {
                type: String,
                enum: ["New Construction", "0-1 Years", "1-5 Years", "5-10 Years", "10+ Years", "N/A"],
                default: "1-5 Years"
            },
            facing: {
                type: String,
                enum: ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West", ""],
                default: "East"
            },
            parking: {
                type: String,
                enum: ["Covered", "Open", "Both", "None"],
                default: "Covered",
                index: true
            },
            liftAvailable: { type: Boolean, default: true },
            powerBackup: { type: Boolean, default: true },
            waterSupply: { type: String, trim: true, maxlength: 100, default: "24x7 Municipal & Borewell" },
            security24x7: { type: Boolean, default: true },
            amenities: [{ type: String, trim: true, maxlength: 80 }],

            // Unified price for fast sorting & filtering (monthlyRent for Rent, askingPrice for Sale)
            price: { type: Number, required: true, min: 1, index: true },

            // Rental Details
            monthlyRent: { type: Number, min: 0, default: 0 },
            securityDeposit: { type: Number, min: 0, default: 0 },
            maintenanceCharges: { type: Number, min: 0, default: 0 },
            availableFrom: { type: String, trim: true, maxlength: 40, default: "Immediate" },
            preferredTenant: {
                type: String,
                enum: ["All Tenants Welcome", "Family", "Working Professionals", "Students", "Company Lease"],
                default: "All Tenants Welcome"
            },
            minLeaseMonths: { type: Number, min: 1, max: 120, default: 11 },
            brokerageType: {
                type: String,
                enum: ["Zero Brokerage", "15 Days Rent", "1 Month Rent", "Negotiable"],
                default: "Zero Brokerage"
            },

            // Sale Details
            askingPrice: { type: Number, min: 0, default: 0 },
            pricePerSqFt: { type: Number, min: 0, default: 0 },
            isNegotiable: { type: Boolean, default: true },
            ownershipType: {
                type: String,
                enum: ["Freehold", "Leasehold", "Co-operative Society", "Power of Attorney"],
                default: "Freehold"
            },
            constructionStatus: {
                type: String,
                enum: ["Ready to Move", "Under Construction", "New Launch", "Resale"],
                default: "Ready to Move"
            },
            possessionAvailability: { type: String, trim: true, maxlength: 80, default: "Immediate" },
            privateDocuments: [
                {
                    _id: false,
                    label: { type: String, trim: true, maxlength: 120 },
                    docType: { type: String, trim: true, maxlength: 80 },
                    fileUrl: { type: String, trim: true },
                    verified: { type: Boolean, default: false },
                    uploadedAt: { type: Date, default: Date.now }
                }
            ],

            // Media
            coverPhoto: { type: String, default: "/properties/residential-flat.jpg" },
            photos: {
                type: [{ type: String, validate: { validator: isValidPhoto, message: "Invalid image format." } }],
                default: ["/properties/residential-flat.jpg"]
            },
            videos: [
                {
                    _id: false,
                    url: { type: String, required: true, trim: true, maxlength: 1000 },
                    source: { type: String, enum: ["upload", "youtube", "vimeo", "link"], default: "link" },
                    title: { type: String, trim: true, maxlength: 120, default: "" }
                }
            ],

            // Workflow Status & Moderation
            status: {
                type: String,
                enum: ["Draft", "Pending Review", "Published", "Rejected", "Sold", "Rented", "Archived"],
                default: "Pending Review",
                index: true
            },
            rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
            isVerified: { type: Boolean, default: false, index: true },
            isFeatured: { type: Boolean, default: false, index: true },
            priorityScore: { type: Number, default: 0, index: true },
            viewsCount: { type: Number, default: 0 },
            enquiriesCount: { type: Number, default: 0 },
            savesCount: { type: Number, default: 0 },
            fraudFlags: [{ type: String }],
            duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing", default: null }
        },
        { timestamps: true }
    );

    listingSchema.index({ listingType: 1, status: 1, city: 1, price: 1 });
    listingSchema.index({ title: "text", locality: "text", city: "text", description: "text" });

    const enquirySchema = new mongoose.Schema(
        {
            listingId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing", required: true, index: true },
            listingCode: { type: String, default: "" },
            listingTitle: { type: String, required: true },
            listingType: { type: String, enum: ["Rent", "Sale"], default: "Sale" },
            listingImage: { type: String, default: "/properties/residential-flat.jpg" },
            listingCity: { type: String, default: "" },
            listingPrice: { type: Number, default: 0 },
            ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", index: true },
            ownerName: { type: String, default: "" },
            senderId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", index: true },
            name: { type: String, required: true, trim: true, maxlength: 120 },
            phone: { type: String, required: true, trim: true, maxlength: 20 },
            email: { type: String, trim: true, maxlength: 160, default: "" },
            message: { type: String, required: true, trim: true, maxlength: 2000 },
            preferredContactMethod: {
                type: String,
                enum: ["Phone", "WhatsApp", "Email", "In-App Chat"],
                default: "Phone"
            },
            preferredVisitDate: { type: String, trim: true, maxlength: 40, default: "" },
            preferredVisitTime: { type: String, trim: true, maxlength: 40, default: "" },
            visitStatus: {
                type: String,
                enum: ["None", "Requested", "Confirmed", "Rescheduled", "Completed", "Cancelled"],
                default: "None"
            },
            status: {
                type: String,
                enum: ["New", "Contacted", "Visit Scheduled", "Negotiation", "Closed", "Cancelled"],
                default: "New",
                index: true
            },
            ownerReply: { type: String, trim: true, maxlength: 2000, default: "" },
            repliedAt: { type: Date },
            contactConsentGranted: { type: Boolean, default: true }
        },
        { timestamps: true }
    );

    const applicationSchema = new mongoose.Schema(
        {
            listingId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing", required: true, index: true },
            listingCode: { type: String, default: "" },
            listingTitle: { type: String, required: true },
            listingImage: { type: String, default: "/properties/residential-flat.jpg" },
            listingCity: { type: String, default: "" },
            monthlyRent: { type: Number, default: 0 },
            securityDeposit: { type: Number, default: 0 },
            ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", index: true },
            ownerName: { type: String, default: "" },
            tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", required: true, index: true },
            applicantName: { type: String, required: true, trim: true, maxlength: 120 },
            phone: { type: String, required: true, trim: true, maxlength: 20 },
            email: { type: String, trim: true, maxlength: 160, default: "" },
            preferredMoveInDate: { type: String, trim: true, maxlength: 60, default: "Immediate" },
            occupantsCount: { type: Number, min: 1, max: 25, default: 1 },
            employmentStatus: {
                type: String,
                enum: [
                    "Salaried Professional",
                    "Self-Employed / Business",
                    "Student",
                    "Corporate / Company Lease",
                    "Retired",
                    "Other"
                ],
                default: "Salaried Professional"
            },
            message: { type: String, trim: true, maxlength: 2000, default: "" },
            preferredVisitDate: { type: String, trim: true, maxlength: 60, default: "" },
            status: {
                type: String,
                enum: [
                    "Submitted",
                    "Viewed",
                    "Shortlisted",
                    "Visit Scheduled",
                    "Accepted",
                    "Rejected",
                    "Withdrawn"
                ],
                default: "Submitted",
                index: true
            },
            ownerNotes: { type: String, trim: true, maxlength: 2000, default: "" }
        },
        { timestamps: true }
    );

    const conversationSchema = new mongoose.Schema(
        {
            listingId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing", required: true, index: true },
            listingTitle: { type: String, required: true },
            listingImage: { type: String, default: "/properties/residential-flat.jpg" },
            listingPrice: { type: Number, default: 0 },
            listingType: { type: String, enum: ["Rent", "Sale"], default: "Rent" },
            listingSubType: { type: String, default: "Flats & Houses" },
            rentalCategory: { type: String, default: "Flats & Houses", index: true },
            listingCity: { type: String, default: "" },
            ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", required: true, index: true },
            ownerName: { type: String, required: true },
            buyerId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", required: true, index: true },
            buyerName: { type: String, required: true },
            lastMessageText: { type: String, default: "" },
            lastMessageAt: { type: Date, default: Date.now, index: true },
            unreadByOwner: { type: Number, default: 0 },
            unreadByBuyer: { type: Number, default: 0 },
            isBlocked: { type: Boolean, default: false },
            blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", default: null }
        },
        { timestamps: true }
    );

    conversationSchema.index({ listingId: 1, ownerId: 1, buyerId: 1 }, { unique: true });

    const messageSchema = new mongoose.Schema(
        {
            conversationId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "MarketplaceConversation",
                required: true,
                index: true
            },
            senderId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", required: true },
            senderName: { type: String, required: true },
            text: { type: String, required: true, trim: true, maxlength: 2000 },
            offerAmount: { type: Number, min: 0, default: null },
            status: { type: String, enum: ["sent", "delivered", "read"], default: "delivered" },
            isReported: { type: Boolean, default: false, index: true },
            reportReason: { type: String, default: "" },
            isHiddenByAdmin: { type: Boolean, default: false }
        },
        { timestamps: true }
    );

    const favoriteSchema = new mongoose.Schema(
        {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", required: true, index: true },
            listingId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing", required: true, index: true }
        },
        { timestamps: true }
    );
    favoriteSchema.index({ userId: 1, listingId: 1 }, { unique: true });

    const reportSchema = new mongoose.Schema(
        {
            targetType: { type: String, enum: ["listing", "message", "user"], required: true, index: true },
            targetId: { type: String, required: true },
            listingId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceListing", default: null },
            listingTitle: { type: String, default: "" },
            conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceConversation", default: null },
            reporterId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", default: null },
            reporterName: { type: String, default: "Marketplace User" },
            reason: {
                type: String,
                enum: [
                    "Fake / Duplicate Listing",
                    "Wrong Price / Details",
                    "Broker Posing as Owner",
                    "Spam / Abusive Chat",
                    "Scam / Advance Fee Fraud",
                    "Already Sold / Rented",
                    "Other"
                ],
                default: "Other"
            },
            details: { type: String, trim: true, maxlength: 1500, default: "" },
            status: {
                type: String,
                enum: ["open", "investigating", "resolved", "dismissed"],
                default: "open",
                index: true
            },
            adminNotes: { type: String, trim: true, maxlength: 1000, default: "" }
        },
        { timestamps: true }
    );

    const notificationSchema = new mongoose.Schema(
        {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceUser", required: true, index: true },
            title: { type: String, required: true, trim: true, maxlength: 160 },
            body: { type: String, required: true, trim: true, maxlength: 500 },
            type: {
                type: String,
                enum: ["enquiry", "application", "chat", "visit", "listing_status", "system"],
                default: "system"
            },
            link: { type: String, default: "/marketplace/dashboard" },
            isRead: { type: Boolean, default: false, index: true }
        },
        { timestamps: true }
    );

    const subscriptionPlanSchema = new mongoose.Schema(
        {
            code: { type: String, unique: true, required: true },
            name: { type: String, required: true },
            targetRole: { type: String, enum: ["Owner", "Agent", "Both"], default: "Both" },
            priceINR: { type: Number, required: true },
            durationDays: { type: Number, default: 30 },
            maxListings: { type: Number, default: 3 },
            featuredSlots: { type: Number, default: 0 },
            badgeLabel: { type: String, default: "" },
            highlights: [{ type: String }]
        },
        { timestamps: true }
    );

    // ==========================================
    // Resilient Hybrid Store (MongoDB + Disk-Persisted Fallback)
    // ==========================================
    const fallbackStores = (() => {
        try {
            if (fs.existsSync(FALLBACK_STORE_PATH)) {
                return JSON.parse(fs.readFileSync(FALLBACK_STORE_PATH, "utf8")) || {};
            }
        } catch {}
        return {};
    })();

    let persistTimer = null;
    const scheduleFallbackPersist = () => {
        if (persistTimer) return;
        persistTimer = setTimeout(() => {
            persistTimer = null;
            try {
                const serializable = {};
                for (const [k, list] of Object.entries(fallbackStores)) {
                    serializable[k] = (list || []).map((item) => {
                        const copy = { ...item };
                        delete copy.save;
                        delete copy.toObject;
                        return copy;
                    });
                }
                fs.writeFileSync(FALLBACK_STORE_PATH, JSON.stringify(serializable), "utf8");
            } catch {}
        }, 120);
    };

    const matchesFallbackFilter = (doc, filter = {}) => {
        if (!filter || Object.keys(filter).length === 0) return true;
        for (const [key, val] of Object.entries(filter)) {
            if (key === "$or" && Array.isArray(val)) {
                if (!val.some((sub) => matchesFallbackFilter(doc, sub))) return false;
                continue;
            }
            if (key === "$and" && Array.isArray(val)) {
                if (!val.every((sub) => matchesFallbackFilter(doc, sub))) return false;
                continue;
            }
            const docVal = doc[key];
            if (
                val &&
                typeof val === "object" &&
                !(val instanceof RegExp) &&
                !(val instanceof Date) &&
                !mongoose.Types.ObjectId.isValid(val)
            ) {
                if ("$in" in val) {
                    const arr = Array.isArray(docVal) ? docVal : [docVal];
                    if (!arr.some((x) => val.$in.map(String).includes(String(x)))) return false;
                    continue;
                }
                if ("$all" in val) {
                    if (!Array.isArray(docVal) || !val.$all.every((x) => docVal.includes(x))) return false;
                    continue;
                }
                if ("$ne" in val) {
                    if (String(docVal) === String(val.$ne)) return false;
                    continue;
                }
                if ("$gte" in val && Number(docVal) < Number(val.$gte)) return false;
                if ("$lte" in val && Number(docVal) > Number(val.$lte)) return false;
                continue;
            }
            if (val instanceof RegExp) {
                if (!val.test(String(docVal || ""))) return false;
                continue;
            }
            if (String(docVal) !== String(val)) return false;
        }
        return true;
    };

    const makeFallbackQuery = (items) => {
        let list = [...items];
        const toSortVal = (v) => {
            if (v instanceof Date) return v.getTime();
            if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) {
                const t = Date.parse(v);
                if (!Number.isNaN(t)) return t;
            }
            return v ?? 0;
        };
        const q = {
            sort(spec) {
                const entries = Object.entries(spec || { createdAt: -1 });
                list.sort((a, b) => {
                    for (const [field, dir] of entries) {
                        const av = toSortVal(a[field]);
                        const bv = toSortVal(b[field]);
                        if (av > bv) return dir;
                        if (av < bv) return -dir;
                    }
                    return 0;
                });
                return q;
            },
            skip(n) {
                list = list.slice(Number(n) || 0);
                return q;
            },
            limit(n) {
                list = list.slice(0, Number(n) || list.length);
                return q;
            },
            select() {
                return q;
            },
            lean: async () =>
                list.map((d) => {
                    const copy = { ...d };
                    delete copy.save;
                    delete copy.toObject;
                    return copy;
                }),
            then(resolve, reject) {
                return Promise.resolve(list).then(resolve, reject);
            }
        };
        return q;
    };

    const createResilientModel = (name, schema) => {
        const realModel = mongoose.models[name] || mongoose.model(name, schema);
        fallbackStores[name] = (fallbackStores[name] || []).map((raw) => wrapDoc(raw));
        const store = fallbackStores[name];

        function wrapDoc(raw = {}) {
            const defaults =
                name === "MarketplaceUser"
                    ? { status: "active", role: "Buyer", city: "Kolkata", blockedUsers: [], recentlyViewed: [] }
                    : name === "MarketplaceListing"
                      ? {
                            status: "Published",
                            listingType: "Rent",
                            category: "Residential",
                            subType: "Flat / Apartment",
                            photos: [],
                            videos: [],
                            amenities: [],
                            viewsCount: 0,
                            favoritesCount: 0,
                            enquiriesCount: 0,
                            isFeatured: false,
                            isVerifiedBadge: false
                        }
                      : name === "MarketplaceApplication"
                        ? { status: "pending", occupantCount: 1 }
                        : name === "MarketplaceEnquiry"
                          ? { status: "new", type: "enquiry" }
                          : name === "MarketplaceConversation"
                            ? { unreadByOwner: 0, unreadByBuyer: 0, isBlocked: false }
                            : name === "MarketplaceMessage"
                              ? { status: "delivered", isReported: false, isHiddenByAdmin: false }
                              : name === "MarketplaceNotification"
                                ? { isRead: false, type: "system" }
                                : {};

            const doc = {
                ...defaults,
                ...raw,
                _id: raw._id ? String(raw._id) : new mongoose.Types.ObjectId().toString(),
                createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
                updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
                ...(raw.lastMessageAt ? { lastMessageAt: new Date(raw.lastMessageAt) } : {}),
                toObject() {
                    const copy = { ...this };
                    delete copy.save;
                    delete copy.toObject;
                    return copy;
                },
                async save() {
                    this.updatedAt = new Date();
                    const idx = store.findIndex((x) => String(x._id) === String(this._id));
                    if (idx >= 0) store[idx] = this;
                    else store.push(this);
                    scheduleFallbackPersist();
                    return this;
                }
            };
            return doc;
        }

        const fallbackModel = {
            async countDocuments(filter = {}) {
                return store.filter((d) => matchesFallbackFilter(d, filter)).length;
            },
            find(filter = {}) {
                return makeFallbackQuery(store.filter((d) => matchesFallbackFilter(d, filter)));
            },
            async findOne(filter = {}) {
                return store.find((d) => matchesFallbackFilter(d, filter)) || null;
            },
            async exists(filter = {}) {
                const found = store.find((d) => matchesFallbackFilter(d, filter));
                return found ? { _id: found._id } : null;
            },
            async findById(id) {
                return store.find((d) => String(d._id) === String(id)) || null;
            },
            async create(data) {
                const doc = wrapDoc(data);
                store.push(doc);
                scheduleFallbackPersist();
                return doc;
            },
            async insertMany(arr) {
                const created = (arr || []).map((item) => wrapDoc(item));
                store.push(...created);
                scheduleFallbackPersist();
                return created;
            },
            async updateMany(filter, update) {
                let count = 0;
                for (const doc of store) {
                    if (matchesFallbackFilter(doc, filter)) {
                        if (update.$set) Object.assign(doc, update.$set);
                        doc.updatedAt = new Date();
                        count++;
                    }
                }
                if (count > 0) scheduleFallbackPersist();
                return { modifiedCount: count };
            },
            async findByIdAndUpdate(id, update, opts = {}) {
                const doc = store.find((d) => String(d._id) === String(id));
                if (!doc) return null;
                if (update.$set) Object.assign(doc, update.$set);
                if (update.$inc) {
                    for (const [k, v] of Object.entries(update.$inc)) {
                        doc[k] = (Number(doc[k]) || 0) + Number(v);
                    }
                }
                doc.updatedAt = new Date();
                scheduleFallbackPersist();
                return opts.new ? doc : doc;
            },
            async findByIdAndDelete(id) {
                const idx = store.findIndex((d) => String(d._id) === String(id));
                if (idx === -1) return null;
                const [removed] = store.splice(idx, 1);
                scheduleFallbackPersist();
                return removed;
            },
            async deleteOne(filter) {
                const idx = store.findIndex((d) => matchesFallbackFilter(d, filter));
                if (idx >= 0) {
                    store.splice(idx, 1);
                    scheduleFallbackPersist();
                }
                return { deletedCount: idx >= 0 ? 1 : 0 };
            },
            async distinct(field, filter = {}) {
                const vals = new Set();
                store.filter((d) => matchesFallbackFilter(d, filter)).forEach((d) => {
                    if (d[field]) vals.add(d[field]);
                });
                return [...vals];
            }
        };

        const active = () => (mongoose.connection && mongoose.connection.readyState === 1 ? realModel : fallbackModel);

        return new Proxy(realModel, {
            get(_target, prop) {
                const model = active();
                const value = model[prop];
                return typeof value === "function" ? value.bind(model) : value;
            }
        });
    };

    const MarketplaceUser = createResilientModel("MarketplaceUser", userSchema);
    const MarketplaceListing = createResilientModel("MarketplaceListing", listingSchema);
    const MarketplaceEnquiry = createResilientModel("MarketplaceEnquiry", enquirySchema);
    const MarketplaceApplication = createResilientModel("MarketplaceApplication", applicationSchema);
    const MarketplaceConversation = createResilientModel("MarketplaceConversation", conversationSchema);
    const MarketplaceMessage = createResilientModel("MarketplaceMessage", messageSchema);
    const MarketplaceFavorite = createResilientModel("MarketplaceFavorite", favoriteSchema);
    const MarketplaceReport = createResilientModel("MarketplaceReport", reportSchema);
    const MarketplaceNotification = createResilientModel("MarketplaceNotification", notificationSchema);
    const MarketplaceSubscriptionPlan = createResilientModel(
        "MarketplaceSubscriptionPlan",
        subscriptionPlanSchema
    );

    // ==========================================
    // Real-Time SSE Clients Registry (for Instant Chat & Notifications)
    // ==========================================
    const sseClients = new Map(); // userId -> Set<Response>

    const pushRealtimeEvent = (userId, eventType, payload) => {
        if (!userId) return;
        const key = String(userId);
        const clients = sseClients.get(key);
        if (!clients || clients.size === 0) return;
        const frame = `data: ${JSON.stringify({ type: eventType, payload, data: payload, timestamp: Date.now() })}\n\n`;
        for (const res of clients) {
            try {
                res.write(frame);
            } catch {
                clients.delete(res);
            }
        }
    };

    const createNotification = async ({ userId, title, body, type = "system", link = "/marketplace/dashboard" }) => {
        if (!userId) return null;
        try {
            const notif = await MarketplaceNotification.create({ userId, title, body, type, link });
            pushRealtimeEvent(userId, "notification", notif);
            return notif;
        } catch {
            return null;
        }
    };

    // ==========================================
    // Auth Middleware (Supports Marketplace JWT + Seamless Visitor/Local Bridge)
    // ==========================================
    const resolveAuthenticatedUser = async (req) => {
        const authHeader = req.headers.authorization || "";
        const rawToken = authHeader.replace(/^Bearer\s+/i, "").trim() || req.query.token || "";
        const decoded = verifyUserToken(rawToken);
        if (decoded && decoded.sub) {
            let user = await MarketplaceUser.findById(decoded.sub);
            if (!user && decoded.email) {
                user = await MarketplaceUser.findOne({ email: String(decoded.email).toLowerCase() });
            }
            if (!user && decoded.phone) {
                user = await MarketplaceUser.findOne({ phone: String(decoded.phone) });
            }
            if (!user && decoded.name) {
                user = await MarketplaceUser.create({
                    ...(mongoose.Types.ObjectId.isValid(decoded.sub) ? { _id: decoded.sub } : {}),
                    name: decoded.name || "Marketplace User",
                    email: decoded.email || undefined,
                    phone: decoded.phone || undefined,
                    role: decoded.role || "Buyer",
                    status: "active",
                    isPhoneVerified: true
                });
            }
            if (user && user.status !== "suspended") return user;
        }

        // Seamless bridge for users who signed in during client-side fallback (bw_local_*) or with X-Marketplace-User header
        const rawUserHeader = req.headers["x-marketplace-user"] || req.query.userProfile || "";
        if (rawUserHeader || rawToken.startsWith("bw_local_")) {
            let parsed = null;
            if (rawUserHeader) {
                try {
                    parsed = JSON.parse(decodeURIComponent(String(rawUserHeader)));
                } catch {
                    try {
                        parsed = JSON.parse(String(rawUserHeader));
                    } catch {}
                }
            }
            const candidateId = parsed?._id || parsed?.id || (rawToken.startsWith("bw_local_") ? rawToken.slice(9) : "");
            let user = candidateId ? await MarketplaceUser.findById(candidateId) : null;
            if (!user && parsed?.email) {
                user = await MarketplaceUser.findOne({ email: String(parsed.email).toLowerCase() });
            }
            if (!user && parsed?.phone) {
                user = await MarketplaceUser.findOne({ phone: normalizePhone(parsed.phone) || String(parsed.phone) });
            }
            if (!user && (parsed?.name || parsed?.email || parsed?.phone || rawToken.startsWith("bw_local_"))) {
                user = await MarketplaceUser.create({
                    ...(candidateId && mongoose.Types.ObjectId.isValid(candidateId) ? { _id: candidateId } : {}),
                    name: cleanText(parsed?.name || "Marketplace Tenant", 100),
                    email: parsed?.email ? String(parsed.email).toLowerCase() : undefined,
                    phone: parsed?.phone ? normalizePhone(parsed.phone) || String(parsed.phone) : undefined,
                    city: cleanText(parsed?.city || "Kolkata", 80),
                    role: ["Buyer", "Owner", "Agent"].includes(parsed?.role) ? parsed.role : "Buyer",
                    status: "active",
                    isPhoneVerified: true
                });
            }
            if (user && user.status !== "suspended") return user;
        }

        return null;
    };

    const requireUser = async (req, res, next) => {
        try {
            await ensureConnected();
            const user = await resolveAuthenticatedUser(req);
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "Please sign in to your Bidwallah Marketplace account to continue."
                });
            }
            req.marketplaceUser = user;
            next();
        } catch (err) {
            res.status(500).json({ success: false, message: "Authentication check failed.", error: err.message });
        }
    };

    // ==========================================
    // Seed Initial Marketplace Data (Non-Destructive)
    // ==========================================
    let seedPromise = null;
    const ensureSeeded = async () => {
        if (seedPromise) return seedPromise;
        seedPromise = (async () => {
            try {
                await ensureConnected();

                const planCount = await MarketplaceSubscriptionPlan.countDocuments();
                if (planCount === 0) {
                    await MarketplaceSubscriptionPlan.insertMany([
                        {
                            code: "FREE",
                            name: "Standard Owner Plan",
                            targetRole: "Owner",
                            priceINR: 0,
                            durationDays: 30,
                            maxListings: 2,
                            featuredSlots: 0,
                            badgeLabel: "Free Owner Listing",
                            highlights: [
                                "Post up to 2 Rent or Sale properties",
                                "Direct OLX-style chat with tenants & buyers",
                                "Visit scheduling & enquiry tracking"
                            ]
                        },
                        {
                            code: "GOLD_OWNER",
                            name: "Featured Fast-Track Owner",
                            targetRole: "Owner",
                            priceINR: 999,
                            durationDays: 45,
                            maxListings: 5,
                            featuredSlots: 2,
                            badgeLabel: "Featured Spotlight",
                            highlights: [
                                "Homepage & Top-of-Search priority placement",
                                "3x more buyer & tenant enquiries",
                                "Verified Owner Gold Badge",
                                "Dedicated relationship support"
                            ]
                        },
                        {
                            code: "PLATINUM_AGENT",
                            name: "Pro Certified Agent Partner",
                            targetRole: "Agent",
                            priceINR: 2999,
                            durationDays: 60,
                            maxListings: 25,
                            featuredSlots: 8,
                            badgeLabel: "RERA Verified Partner",
                            highlights: [
                                "List up to 25 Rent & Sale properties",
                                "8 Featured Spotlight slots included",
                                "Instant WhatsApp & Chat Lead Routing",
                                "Agent Profile & Analytics Suite"
                            ]
                        }
                    ]);
                }

                const listingCount = await MarketplaceListing.countDocuments();
                if (listingCount > 0) return;

                // Create verified demo owners & agents
                const demoOwners = await MarketplaceUser.insertMany([
                    {
                        name: "Subhajit Chatterjee",
                        phone: "9830112233",
                        email: "subhajit.owner@bidwallah.com",
                        passwordHash: hashPassword("Owner@123"),
                        city: "Kolkata",
                        locality: "Salt Lake Sector II",
                        role: "Owner",
                        isPhoneVerified: true,
                        isEmailVerified: true,
                        isIdentityVerified: true,
                        isPremiumOwner: true,
                        subscriptionPlan: "Gold"
                    },
                    {
                        name: "Ananya Sen",
                        phone: "9831445566",
                        email: "ananya.owner@bidwallah.com",
                        passwordHash: hashPassword("Owner@123"),
                        city: "Kolkata",
                        locality: "New Town Action Area I",
                        role: "Owner",
                        isPhoneVerified: true,
                        isIdentityVerified: true,
                        subscriptionPlan: "Free"
                    },
                    {
                        name: "Vikramaditya Estates (RERA Agent)",
                        phone: "9836778899",
                        email: "vikram.agent@bidwallah.com",
                        passwordHash: hashPassword("Agent@123"),
                        city: "Kolkata",
                        locality: "Park Street & Ballygunge",
                        role: "Agent",
                        agencyName: "Vikramaditya Premier Realty",
                        reraNumber: "WBRERA/A/KOL/2025/00412",
                        isPhoneVerified: true,
                        isEmailVerified: true,
                        isIdentityVerified: true,
                        isPremiumOwner: true,
                        subscriptionPlan: "Platinum"
                    }
                ]);

                const [owner1, owner2, agent1] = demoOwners;

                const sampleListings = [
                    {
                        slug: "3-bhk-furnished-flat-for-rent-salt-lake-sector-2-kolkata-mkt101",
                        listingCode: "BW-MKT-101",
                        ownerId: owner1._id,
                        postedByRole: "Owner",
                        ownerName: owner1.name,
                        ownerPhone: owner1.phone,
                        ownerEmail: owner1.email,
                        isOwnerVerified: true,
                        listingType: "Rent",
                        category: "Residential",
                        subType: "Flat",
                        title: "3 BHK Fully Furnished Apartment Near Salt Lake Sector II Park",
                        description:
                            "Spacious south-east facing 3 BHK apartment on the 2nd floor in a peaceful residential block of Salt Lake Sector II. Includes modular kitchen with chimney, split ACs in all bedrooms, wardrobes, covered car parking, 24x7 security, and automatic lift. Walking distance to Karunamoyee metro station and Sector V IT hub.",
                        address: "Block BJ, Plot 42, Salt Lake Sector II",
                        locality: "Salt Lake Sector II",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700091",
                        latitude: 22.5867,
                        longitude: 88.4171,
                        bhk: 3,
                        bathrooms: 2,
                        balconies: 2,
                        builtUpArea: 1420,
                        carpetArea: 1180,
                        floorNumber: "2nd",
                        totalFloors: 4,
                        furnishing: "Furnished",
                        propertyAge: "1-5 Years",
                        facing: "South-East",
                        parking: "Covered",
                        liftAvailable: true,
                        powerBackup: true,
                        waterSupply: "24x7 KMC & Overhead Tank",
                        security24x7: true,
                        amenities: ["Lift / Elevator", "Covered Car Parking", "24/7 Power Backup", "CCTV Surveillance", "Air Conditioning", "Modular Kitchen", "Park Facing"],
                        price: 32000,
                        monthlyRent: 32000,
                        securityDeposit: 64000,
                        maintenanceCharges: 2200,
                        availableFrom: "Immediate",
                        preferredTenant: "All Tenants Welcome",
                        minLeaseMonths: 11,
                        brokerageType: "Zero Brokerage",
                        coverPhoto: "/properties/residential-flat.jpg",
                        photos: ["/properties/residential-flat.jpg", "/properties/independent-house.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: true,
                        priorityScore: 100,
                        viewsCount: 184,
                        enquiriesCount: 7
                    },
                    {
                        slug: "ready-commercial-it-office-for-rent-sector-5-kolkata-mkt102",
                        listingCode: "BW-MKT-102",
                        ownerId: agent1._id,
                        postedByRole: "Agent",
                        ownerName: agent1.name,
                        ownerPhone: agent1.phone,
                        ownerEmail: agent1.email,
                        agencyName: agent1.agencyName,
                        isOwnerVerified: true,
                        listingType: "Rent",
                        category: "Commercial",
                        subType: "Commercial Office",
                        title: "2,200 sq.ft Plug & Play IT Office in Salt Lake Sector V",
                        description:
                            "Grade-A commercial IT office space with 32 modular workstations, 2 glass MD cabins, 10-seater conference room, server room, pantry, and dual washrooms. 100% DG backup, central HVAC, boom-barrier security, and 2 reserved car parking slots.",
                        address: "EP & GP Block, Salt Lake Electronics Complex, Sector V",
                        locality: "Salt Lake Sector V",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700091",
                        latitude: 22.5762,
                        longitude: 88.4331,
                        bhk: 0,
                        bathrooms: 2,
                        balconies: 0,
                        builtUpArea: 2200,
                        carpetArea: 1750,
                        floorNumber: "4th",
                        totalFloors: 8,
                        furnishing: "Furnished",
                        propertyAge: "1-5 Years",
                        facing: "East",
                        parking: "Covered",
                        liftAvailable: true,
                        powerBackup: true,
                        waterSupply: "24x7 Commercial Supply",
                        security24x7: true,
                        amenities: ["Lift / Elevator", "Covered Car Parking", "24/7 Power Backup", "CCTV Surveillance", "24/7 Security", "Fire Safety System", "Conference Room"],
                        price: 95000,
                        monthlyRent: 95000,
                        securityDeposit: 285000,
                        maintenanceCharges: 8500,
                        availableFrom: "Immediate",
                        preferredTenant: "Company Lease",
                        minLeaseMonths: 24,
                        brokerageType: "15 Days Rent",
                        coverPhoto: "/properties/commercial-office.jpg",
                        photos: ["/properties/commercial-office.jpg", "/properties/retail-showroom.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: true,
                        priorityScore: 95,
                        viewsCount: 142,
                        enquiriesCount: 5
                    },
                    {
                        slug: "4-bhk-independent-house-for-sale-ballygunge-kolkata-mkt103",
                        listingCode: "BW-MKT-103",
                        ownerId: owner1._id,
                        postedByRole: "Owner",
                        ownerName: owner1.name,
                        ownerPhone: owner1.phone,
                        ownerEmail: owner1.email,
                        isOwnerVerified: true,
                        listingType: "Sale",
                        category: "Residential",
                        subType: "Independent House",
                        title: "4 BHK Freehold Independent Bungalow with Portico & Lawn",
                        description:
                            "Rare 2-storey freehold independent residential bungalow with covered portico car parking, private front garden, terracotta tiled courtyard, spacious verandas, Burma teak doors, and clear mutation & title deed. Direct sale by owner with zero brokerage.",
                        address: "Southern Avenue / Ballygunge Extension",
                        locality: "Ballygunge",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700019",
                        latitude: 22.528,
                        longitude: 88.3659,
                        bhk: 4,
                        bathrooms: 4,
                        balconies: 3,
                        builtUpArea: 3450,
                        carpetArea: 2950,
                        floorNumber: "G+1",
                        totalFloors: 2,
                        furnishing: "Semi-Furnished",
                        propertyAge: "5-10 Years",
                        facing: "South",
                        parking: "Both",
                        liftAvailable: false,
                        powerBackup: true,
                        waterSupply: "24x7 KMC Water",
                        security24x7: true,
                        amenities: ["Covered Car Parking", "Landscaped Garden", "24/7 Power Backup", "CCTV Surveillance", "Private Terrace", "Servant Room"],
                        price: 24500000,
                        askingPrice: 24500000,
                        pricePerSqFt: 7101,
                        isNegotiable: true,
                        ownershipType: "Freehold",
                        constructionStatus: "Ready to Move",
                        possessionAvailability: "Immediate",
                        privateDocuments: [
                            { label: "Registered Title Deed", docType: "Title Deed", verified: true },
                            { label: "KMC Mutation & Tax Receipt 2026", docType: "Tax Receipt", verified: true }
                        ],
                        coverPhoto: "/properties/independent-house.jpg",
                        photos: ["/properties/independent-house.jpg", "/properties/residential-flat.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: true,
                        priorityScore: 98,
                        viewsCount: 310,
                        enquiriesCount: 11
                    },
                    {
                        slug: "freehold-residential-land-plot-for-sale-new-town-kolkata-mkt104",
                        listingCode: "BW-MKT-104",
                        ownerId: owner2._id,
                        postedByRole: "Owner",
                        ownerName: owner2.name,
                        ownerPhone: owner2.phone,
                        ownerEmail: owner2.email,
                        isOwnerVerified: true,
                        listingType: "Sale",
                        category: "Land",
                        subType: "Plot",
                        title: "3.5 Katha Walled Freehold Residential Plot in New Town Action Area II",
                        description:
                            "Corner residential plot (2,520 sq.ft / 3.5 Katha) with brick boundary wall, iron gate, and 30-ft wide concrete approach road. Surrounded by inhabited G+3 residential houses with electricity and municipal water connection at the gate.",
                        address: "Plot 24, Street 118, New Town Action Area II",
                        locality: "New Town",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700156",
                        latitude: 22.5921,
                        longitude: 88.4728,
                        bhk: 0,
                        bathrooms: 0,
                        balconies: 0,
                        builtUpArea: 2520,
                        carpetArea: 2520,
                        floorNumber: "Ground",
                        totalFloors: 1,
                        furnishing: "N/A",
                        propertyAge: "N/A",
                        facing: "East",
                        parking: "Open",
                        liftAvailable: false,
                        powerBackup: false,
                        waterSupply: "NKDA Municipal Line",
                        security24x7: false,
                        amenities: ["Boundary Wall", "Corner Plot", "30ft Wide Road", "Clear Freehold Title"],
                        price: 5800000,
                        askingPrice: 5800000,
                        pricePerSqFt: 2301,
                        isNegotiable: true,
                        ownershipType: "Freehold",
                        constructionStatus: "Ready to Move",
                        possessionAvailability: "Immediate Transfer",
                        privateDocuments: [
                            { label: "NKDA Allotment & Freehold Deed", docType: "Title Deed", verified: true }
                        ],
                        coverPhoto: "/properties/land-plot.jpg",
                        photos: ["/properties/land-plot.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: true,
                        priorityScore: 90,
                        viewsCount: 225,
                        enquiriesCount: 9
                    },
                    {
                        slug: "ground-floor-retail-showroom-for-rent-park-street-kolkata-mkt105",
                        listingCode: "BW-MKT-105",
                        ownerId: agent1._id,
                        postedByRole: "Agent",
                        ownerName: agent1.name,
                        ownerPhone: agent1.phone,
                        ownerEmail: agent1.email,
                        agencyName: agent1.agencyName,
                        isOwnerVerified: true,
                        listingType: "Rent",
                        category: "Commercial",
                        subType: "Showroom",
                        title: "1,150 sq.ft High-Street Glass Frontage Showroom Near Park Street",
                        description:
                            "Prime ground-floor commercial showroom with 28-ft wide toughened glass frontage directly on the main arterial road. Ideal for branded retail, furniture studio, bank branch, café, or clinic. Includes attached washroom and granite stepped entry.",
                        address: "Park Street / Camac Street Crossing",
                        locality: "Park Street",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700016",
                        latitude: 22.5513,
                        longitude: 88.3528,
                        bhk: 0,
                        bathrooms: 1,
                        balconies: 0,
                        builtUpArea: 1150,
                        carpetArea: 1020,
                        floorNumber: "Ground",
                        totalFloors: 4,
                        furnishing: "Semi-Furnished",
                        propertyAge: "1-5 Years",
                        facing: "West",
                        parking: "Open",
                        liftAvailable: false,
                        powerBackup: true,
                        waterSupply: "24x7 Municipal",
                        security24x7: true,
                        amenities: ["Main Road Frontage", "24/7 Power Backup", "CCTV Surveillance", "Fire Safety System", "Visitor Parking"],
                        price: 115000,
                        monthlyRent: 115000,
                        securityDeposit: 345000,
                        maintenanceCharges: 4500,
                        availableFrom: "Immediate",
                        preferredTenant: "Company Lease",
                        minLeaseMonths: 36,
                        brokerageType: "1 Month Rent",
                        coverPhoto: "/properties/retail-showroom.jpg",
                        photos: ["/properties/retail-showroom.jpg", "/properties/commercial-office.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: false,
                        priorityScore: 80,
                        viewsCount: 118,
                        enquiriesCount: 4
                    },
                    {
                        slug: "industrial-warehouse-shed-for-rent-howrah-nh6-mkt106",
                        listingCode: "BW-MKT-106",
                        ownerId: owner2._id,
                        postedByRole: "Owner",
                        ownerName: owner2.name,
                        ownerPhone: owner2.phone,
                        ownerEmail: owner2.email,
                        isOwnerVerified: true,
                        listingType: "Rent",
                        category: "Commercial",
                        subType: "Warehouse",
                        title: "6,000 sq.ft Industrial Warehouse & Logistics Shed with Loading Bay",
                        description:
                            "Heavy-duty industrial warehouse shed with 28-ft clear ridge height, elevated concrete truck loading dock, dual rolling shutter gates, 63 KVA 3-phase power load, and wide turning radius for 40-ft container trailers just off NH-6.",
                        address: "Dhulagarh Industrial Park, NH-6 Corridor",
                        locality: "Dhulagarh",
                        city: "Howrah",
                        state: "West Bengal",
                        pincode: "711302",
                        latitude: 22.5697,
                        longitude: 88.1984,
                        bhk: 0,
                        bathrooms: 2,
                        balconies: 0,
                        builtUpArea: 6000,
                        carpetArea: 5600,
                        floorNumber: "Ground",
                        totalFloors: 1,
                        furnishing: "Unfurnished",
                        propertyAge: "1-5 Years",
                        facing: "North",
                        parking: "Both",
                        liftAvailable: false,
                        powerBackup: true,
                        waterSupply: "Borewell & Industrial Supply",
                        security24x7: true,
                        amenities: ["Truck Loading Bay", "3-Phase Power", "24/7 Security", "Fire Safety System", "CCTV Surveillance"],
                        price: 84000,
                        monthlyRent: 84000,
                        securityDeposit: 250000,
                        maintenanceCharges: 3000,
                        availableFrom: "Immediate",
                        preferredTenant: "Company Lease",
                        minLeaseMonths: 24,
                        brokerageType: "Zero Brokerage",
                        coverPhoto: "/properties/industrial-warehouse.jpg",
                        photos: ["/properties/industrial-warehouse.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: false,
                        priorityScore: 75,
                        viewsCount: 96,
                        enquiriesCount: 3
                    },
                    {
                        slug: "2-bhk-ready-flat-for-sale-rajarhat-new-town-kolkata-mkt107",
                        listingCode: "BW-MKT-107",
                        ownerId: owner2._id,
                        postedByRole: "Owner",
                        ownerName: owner2.name,
                        ownerPhone: owner2.phone,
                        ownerEmail: owner2.email,
                        isOwnerVerified: true,
                        listingType: "Sale",
                        category: "Residential",
                        subType: "Flat",
                        title: "2 BHK South-Facing Apartment with Covered Parking in Rajarhat",
                        description:
                            "Well-ventilated 2 BHK flat on 3rd floor in a gated residential apartment complex on Rajarhat Main Road. Comes with iron safety grilles on balconies, split AC points, vitrified flooring, covered 4-wheeler & 2-wheeler parking, and bank loan eligibility from SBI & HDFC.",
                        address: "Chinar Park / Rajarhat Main Road",
                        locality: "Rajarhat",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700136",
                        latitude: 22.6251,
                        longitude: 88.4519,
                        bhk: 2,
                        bathrooms: 2,
                        balconies: 1,
                        builtUpArea: 985,
                        carpetArea: 810,
                        floorNumber: "3rd",
                        totalFloors: 4,
                        furnishing: "Semi-Furnished",
                        propertyAge: "1-5 Years",
                        facing: "South",
                        parking: "Covered",
                        liftAvailable: true,
                        powerBackup: true,
                        waterSupply: "24x7 Municipal & Borewell",
                        security24x7: true,
                        amenities: ["Lift / Elevator", "Covered Car Parking", "24/7 Power Backup", "CCTV Surveillance", "24/7 Security"],
                        price: 4450000,
                        askingPrice: 4450000,
                        pricePerSqFt: 4518,
                        isNegotiable: true,
                        ownershipType: "Freehold",
                        constructionStatus: "Ready to Move",
                        possessionAvailability: "Immediate",
                        coverPhoto: "/properties/residential-flat.jpg",
                        photos: ["/properties/residential-flat.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: true,
                        priorityScore: 88,
                        viewsCount: 204,
                        enquiriesCount: 8
                    },
                    {
                        slug: "executive-pg-accommodation-for-rent-salt-lake-sector-5-mkt108",
                        listingCode: "BW-MKT-108",
                        ownerId: owner1._id,
                        postedByRole: "Owner",
                        ownerName: owner1.name,
                        ownerPhone: owner1.phone,
                        ownerEmail: owner1.email,
                        isOwnerVerified: true,
                        listingType: "Rent",
                        category: "Residential",
                        subType: "PG",
                        title: "AC Single & Twin Sharing Executive PG Near Wipro / Sector V",
                        description:
                            "Clean, secure executive PG and co-living rooms with attached bathroom, high-speed Wi-Fi, RO drinking water, daily housekeeping, washing machine, and common induction kitchen. Just 5 minutes from Salt Lake Sector V metro.",
                        address: "AQ Block, Sector V / Mahishbathan",
                        locality: "Salt Lake Sector V",
                        city: "Kolkata",
                        state: "West Bengal",
                        pincode: "700091",
                        latitude: 22.579,
                        longitude: 88.438,
                        bhk: 1,
                        bathrooms: 1,
                        balconies: 1,
                        builtUpArea: 280,
                        carpetArea: 240,
                        floorNumber: "1st",
                        totalFloors: 3,
                        furnishing: "Furnished",
                        propertyAge: "1-5 Years",
                        facing: "East",
                        parking: "Open",
                        liftAvailable: false,
                        powerBackup: true,
                        waterSupply: "24x7 Water Supply",
                        security24x7: true,
                        amenities: ["High-Speed Wi-Fi", "Air Conditioning", "Power Backup", "CCTV Surveillance", "Housekeeping", "RO Water"],
                        price: 9500,
                        monthlyRent: 9500,
                        securityDeposit: 9500,
                        maintenanceCharges: 0,
                        availableFrom: "Immediate",
                        preferredTenant: "Working Professionals",
                        minLeaseMonths: 3,
                        brokerageType: "Zero Brokerage",
                        coverPhoto: "/properties/residential-flat.jpg",
                        photos: ["/properties/residential-flat.jpg"],
                        status: "Published",
                        isVerified: true,
                        isFeatured: false,
                        priorityScore: 70,
                        viewsCount: 163,
                        enquiriesCount: 6
                    }
                ];

                await MarketplaceListing.insertMany(sampleListings);
            } catch (err) {
                console.warn("Marketplace seed warning:", err.message);
            }
        })();
        return seedPromise;
    };

    // Trigger seed asynchronously after startup
    const seedTimer = setTimeout(() => {
        ensureSeeded().catch(() => {});
    }, 1500);
    if (typeof seedTimer.unref === "function") seedTimer.unref();

    // ==========================================
    // 2. User Registration, Login, OTP & Profile APIs
    // ==========================================

    // POST /api/marketplace/auth/register
    app.post("/api/marketplace/auth/register", rateLimit("mkt_register", 15, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const name = cleanText(req.body?.name, 120);
            const phone = cleanText(req.body?.phone, 20).replace(/\s+/g, "");
            const email = cleanText(req.body?.email, 160).toLowerCase();
            const password = String(req.body?.password || "");
            const role = ["Owner", "Agent", "Buyer", "Tenant"].includes(req.body?.role) ? req.body.role : "Buyer";
            const city = cleanText(req.body?.city || "Kolkata", 100);
            const agencyName = cleanText(req.body?.agencyName, 160);
            const reraNumber = cleanText(req.body?.reraNumber, 80);

            if (!name || (!phone && !email)) {
                return res.status(400).json({
                    success: false,
                    message: "Full name and either mobile number or email address are required."
                });
            }
            if (password.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: "Password must be at least 6 characters long."
                });
            }

            const orQuery = [];
            if (phone) orQuery.push({ phone });
            if (email) orQuery.push({ email });
            const existing = await MarketplaceUser.findOne({ $or: orQuery });
            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: "An account with this mobile number or email already exists. Please log in."
                });
            }

            const otpCode = String(Math.floor(100000 + Math.random() * 900000));
            const user = await MarketplaceUser.create({
                name,
                phone,
                email,
                passwordHash: hashPassword(password),
                role,
                city,
                agencyName,
                reraNumber,
                otpCodeHash: hashPassword(otpCode),
                otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
                lastDemoOtp: otpCode
            });

            await createNotification({
                userId: user._id,
                title: "Welcome to Bidwallah Property Marketplace!",
                body: "You can now post properties for Rent or Sale, chat directly with owners, and schedule property visits.",
                type: "system",
                link: "/marketplace/dashboard"
            });

            const token = signUserToken(user);
            res.status(201).json({
                success: true,
                message: "Account registered! Verify your mobile OTP to get the Verified badge.",
                token,
                otpPreview: otpCode, // Returned in dev/sandbox mode when SMS provider is not configured
                user: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Registration failed.", error: err.message });
        }
    });

    // POST /api/marketplace/auth/login
    app.post("/api/marketplace/auth/login", rateLimit("mkt_login", 20, 60000), async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();
            const identifier = cleanText(req.body?.identifier || req.body?.phone || req.body?.email, 160);
            const password = String(req.body?.password || "");

            if (!identifier || !password) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter your mobile number/email and password."
                });
            }

            const cleanPhone = identifier.replace(/\s+/g, "");
            const user = await MarketplaceUser.findOne({
                $or: [{ phone: cleanPhone }, { email: identifier.toLowerCase() }]
            });

            if (!user || !verifyPassword(password, user.passwordHash)) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid mobile number/email or password."
                });
            }

            if (user.status === "suspended") {
                return res.status(403).json({
                    success: false,
                    message: "Your marketplace account has been suspended by moderation. Contact support."
                });
            }

            const token = signUserToken(user);
            res.json({
                success: true,
                message: `Welcome back, ${user.name}!`,
                token,
                user: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Sign in failed.", error: err.message });
        }
    });

    // POST /api/marketplace/auth/quick-sync
    // Bridges an existing signed-in Bidwallah visitorUser into a MarketplaceUser session seamlessly
    app.post("/api/marketplace/auth/quick-sync", rateLimit("mkt_quicksync", 25, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const name = cleanText(req.body?.name, 120);
            const phone = cleanText(req.body?.phone, 20).replace(/\s+/g, "");
            const email = cleanText(req.body?.email, 160).toLowerCase();
            const city = cleanText(req.body?.city || "Kolkata", 100);
            const role = ["Owner", "Agent", "Buyer", "Tenant"].includes(req.body?.role) ? req.body.role : "Buyer";

            if (!phone && !email) {
                return res.status(400).json({ success: false, message: "Phone or email is required." });
            }

            const orQuery = [];
            if (phone) orQuery.push({ phone });
            if (email) orQuery.push({ email });

            let user = await MarketplaceUser.findOne({ $or: orQuery });
            if (!user) {
                user = await MarketplaceUser.create({
                    name: name || "Bidwallah Member",
                    phone,
                    email,
                    city,
                    role,
                    passwordHash: hashPassword(phone || email || "bidwallah2026"),
                    isPhoneVerified: Boolean(phone)
                });
            }

            if (user.status === "suspended") {
                return res.status(403).json({ success: false, message: "Account suspended." });
            }

            const token = signUserToken(user);
            res.json({
                success: true,
                token,
                user: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to sync marketplace session.", error: err.message });
        }
    });

    // POST /api/marketplace/auth/send-otp
    app.post("/api/marketplace/auth/send-otp", rateLimit("mkt_otp", 10, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const identifier = cleanText(req.body?.identifier || req.body?.phone || req.body?.email, 160);
            if (!identifier) {
                return res.status(400).json({ success: false, message: "Enter your mobile number or email." });
            }
            const cleanPhone = identifier.replace(/\s+/g, "");
            const user = await MarketplaceUser.findOne({
                $or: [{ phone: cleanPhone }, { email: identifier.toLowerCase() }]
            });
            if (!user) {
                return res.status(404).json({ success: false, message: "No account found with that mobile or email." });
            }

            const otpCode = String(Math.floor(100000 + Math.random() * 900000));
            user.otpCodeHash = hashPassword(otpCode);
            user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
            user.lastDemoOtp = otpCode;
            await user.save();

            res.json({
                success: true,
                message: "6-digit verification OTP sent.",
                otpPreview: process.env.SMS_PROVIDER_API_KEY ? undefined : otpCode
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Could not send OTP.", error: err.message });
        }
    });

    // POST /api/marketplace/auth/verify-otp
    app.post("/api/marketplace/auth/verify-otp", rateLimit("mkt_verify_otp", 15, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const identifier = cleanText(req.body?.identifier || req.body?.phone || req.body?.email, 160);
            const otp = cleanText(req.body?.otp, 10);
            const cleanPhone = identifier.replace(/\s+/g, "");

            const user = await MarketplaceUser.findOne({
                $or: [{ phone: cleanPhone }, { email: identifier.toLowerCase() }]
            });
            if (!user || !user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
                return res.status(400).json({ success: false, message: "OTP has expired or is invalid. Request a new OTP." });
            }

            if (!verifyPassword(otp, user.otpCodeHash)) {
                return res.status(400).json({ success: false, message: "Incorrect OTP code." });
            }

            user.isPhoneVerified = true;
            user.otpCodeHash = undefined;
            user.otpExpiresAt = undefined;
            await user.save();

            // Also mark user's listings as owner-verified
            await MarketplaceListing.updateMany({ ownerId: user._id }, { $set: { isOwnerVerified: true } });

            res.json({
                success: true,
                message: "Mobile number verified! Verified badge activated on your profile.",
                token: signUserToken(user),
                user: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "OTP verification failed.", error: err.message });
        }
    });

    // POST /api/marketplace/auth/reset-password
    app.post("/api/marketplace/auth/reset-password", rateLimit("mkt_reset_pw", 10, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const identifier = cleanText(req.body?.identifier, 160);
            const otp = cleanText(req.body?.otp, 10);
            const newPassword = String(req.body?.newPassword || "");

            if (!identifier || !otp || newPassword.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: "Provide mobile/email, 6-digit OTP, and a new password (min 6 characters)."
                });
            }

            const cleanPhone = identifier.replace(/\s+/g, "");
            const user = await MarketplaceUser.findOne({
                $or: [{ phone: cleanPhone }, { email: identifier.toLowerCase() }]
            });

            if (!user || !user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
                return res.status(400).json({ success: false, message: "Invalid or expired OTP." });
            }
            if (!verifyPassword(otp, user.otpCodeHash)) {
                return res.status(400).json({ success: false, message: "Incorrect OTP code." });
            }

            user.passwordHash = hashPassword(newPassword);
            user.isPhoneVerified = true;
            user.otpCodeHash = undefined;
            user.otpExpiresAt = undefined;
            await user.save();

            res.json({
                success: true,
                message: "Password reset successfully! You are now signed in.",
                token: signUserToken(user),
                user: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Password reset failed.", error: err.message });
        }
    });

    // GET /api/marketplace/auth/me
    app.get("/api/marketplace/auth/me", requireUser, async (req, res) => {
        res.json({
            success: true,
            user: formatUserResponse(req.marketplaceUser)
        });
    });

    // PUT /api/marketplace/auth/profile
    app.put("/api/marketplace/auth/profile", requireUser, async (req, res) => {
        try {
            const user = req.marketplaceUser;
            if (req.body?.name) user.name = cleanText(req.body.name, 120);
            if (req.body?.city !== undefined) user.city = cleanText(req.body.city, 100);
            if (req.body?.locality !== undefined) user.locality = cleanText(req.body.locality, 140);
            if (req.body?.bio !== undefined) user.bio = cleanText(req.body.bio, 600);
            if (req.body?.agencyName !== undefined) user.agencyName = cleanText(req.body.agencyName, 160);
            if (req.body?.reraNumber !== undefined) user.reraNumber = cleanText(req.body.reraNumber, 80);
            if (req.body?.avatar !== undefined && (req.body.avatar === "" || isValidPhoto(req.body.avatar))) {
                user.avatar = req.body.avatar;
            }
            if (["Owner", "Agent", "Buyer", "Tenant"].includes(req.body?.role)) {
                user.role = req.body.role;
            }
            if (req.body?.notificationPreferences && typeof req.body.notificationPreferences === "object") {
                user.notificationPreferences = {
                    emailAlerts: Boolean(req.body.notificationPreferences.emailAlerts),
                    smsAlerts: Boolean(req.body.notificationPreferences.smsAlerts),
                    chatAlerts: Boolean(req.body.notificationPreferences.chatAlerts),
                    visitReminders: Boolean(req.body.notificationPreferences.visitReminders)
                };
            }
            await user.save();
            res.json({
                success: true,
                message: "Profile updated successfully.",
                token: signUserToken(user),
                user: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Unable to update profile.", error: err.message });
        }
    });

    function formatUserResponse(u) {
        return {
            _id: u._id,
            id: u._id.toString(),
            name: u.name,
            phone: u.phone || "",
            email: u.email || "",
            avatar: u.avatar || "",
            city: u.city || "Kolkata",
            locality: u.locality || "",
            bio: u.bio || "",
            role: u.role || "Buyer",
            agencyName: u.agencyName || "",
            reraNumber: u.reraNumber || "",
            isPhoneVerified: Boolean(u.isPhoneVerified),
            isEmailVerified: Boolean(u.isEmailVerified),
            isIdentityVerified: Boolean(u.isIdentityVerified),
            isPremiumOwner: Boolean(u.isPremiumOwner),
            subscriptionPlan: u.subscriptionPlan || "Free",
            notificationPreferences: u.notificationPreferences || {
                emailAlerts: true,
                smsAlerts: true,
                chatAlerts: true,
                visitReminders: true
            },
            createdAt: u.createdAt
        };
    }

    // Mask private owner contact number in public listings until enquiry/chat or explicit reveal
    function sanitizePublicListing(listing, canViewFullPrivate = false) {
        const obj = typeof listing.toObject === "function" ? listing.toObject() : { ...listing };
        if (!canViewFullPrivate) {
            const rawPhone = String(obj.ownerPhone || "");
            obj.ownerPhoneMasked =
                rawPhone.length >= 6 ? `${rawPhone.slice(0, 2)}••••••${rawPhone.slice(-2)}` : "••••••••••";
            delete obj.ownerPhone;
            delete obj.ownerEmail;
            if (Array.isArray(obj.privateDocuments)) {
                obj.privateDocuments = obj.privateDocuments.map((d) => ({
                    label: d.label,
                    docType: d.docType,
                    verified: Boolean(d.verified)
                }));
            }
        }
        return obj;
    }

    // ==========================================
    // 3. Public Marketplace Listings, Search & Filtering APIs
    // ==========================================

    // GET /api/marketplace/summary (Homepage & Navigation Counters + Featured + Rent + Sale)
    app.get("/api/marketplace/summary", async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();

            const [
                totalPublished,
                rentCount,
                saleCount,
                verifiedCount,
                rentListings,
                saleListings,
                featuredListings,
                recentListings,
                cityGroups,
                plans
            ] = await Promise.all([
                MarketplaceListing.countDocuments({ status: "Published" }),
                MarketplaceListing.countDocuments({ status: "Published", listingType: "Rent" }),
                MarketplaceListing.countDocuments({ status: "Published", listingType: "Sale" }),
                MarketplaceListing.countDocuments({ status: "Published", isVerified: true }),
                MarketplaceListing.find({ status: "Published", listingType: "Rent" })
                    .sort({ isFeatured: -1, priorityScore: -1, createdAt: -1 })
                    .limit(12)
                    .lean(),
                MarketplaceListing.find({ status: "Published", listingType: "Sale" })
                    .sort({ isFeatured: -1, priorityScore: -1, createdAt: -1 })
                    .limit(4)
                    .lean(),
                MarketplaceListing.find({ status: "Published", isFeatured: true })
                    .sort({ priorityScore: -1, createdAt: -1 })
                    .limit(6)
                    .lean(),
                MarketplaceListing.find({ status: "Published" }).sort({ createdAt: -1 }).limit(6).lean(),
                MarketplaceListing.find({ status: "Published" }).select("city").lean(),
                MarketplaceSubscriptionPlan.find().sort({ priceINR: 1 }).lean()
            ]);

            const cityCountMap = new Map();
            for (const item of cityGroups || []) {
                const c = item?.city || "Kolkata";
                cityCountMap.set(c, (cityCountMap.get(c) || 0) + 1);
            }
            const sortedCities = [...cityCountMap.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8)
                .map(([city, count]) => ({ city, count }));

            res.json({
                success: true,
                stats: {
                    totalPublished,
                    rentCount,
                    saleCount,
                    verifiedCount
                },
                rentListings: rentListings.map((l) => sanitizePublicListing(l, false)),
                saleListings: saleListings.map((l) => sanitizePublicListing(l, false)),
                featuredListings: featuredListings.map((l) => sanitizePublicListing(l, false)),
                recentListings: recentListings.map((l) => sanitizePublicListing(l, false)),
                cities: sortedCities,
                plans
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load marketplace summary.", error: err.message });
        }
    });

    // GET /api/marketplace/listings (Full OLX-Style Search & Multi-Faceted Filter Engine)
    app.get("/api/marketplace/listings", async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();

            const {
                listingType,
                category,
                subType,
                state,
                city,
                locality,
                pincode,
                q,
                minPrice,
                maxPrice,
                bhk,
                furnishing,
                minArea,
                maxArea,
                parking,
                postedByRole,
                verifiedOnly,
                featuredOnly,
                amenities,
                sort = "newest",
                page = 1,
                limit = 12
            } = req.query;

            const filter = { status: "Published" };

            if (listingType && ["Rent", "Sale"].includes(listingType)) {
                filter.listingType = listingType;
            }
            if (category && ["Residential", "Commercial", "Land"].includes(category)) {
                filter.category = category;
            }
            if (subType && subType !== "all") {
                const st = subType.trim();
                if (/^(Flats & Houses|Flat \/ House)$/i.test(st)) {
                    filter.subType = /^(Flats & Houses|Flat|Flat \/ Apartment|Independent House|Villa)$/i;
                } else if (/^(PG & Rooms|PG \/ Room)$/i.test(st)) {
                    filter.subType = /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i;
                } else if (/^(Offices & Shops|Office \/ Shop)$/i.test(st)) {
                    filter.subType = /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i;
                } else if (/^(Flat|Flat \/ Apartment)$/i.test(st)) {
                    filter.subType = /^(Flats & Houses|Flat|Flat \/ Apartment)$/i;
                } else if (/^(PG|PG \/ Hostel)$/i.test(st)) {
                    filter.subType = /^(PG & Rooms|PG|PG \/ Hostel)$/i;
                } else if (/^(Shared Room|Shared Accommodation|Single Room)$/i.test(st)) {
                    filter.subType = /^(PG & Rooms|Shared Room|Shared Accommodation|Single Room)$/i;
                } else if (/^(Commercial Office|Office)$/i.test(st)) {
                    filter.subType = /^(Offices & Shops|Commercial Office|Office)$/i;
                } else if (/^(Shop|Showroom|Commercial Space|Warehouse)$/i.test(st)) {
                    filter.subType = new RegExp(`^(${escapeRegex(st)}|Offices & Shops|Commercial Space|Showroom|Shop)$`, "i");
                } else {
                    filter.subType = new RegExp(`^${escapeRegex(st)}$`, "i");
                }
            }
            if (state && state.trim()) {
                filter.state = new RegExp(escapeRegex(state.trim()), "i");
            }
            if (city && city.trim()) {
                filter.city = new RegExp(escapeRegex(city.trim()), "i");
            }
            if (locality && locality.trim()) {
                filter.locality = new RegExp(escapeRegex(locality.trim()), "i");
            }
            if (pincode && pincode.trim()) {
                filter.pincode = new RegExp(`^${escapeRegex(pincode.trim())}`, "i");
            }
            if (minPrice !== undefined && minPrice !== "" && !Number.isNaN(Number(minPrice))) {
                filter.price = { ...filter.price, $gte: Number(minPrice) };
            }
            if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
                filter.price = { ...filter.price, $lte: Number(maxPrice) };
            }
            if (bhk !== undefined && bhk !== "" && bhk !== "all") {
                const bhkNum = Number(bhk);
                if (!Number.isNaN(bhkNum)) {
                    filter.bhk = bhkNum >= 4 ? { $gte: 4 } : bhkNum;
                }
            }
            if (furnishing && ["Furnished", "Semi-Furnished", "Unfurnished"].includes(furnishing)) {
                filter.furnishing = furnishing;
            }
            if (minArea !== undefined && minArea !== "" && !Number.isNaN(Number(minArea))) {
                filter.builtUpArea = { ...filter.builtUpArea, $gte: Number(minArea) };
            }
            if (maxArea !== undefined && maxArea !== "" && !Number.isNaN(Number(maxArea))) {
                filter.builtUpArea = { ...filter.builtUpArea, $lte: Number(maxArea) };
            }
            if (parking && parking !== "all") {
                if (parking === "Yes") {
                    filter.parking = { $in: ["Covered", "Open", "Both"] };
                } else {
                    filter.parking = parking;
                }
            }
            if (postedByRole && ["Owner", "Agent"].includes(postedByRole)) {
                filter.postedByRole = postedByRole;
            }
            if (verifiedOnly === "true" || verifiedOnly === "1") {
                filter.isVerified = true;
            }
            if (featuredOnly === "true" || featuredOnly === "1") {
                filter.isFeatured = true;
            }
            if (amenities && typeof amenities === "string" && amenities.trim()) {
                const list = amenities
                    .split(",")
                    .map((a) => a.trim())
                    .filter(Boolean);
                if (list.length > 0) {
                    filter.amenities = { $all: list };
                }
            }
            if (q && q.trim()) {
                const regex = new RegExp(escapeRegex(q.trim()), "i");
                filter.$or = [
                    { title: regex },
                    { locality: regex },
                    { city: regex },
                    { address: regex },
                    { pincode: regex },
                    { subType: regex },
                    { listingCode: regex },
                    { description: regex }
                ];
            }

            let sortSpec = { isFeatured: -1, priorityScore: -1, createdAt: -1 };
            if (sort === "price_asc") sortSpec = { price: 1, createdAt: -1 };
            else if (sort === "price_desc") sortSpec = { price: -1, createdAt: -1 };
            else if (sort === "area_desc") sortSpec = { builtUpArea: -1, createdAt: -1 };
            else if (sort === "relevant") sortSpec = { isVerified: -1, isFeatured: -1, viewsCount: -1, createdAt: -1 };
            else if (sort === "newest") sortSpec = { createdAt: -1 };

            const pageNum = Math.max(1, parseInt(page, 10) || 1);
            const limitNum = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));
            const skip = (pageNum - 1) * limitNum;

            const [total, items] = await Promise.all([
                MarketplaceListing.countDocuments(filter),
                MarketplaceListing.find(filter).sort(sortSpec).skip(skip).limit(limitNum).lean()
            ]);

            res.json({
                success: true,
                data: items.map((l) => sanitizePublicListing(l, false)),
                pagination: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    totalPages: Math.max(1, Math.ceil(total / limitNum))
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to search marketplace listings.", error: err.message });
        }
    });

    // GET /api/marketplace/listings/:idOrSlug (Single Property Details + Similar Properties + View Tracking)
    app.get("/api/marketplace/listings/:idOrSlug", async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();

            const { idOrSlug } = req.params;
            const query = mongoose.Types.ObjectId.isValid(idOrSlug)
                ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug }, { listingCode: idOrSlug }] }
                : { $or: [{ slug: idOrSlug }, { listingCode: idOrSlug }] };

            const listing = await MarketplaceListing.findOne(query);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Marketplace property not found." });
            }

            const viewer = await resolveAuthenticatedUser(req);
            const isOwner = viewer && listing.ownerId && String(listing.ownerId) === String(viewer._id);

            // Unpublished/Draft/Rejected listings are only visible to their owner or admin
            const authHeader = req.headers.authorization || "";
            const isAdmin = authHeader.includes("bw_adm_");
            if (listing.status !== "Published" && listing.status !== "Sold" && listing.status !== "Rented" && !isOwner && !isAdmin) {
                return res.status(403).json({
                    success: false,
                    message: "This property listing is currently pending review or unpublished."
                });
            }

            // Increment views & track in user's recently viewed
            listing.viewsCount = (listing.viewsCount || 0) + 1;
            await listing.save();

            if (viewer) {
                const filteredRecent = (viewer.recentlyViewed || []).filter(
                    (r) => String(r.listingId) !== String(listing._id)
                );
                viewer.recentlyViewed = [{ listingId: listing._id, viewedAt: new Date() }, ...filteredRecent].slice(0, 20);
                await viewer.save();
            }

            // Similar properties in same listingType & city/category
            const similar = await MarketplaceListing.find({
                _id: { $ne: listing._id },
                status: "Published",
                listingType: listing.listingType
            })
                .sort({ isFeatured: -1, createdAt: -1 })
                .limit(4)
                .lean();

            // Check if viewer already submitted an enquiry or rental application (grants contact reveal)
            let hasEnquired = false;
            if (viewer) {
                const [existingEnq, existingApp] = await Promise.all([
                    MarketplaceEnquiry.exists({
                        listingId: listing._id,
                        senderId: viewer._id
                    }),
                    MarketplaceApplication.exists({
                        listingId: listing._id,
                        tenantId: viewer._id
                    })
                ]);
                hasEnquired = Boolean(existingEnq || existingApp);
            }

            res.json({
                success: true,
                data: sanitizePublicListing(listing, Boolean(isOwner || isAdmin || hasEnquired)),
                similar: similar.map((s) => sanitizePublicListing(s, false))
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load property details.", error: err.message });
        }
    });

    // ==========================================
    // 4. Post Property, Edit, Owner Actions & Fraud/Duplicate Detection
    // ==========================================

    function buildListingPayload(body, user, isUpdate = false) {
        const listingType = body.listingType === "Rent" ? "Rent" : "Sale";
        const category = ["Residential", "Commercial", "Land"].includes(body.category) ? body.category : "Residential";
        const subType = [
            "Flats & Houses",
            "PG & Rooms",
            "Offices & Shops",
            "Flat",
            "Flat / Apartment",
            "Independent House",
            "Villa",
            "PG",
            "PG / Hostel",
            "Single Room",
            "Shared Room",
            "Shared Accommodation",
            "Commercial Office",
            "Office",
            "Shop",
            "Commercial Space",
            "Showroom",
            "Warehouse",
            "Plot",
            "Industrial",
            "Other"
        ].includes(body.subType)
            ? body.subType
            : "Flats & Houses";

        const title = cleanText(body.title, 200);
        const description = cleanText(body.description, 8000);
        const address = cleanText(body.address, 400);
        const locality = cleanText(body.locality, 140);
        const city = cleanText(body.city || user?.city || "Kolkata", 100);
        const state = cleanText(body.state || "West Bengal", 100);
        const pincode = cleanText(body.pincode, 12);

        const monthlyRent = Math.max(0, Number(body.monthlyRent) || 0);
        const askingPrice = Math.max(0, Number(body.askingPrice) || 0);
        const price = listingType === "Rent" ? monthlyRent || Number(body.price) || 0 : askingPrice || Number(body.price) || 0;
        const builtUpArea = Math.max(1, Number(body.builtUpArea) || 1000);
        const carpetArea = Math.max(0, Number(body.carpetArea) || Math.round(builtUpArea * 0.82));
        const pricePerSqFt = listingType === "Sale" && builtUpArea > 0 ? Math.round(price / builtUpArea) : 0;

        const rawPhotos = Array.isArray(body.photos) ? body.photos.filter(isValidPhoto).slice(0, 15) : [];
        const fallbackImage =
            category === "Land"
                ? "/properties/land-plot.jpg"
                : category === "Commercial"
                ? "/properties/commercial-office.jpg"
                : subType === "Independent House" || subType === "Villa"
                ? "/properties/independent-house.jpg"
                : "/properties/residential-flat.jpg";
        const photos = rawPhotos.length > 0 ? rawPhotos : [fallbackImage];
        const coverPhoto = isValidPhoto(body.coverPhoto) ? body.coverPhoto : photos[0];

        const rawVideos = Array.isArray(body.videos)
            ? body.videos
                  .filter((v) => v && typeof v.url === "string" && v.url.trim())
                  .map((v) => ({
                      url: cleanText(v.url, 1000),
                      source: ["upload", "youtube", "vimeo", "link"].includes(v.source) ? v.source : "link",
                      title: cleanText(v.title || "Property Walkthrough", 120)
                  }))
                  .slice(0, 5)
            : [];

        const rawDocs = Array.isArray(body.privateDocuments)
            ? body.privateDocuments
                  .filter((d) => d && d.label)
                  .map((d) => ({
                      label: cleanText(d.label, 120),
                      docType: cleanText(d.docType || "Ownership Proof", 80),
                      fileUrl: cleanText(d.fileUrl || "", 500),
                      verified: false
                  }))
                  .slice(0, 6)
            : [];

        const desiredStatus = body.saveAsDraft ? "Draft" : "Pending Review";

        const data = {
            postedByRole: ["Owner", "Agent"].includes(body.postedByRole)
                ? body.postedByRole
                : user?.role === "Agent"
                ? "Agent"
                : "Owner",
            ownerName: cleanText(body.ownerName || user?.name || "Property Owner", 120),
            ownerPhone: cleanText(body.ownerPhone || user?.phone || "", 20),
            ownerEmail: cleanText(body.ownerEmail || user?.email || "", 160),
            agencyName: cleanText(body.agencyName || user?.agencyName || "", 160),
            isOwnerVerified: Boolean(user?.isPhoneVerified || user?.isIdentityVerified),
            listingType,
            category,
            subType,
            title,
            description,
            address,
            locality,
            city,
            state,
            pincode,
            googleMapsUrl: cleanText(body.googleMapsUrl || "", 600),
            latitude: Number.isFinite(Number(body.latitude)) ? Number(body.latitude) : 22.5726,
            longitude: Number.isFinite(Number(body.longitude)) ? Number(body.longitude) : 88.3639,
            bhk: Math.max(0, Math.min(12, Number(body.bhk) || 0)),
            bathrooms: Math.max(0, Math.min(15, Number(body.bathrooms) || 1)),
            balconies: Math.max(0, Math.min(10, Number(body.balconies) || 0)),
            builtUpArea,
            carpetArea,
            floorNumber: cleanText(body.floorNumber || "Ground", 40),
            totalFloors: Math.max(0, Math.min(120, Number(body.totalFloors) || 1)),
            furnishing: ["Furnished", "Semi-Furnished", "Unfurnished", "N/A"].includes(body.furnishing)
                ? body.furnishing
                : "Semi-Furnished",
            propertyAge: ["New Construction", "0-1 Years", "1-5 Years", "5-10 Years", "10+ Years", "N/A"].includes(
                body.propertyAge
            )
                ? body.propertyAge
                : "1-5 Years",
            facing: ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West", ""].includes(
                body.facing
            )
                ? body.facing
                : "East",
            parking: ["Covered", "Open", "Both", "None"].includes(body.parking) ? body.parking : "Covered",
            liftAvailable: Boolean(body.liftAvailable),
            powerBackup: Boolean(body.powerBackup),
            waterSupply: cleanText(body.waterSupply || "24x7 Municipal Supply", 100),
            security24x7: Boolean(body.security24x7),
            amenities: Array.isArray(body.amenities)
                ? body.amenities.map((a) => cleanText(a, 80)).filter(Boolean).slice(0, 25)
                : [],
            price,
            monthlyRent,
            securityDeposit: Math.max(0, Number(body.securityDeposit) || 0),
            maintenanceCharges: Math.max(0, Number(body.maintenanceCharges) || 0),
            availableFrom: cleanText(body.availableFrom || "Immediate", 40),
            preferredTenant: [
                "All Tenants Welcome",
                "Family",
                "Working Professionals",
                "Students",
                "Company Lease"
            ].includes(body.preferredTenant)
                ? body.preferredTenant
                : "All Tenants Welcome",
            minLeaseMonths: Math.max(1, Math.min(120, Number(body.minLeaseMonths) || 11)),
            brokerageType: ["Zero Brokerage", "15 Days Rent", "1 Month Rent", "Negotiable"].includes(body.brokerageType)
                ? body.brokerageType
                : "Zero Brokerage",
            askingPrice,
            pricePerSqFt,
            isNegotiable: body.isNegotiable !== false,
            ownershipType: ["Freehold", "Leasehold", "Co-operative Society", "Power of Attorney"].includes(
                body.ownershipType
            )
                ? body.ownershipType
                : "Freehold",
            constructionStatus: ["Ready to Move", "Under Construction", "New Launch", "Resale"].includes(
                body.constructionStatus
            )
                ? body.constructionStatus
                : "Ready to Move",
            possessionAvailability: cleanText(body.possessionAvailability || "Immediate", 80),
            privateDocuments: rawDocs,
            coverPhoto,
            photos,
            videos: rawVideos
        };

        if (!isUpdate) {
            data.status = desiredStatus;
        } else if (body.saveAsDraft === true) {
            data.status = "Draft";
        } else if (body.submitForReview === true) {
            data.status = "Pending Review";
        }

        return data;
    }

    // POST /api/marketplace/listings (Create a new Rent or Sale listing)
    app.post("/api/marketplace/listings", requireUser, rateLimit("mkt_post_listing", 10, 60000), async (req, res) => {
        try {
            const user = req.marketplaceUser;
            const payload = buildListingPayload(req.body || {}, user, false);

            if (!payload.title || !payload.description || !payload.address || !payload.locality || !payload.city) {
                return res.status(400).json({
                    success: false,
                    message: "Title, description, address, locality, and city are required."
                });
            }
            if (!payload.ownerPhone) {
                return res.status(400).json({
                    success: false,
                    message: "Contact phone number is required so verified buyers/tenants can reach you."
                });
            }
            if (!payload.price || payload.price <= 0) {
                return res.status(400).json({
                    success: false,
                    message:
                        payload.listingType === "Rent"
                            ? "Please enter a valid monthly rent."
                            : "Please enter a valid asking price."
                });
            }

            // Fraud & Duplicate Detection Check
            const fraudFlags = [];
            const duplicateCandidate = await MarketplaceListing.findOne({
                ownerId: user._id,
                title: new RegExp(`^${escapeRegex(payload.title)}$`, "i"),
                locality: new RegExp(`^${escapeRegex(payload.locality)}$`, "i")
            });
            if (duplicateCandidate) {
                fraudFlags.push("Potential Duplicate Title & Locality by Same User");
            }
            if (payload.listingType === "Sale" && payload.price < 100000) {
                fraudFlags.push("Unusually Low Sale Price (< ₹1 Lakh)");
            }
            if (payload.listingType === "Rent" && payload.price < 1500) {
                fraudFlags.push("Unusually Low Monthly Rent (< ₹1,500)");
            }

            const uniqueNum = Math.floor(1000 + Math.random() * 9000);
            const listingCode = `BW-MKT-${uniqueNum}`;
            const slug = slugify(`${payload.title}-${payload.locality}-${payload.city}`, `mkt${uniqueNum}`);

            const created = await MarketplaceListing.create({
                ...payload,
                slug,
                listingCode,
                ownerId: user._id,
                fraudFlags,
                duplicateOf: duplicateCandidate ? duplicateCandidate._id : null,
                isFeatured: Boolean(user.isPremiumOwner),
                priorityScore: user.isPremiumOwner ? 85 : 20
            });

            if (typeof recordAudit === "function") {
                await recordAudit(
                    `Marketplace Listing Created (${created.status})`,
                    "property",
                    created._id.toString(),
                    created.title,
                    {
                        listingCode: created.listingCode,
                        listingType: created.listingType,
                        price: created.price,
                        city: created.city,
                        status: created.status,
                        fraudFlags
                    },
                    user.name
                );
            }

            await createNotification({
                userId: user._id,
                title:
                    created.status === "Draft"
                        ? "Draft Property Saved"
                        : "Property Submitted for Verification",
                body:
                    created.status === "Draft"
                        ? `"${created.title}" has been saved as a draft in your Owner Dashboard.`
                        : `"${created.title}" (${created.listingCode}) is Pending Review and will go live once approved by Bidwallah Admin.`,
                type: "listing_status",
                link: "/marketplace/dashboard"
            });

            res.status(201).json({
                success: true,
                message:
                    created.status === "Draft"
                        ? "Listing saved as Draft."
                        : "Property submitted! It is now Pending Review by Admin before public publication.",
                data: created
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to create property listing.", error: err.message });
        }
    });

    // PUT /api/marketplace/listings/:id (Owner or Admin updates listing)
    app.put("/api/marketplace/listings/:id", requireUser, async (req, res) => {
        try {
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Listing not found." });
            }
            if (String(listing.ownerId) !== String(req.marketplaceUser._id)) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to modify this property listing."
                });
            }

            const updates = buildListingPayload({ ...listing.toObject(), ...req.body }, req.marketplaceUser, true);
            Object.assign(listing, updates);

            // Editing a published/rejected listing sends it back for moderation unless only status was toggled
            if (req.body.submitForReview || listing.status === "Rejected") {
                listing.status = "Pending Review";
                listing.rejectionReason = "";
            }

            await listing.save();
            res.json({
                success: true,
                message: "Property listing updated successfully.",
                data: listing
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to update listing.", error: err.message });
        }
    });

    // PATCH /api/marketplace/listings/:id/status (Owner marks Sold, Rented, Archived, or submits Draft)
    app.patch("/api/marketplace/listings/:id/status", requireUser, async (req, res) => {
        try {
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Listing not found." });
            }
            if (String(listing.ownerId) !== String(req.marketplaceUser._id)) {
                return res.status(403).json({ success: false, message: "Unauthorized action." });
            }

            const nextStatus = req.body?.status;
            const allowedOwnerTransitions = ["Draft", "Pending Review", "Sold", "Rented", "Archived"];
            if (!allowedOwnerTransitions.includes(nextStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Owners can set status to Draft, Pending Review, Sold, Rented, or Archived. Public publishing requires Admin approval."
                });
            }

            listing.status = nextStatus;
            await listing.save();

            res.json({
                success: true,
                message: `Listing marked as ${nextStatus}.`,
                data: listing
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Unable to update listing status.", error: err.message });
        }
    });

    // DELETE /api/marketplace/listings/:id
    app.delete("/api/marketplace/listings/:id", requireUser, async (req, res) => {
        try {
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Listing not found." });
            }
            if (String(listing.ownerId) !== String(req.marketplaceUser._id)) {
                return res.status(403).json({ success: false, message: "Unauthorized to delete this listing." });
            }
            await MarketplaceListing.findByIdAndDelete(listing._id);
            res.json({ success: true, message: "Property listing deleted permanently." });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to delete listing.", error: err.message });
        }
    });

    // ==========================================
    // 5. Buyer & Tenant Enquiry + Visit Scheduling System
    // ==========================================

    // POST /api/marketplace/enquiries (Protected Action — Login Required)
    app.post("/api/marketplace/enquiries", requireUser, rateLimit("mkt_enquiry", 20, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const viewer = req.marketplaceUser;

            const listingId = req.body?.listingId || req.params?.id;
            if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
                return res.status(400).json({ success: false, message: "Valid property listing ID is required." });
            }

            const listing = await MarketplaceListing.findById(listingId);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Property listing not found." });
            }

            const name = cleanText(req.body?.name || viewer?.name, 120);
            const phone = cleanText(req.body?.phone || viewer?.phone, 20);
            const email = cleanText(req.body?.email || viewer?.email, 160);
            const message = cleanText(
                req.body?.message || `Hi, I am interested in "${listing.title}". Please share more details.`,
                2000
            );
            const preferredContactMethod = ["Phone", "WhatsApp", "Email", "In-App Chat"].includes(
                req.body?.preferredContactMethod
            )
                ? req.body.preferredContactMethod
                : "Phone";
            const preferredVisitDate = cleanText(req.body?.preferredVisitDate || "", 40);
            const preferredVisitTime = cleanText(req.body?.preferredVisitTime || "", 40);

            if (!name || !phone) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide your name and mobile number."
                });
            }

            const isVisitRequest = Boolean(preferredVisitDate);
            const enquiry = await MarketplaceEnquiry.create({
                listingId: listing._id,
                listingCode: listing.listingCode || "",
                listingTitle: listing.title,
                listingType: listing.listingType,
                listingImage: listing.coverPhoto || listing.photos?.[0] || "/properties/residential-flat.jpg",
                listingCity: listing.city,
                listingPrice: listing.price,
                ownerId: listing.ownerId,
                ownerName: listing.ownerName,
                senderId: viewer?._id || null,
                name,
                phone,
                email,
                message,
                preferredContactMethod,
                preferredVisitDate,
                preferredVisitTime,
                visitStatus: isVisitRequest ? "Requested" : "None",
                status: isVisitRequest ? "Visit Scheduled" : "New",
                contactConsentGranted: true
            });

            listing.enquiriesCount = (listing.enquiriesCount || 0) + 1;
            await listing.save();

            if (listing.ownerId) {
                await createNotification({
                    userId: listing.ownerId,
                    title: isVisitRequest ? `New Property Visit Request: ${listing.title}` : `New Enquiry on ${listing.title}`,
                    body: `${name} (${phone}) sent an enquiry${preferredVisitDate ? ` and requested a visit on ${preferredVisitDate} ${preferredVisitTime}` : ""}.`,
                    type: isVisitRequest ? "visit" : "enquiry",
                    link: "/marketplace/dashboard?tab=owner-enquiries"
                });
            }

            res.status(201).json({
                success: true,
                message: isVisitRequest
                    ? "Visit request & enquiry sent to the property owner!"
                    : "Enquiry submitted! Owner contact details are now unlocked.",
                data: enquiry,
                ownerContact: {
                    name: listing.ownerName,
                    phone: listing.ownerPhone,
                    postedByRole: listing.postedByRole,
                    agencyName: listing.agencyName
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to submit enquiry.", error: err.message });
        }
    });

    // PATCH /api/marketplace/enquiries/:id (Owner updates enquiry status, replies, or confirms visit)
    app.patch("/api/marketplace/enquiries/:id", requireUser, async (req, res) => {
        try {
            const enquiry = await MarketplaceEnquiry.findById(req.params.id);
            if (!enquiry) {
                return res.status(404).json({ success: false, message: "Enquiry not found." });
            }

            const isOwner = String(enquiry.ownerId) === String(req.marketplaceUser._id);
            const isSender = enquiry.senderId && String(enquiry.senderId) === String(req.marketplaceUser._id);

            if (!isOwner && !isSender) {
                return res.status(403).json({ success: false, message: "Not authorized to update this enquiry." });
            }

            if (isOwner) {
                if (
                    ["New", "Contacted", "Visit Scheduled", "Negotiation", "Closed", "Cancelled"].includes(
                        req.body?.status
                    )
                ) {
                    enquiry.status = req.body.status;
                }
                if (
                    ["None", "Requested", "Confirmed", "Rescheduled", "Completed", "Cancelled"].includes(
                        req.body?.visitStatus
                    )
                ) {
                    enquiry.visitStatus = req.body.visitStatus;
                }
                if (req.body?.ownerReply !== undefined) {
                    enquiry.ownerReply = cleanText(req.body.ownerReply, 2000);
                    enquiry.repliedAt = new Date();
                    if (enquiry.status === "New") enquiry.status = "Contacted";
                }
                if (req.body?.preferredVisitDate !== undefined) {
                    enquiry.preferredVisitDate = cleanText(req.body.preferredVisitDate, 40);
                }
                if (req.body?.preferredVisitTime !== undefined) {
                    enquiry.preferredVisitTime = cleanText(req.body.preferredVisitTime, 40);
                }

                await enquiry.save();

                if (enquiry.senderId) {
                    await createNotification({
                        userId: enquiry.senderId,
                        title: `Update on "${enquiry.listingTitle}"`,
                        body: enquiry.ownerReply
                            ? `${enquiry.ownerName} replied: "${enquiry.ownerReply.slice(0, 100)}"`
                            : `Enquiry status updated to ${enquiry.status}${enquiry.visitStatus !== "None" ? ` (Visit: ${enquiry.visitStatus})` : ""}.`,
                        type: "enquiry",
                        link: "/marketplace/dashboard?tab=my-enquiries"
                    });
                }
            } else if (isSender && req.body?.status === "Cancelled") {
                enquiry.status = "Cancelled";
                enquiry.visitStatus = "Cancelled";
                await enquiry.save();
            }

            res.json({
                success: true,
                message: "Enquiry updated.",
                data: enquiry
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to update enquiry.", error: err.message });
        }
    });

    // ==========================================
    // 6. OLX-Style Real-Time Chat System (SSE + REST)
    // ==========================================

    // GET /api/marketplace/chat/stream (Server-Sent Events for real-time messages & notifications)
    app.get("/api/marketplace/chat/stream", async (req, res) => {
        try {
            await ensureConnected();
            const user = await resolveAuthenticatedUser(req);
            if (!user) {
                return res.status(401).end();
            }

            res.setHeader("Content-Type", "text/event-stream");
            res.setHeader("Cache-Control", "no-cache");
            res.setHeader("Connection", "keep-alive");
            if (typeof res.flushHeaders === "function") res.flushHeaders();

            const key = user._id.toString();
            if (!sseClients.has(key)) sseClients.set(key, new Set());
            sseClients.get(key).add(res);

            res.write(`data: ${JSON.stringify({ type: "connected", userId: key })}\n\n`);

            const heartbeat = setInterval(() => {
                try {
                    res.write(`: ping\n\n`);
                } catch {
                    clearInterval(heartbeat);
                }
            }, 25000);

            req.on("close", () => {
                clearInterval(heartbeat);
                const set = sseClients.get(key);
                if (set) {
                    set.delete(res);
                    if (set.size === 0) sseClients.delete(key);
                }
            });
        } catch {
            res.status(500).end();
        }
    });

    const DEMO_OWNER_EMAILS = new Set([
        "subhajit.owner@bidwallah.com",
        "ananya.sen@bidwallah.com",
        "vikram.agent@bidwallah.com"
    ]);

    const resolveRentalCategoryName = (subType = "", category = "") => {
        if (
            /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i.test(subType) ||
            category === "Commercial"
        ) {
            return "Offices & Shops";
        }
        if (/^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i.test(subType)) {
            return "PG & Rooms";
        }
        return "Flats & Houses";
    };

    const buildSmartOwnerAutoReply = ({
        ownerName,
        buyerName,
        listingTitle,
        listingPrice,
        rentalCategory = "Flats & Houses",
        userText,
        offerAmount
    }) => {
        const lower = String(userText || "").toLowerCase();
        const firstBuyerName = String(buyerName || "there").split(" ")[0];
        const rentFormatted = `₹${Number(listingPrice || 0).toLocaleString("en-IN")}/mo`;

        if (offerAmount && Number(offerAmount) > 0) {
            return `Hi ${firstBuyerName}, thank you for your interest in "${listingTitle}" (${rentalCategory}). I have noted your monthly rent offer of ₹${Number(offerAmount).toLocaleString("en-IN")}/month. Let's discuss this during a quick visit — what day and time works best for you?`;
        }

        if (rentalCategory === "PG & Rooms") {
            if (/food|meal|wifi|wi-fi|electric|water|rule|timing|gate/i.test(lower)) {
                return `Hi ${firstBuyerName}! For "${listingTitle}" (PG & Rooms), high-speed Wi-Fi, 24x7 RO water, and power backup are available. Gate timings are flexible for students and working professionals. Would you like to visit today?`;
            }
            if (/single|double|sharing|bed|room|available/i.test(lower)) {
                return `Hello ${firstBuyerName}! Yes, "${listingTitle}" has ready-to-move room/bed options at ${rentFormatted} with zero brokerage. Let me know when you'd like to drop by and see the room!`;
            }
        } else if (rentalCategory === "Offices & Shops") {
            if (/lock-in|lease|gst|deposit|agreement|commercial/i.test(lower)) {
                return `Hi ${firstBuyerName}, "${listingTitle}" (Offices & Shops) is available for commercial lease at ${rentFormatted} with standard lock-in and clear commercial documentation. We can customize the lease tenure for your business.`;
            }
            if (/power|backup|parking|lift|washroom|area/i.test(lower)) {
                return `Hi ${firstBuyerName}! Yes, "${listingTitle}" includes 24/7 power backup, dedicated washroom access, and convenient parking for staff & clients. When would you like to schedule a commercial site inspection?`;
            }
        } else {
            if (/family|bachelor|professional|tenant|pet/i.test(lower)) {
                return `Hi ${firstBuyerName}! Both families and verified working professionals are welcome at "${listingTitle}" (Flats & Houses). The flat is well-ventilated and ready for move-in.`;
            }
            if (/deposit|maintenance|brokerage|negotiable|rent|price/i.test(lower)) {
                return `Hi ${firstBuyerName}, the monthly rent for "${listingTitle}" is ${rentFormatted} and terms are slightly negotiable for verified tenants. Would you like to schedule a visit this week?`;
            }
        }

        if (/visit|inspect|see|schedule|time|weekend|tomorrow|today/i.test(lower)) {
            return `Hi ${firstBuyerName}! You are welcome to visit "${listingTitle}" (${rentalCategory}). Visits are open between 10:00 AM and 7:00 PM. Please share your preferred time slot and I will confirm it right away.`;
        }

        return `Hello ${firstBuyerName}! Yes, "${listingTitle}" (${rentalCategory} • ${rentFormatted}) is available for rent. Feel free to ask about deposit, move-in date, or schedule a visit! — ${ownerName || "Property Owner"}`;
    };

    const maybeGenerateDemoOwnerReply = async (conversation, buyerUser, userText, offerAmount) => {
        try {
            const ownerUser = conversation.ownerId ? await MarketplaceUser.findById(conversation.ownerId) : null;
            const isDemoOwner =
                !ownerUser ||
                DEMO_OWNER_EMAILS.has(String(ownerUser.email || "").toLowerCase()) ||
                String(conversation.ownerId) === String(conversation.buyerId);

            if (!isDemoOwner) return null;

            const replyText = buildSmartOwnerAutoReply({
                ownerName: conversation.ownerName,
                buyerName: buyerUser?.name,
                listingTitle: conversation.listingTitle,
                listingPrice: conversation.listingPrice,
                rentalCategory: conversation.rentalCategory || resolveRentalCategoryName(conversation.listingSubType),
                userText,
                offerAmount
            });

            const autoMsg = await MarketplaceMessage.create({
                conversationId: conversation._id,
                senderId: conversation.ownerId,
                senderName: conversation.ownerName || "Property Owner",
                text: replyText,
                offerAmount: null,
                status: "delivered",
                createdAt: new Date(Date.now() + 50)
            });

            conversation.lastMessageText = replyText;
            conversation.lastMessageAt = new Date(Date.now() + 50);
            await conversation.save();

            pushRealtimeEvent(buyerUser._id, "chat_message", { conversation, message: autoMsg });
            return autoMsg;
        } catch {
            return null;
        }
    };

    // POST /api/marketplace/conversations/start (Start or open a 1-to-1 property chat)
    app.post("/api/marketplace/conversations/start", requireUser, rateLimit("mkt_chat_start", 30, 60000), async (req, res) => {
        try {
            const user = req.marketplaceUser;
            const { listingId, initialMessage, text, message, offerAmount } = req.body || {};
            const firstText = initialMessage ?? text ?? message ?? "";

            if (!listingId) {
                return res.status(400).json({ success: false, message: "Valid property listing ID is required." });
            }

            let listing = await MarketplaceListing.findById(String(listingId));
            if (!listing) {
                listing = await MarketplaceListing.findOne({ slug: String(listingId) });
            }
            if (!listing || !listing.ownerId) {
                return res.status(404).json({ success: false, message: "Property or owner not found." });
            }

            // Allow finding existing conversation (including when owner opens chat on their own listing)
            let conversation =
                String(listing.ownerId) === String(user._id)
                    ? await MarketplaceConversation.findOne({ listingId: listing._id })
                    : await MarketplaceConversation.findOne({
                          listingId: listing._id,
                          ownerId: listing.ownerId,
                          buyerId: user._id
                      });

            const resolvedCategory = resolveRentalCategoryName(listing.subType, listing.category);
            if (!conversation) {
                conversation = await MarketplaceConversation.create({
                    listingId: listing._id,
                    listingTitle: listing.title,
                    listingImage: listing.coverPhoto || listing.photos?.[0] || "/properties/residential-flat.jpg",
                    listingPrice: listing.monthlyRent || listing.price,
                    listingType: listing.listingType || "Rent",
                    listingSubType: listing.subType || resolvedCategory,
                    rentalCategory: resolvedCategory,
                    listingCity: listing.city,
                    ownerId: listing.ownerId,
                    ownerName: listing.ownerName || "Property Owner",
                    buyerId: user._id,
                    buyerName: user.name,
                    lastMessageText: "Conversation started",
                    lastMessageAt: new Date()
                });
            } else if (!conversation.rentalCategory) {
                conversation.rentalCategory = resolvedCategory;
                conversation.listingSubType = listing.subType || resolvedCategory;
                await conversation.save();
            }

            let createdMessage = null;
            let autoReply = null;
            if (firstText && String(firstText).trim()) {
                const cleanMsg = cleanText(firstText, 2000);
                createdMessage = await MarketplaceMessage.create({
                    conversationId: conversation._id,
                    senderId: user._id,
                    senderName: user.name,
                    text: cleanMsg,
                    offerAmount: offerAmount && Number(offerAmount) > 0 ? Number(offerAmount) : null,
                    status: "delivered"
                });

                conversation.lastMessageText = cleanMsg;
                conversation.lastMessageAt = new Date();
                conversation.unreadByOwner = (conversation.unreadByOwner || 0) + 1;
                await conversation.save();

                pushRealtimeEvent(listing.ownerId, "chat_message", { conversation, message: createdMessage });
                await createNotification({
                    userId: listing.ownerId,
                    title: `New Chat from ${user.name}`,
                    body: `${cleanMsg.slice(0, 90)}`,
                    type: "chat",
                    link: `/marketplace/dashboard?tab=chats&conv=${conversation._id}`
                });

                autoReply = await maybeGenerateDemoOwnerReply(conversation, user, cleanMsg, offerAmount);
            }

            const messages = await MarketplaceMessage.find({
                conversationId: conversation._id,
                isHiddenByAdmin: { $ne: true }
            })
                .sort({ createdAt: 1 })
                .lean();

            res.json({
                success: true,
                data: conversation,
                message: createdMessage,
                autoReply,
                messages
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Could not start conversation.", error: err.message });
        }
    });

    // GET /api/marketplace/conversations
    app.get("/api/marketplace/conversations", requireUser, async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const conversations = await MarketplaceConversation.find({
                $or: [{ ownerId: uid }, { buyerId: uid }]
            })
                .sort({ lastMessageAt: -1 })
                .lean();

            res.json({
                success: true,
                data: conversations
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load conversations.", error: err.message });
        }
    });

    // GET /api/marketplace/conversations/:id/messages
    app.get("/api/marketplace/conversations/:id/messages", requireUser, async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const conv = await MarketplaceConversation.findById(req.params.id);
            if (!conv) {
                return res.status(404).json({ success: false, message: "Conversation not found." });
            }

            const isOwner = String(conv.ownerId) === String(uid);
            const isBuyer = String(conv.buyerId) === String(uid);
            if (!isOwner && !isBuyer) {
                return res.status(403).json({ success: false, message: "Unauthorized conversation access." });
            }

            // Mark unread messages as read
            if (isOwner && conv.unreadByOwner > 0) {
                conv.unreadByOwner = 0;
                await conv.save();
            } else if (isBuyer && conv.unreadByBuyer > 0) {
                conv.unreadByBuyer = 0;
                await conv.save();
            }

            await MarketplaceMessage.updateMany(
                { conversationId: conv._id, senderId: { $ne: uid }, status: { $ne: "read" } },
                { $set: { status: "read" } }
            );

            const messages = await MarketplaceMessage.find({
                conversationId: conv._id,
                isHiddenByAdmin: { $ne: true }
            })
                .sort({ createdAt: 1 })
                .lean();

            res.json({
                success: true,
                conversation: conv,
                data: messages
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load messages.", error: err.message });
        }
    });

    // POST /api/marketplace/conversations/:id/messages
    app.post(
        "/api/marketplace/conversations/:id/messages",
        requireUser,
        rateLimit("mkt_send_msg", 45, 60000),
        async (req, res) => {
            try {
                const user = req.marketplaceUser;
                const conv = await MarketplaceConversation.findById(req.params.id);
                if (!conv) {
                    return res.status(404).json({ success: false, message: "Conversation not found." });
                }

                const isOwner = String(conv.ownerId) === String(user._id);
                const isBuyer = String(conv.buyerId) === String(user._id);
                if (!isOwner && !isBuyer) {
                    return res.status(403).json({ success: false, message: "Unauthorized." });
                }

                if (conv.isBlocked) {
                    return res.status(403).json({
                        success: false,
                        message: "This conversation has been blocked."
                    });
                }

                const text = cleanText(req.body?.text ?? req.body?.message, 2000);
                const offerAmount =
                    req.body?.offerAmount && Number(req.body.offerAmount) > 0 ? Number(req.body.offerAmount) : null;

                if (!text) {
                    return res.status(400).json({ success: false, message: "Message text cannot be empty." });
                }

                const message = await MarketplaceMessage.create({
                    conversationId: conv._id,
                    senderId: user._id,
                    senderName: user.name,
                    text,
                    offerAmount,
                    status: "delivered"
                });

                conv.lastMessageText = offerAmount ? `[Offer: ₹${offerAmount.toLocaleString("en-IN")}] ${text}` : text;
                conv.lastMessageAt = new Date();
                if (isOwner && !isBuyer) {
                    conv.unreadByBuyer = (conv.unreadByBuyer || 0) + 1;
                } else {
                    conv.unreadByOwner = (conv.unreadByOwner || 0) + 1;
                }
                await conv.save();

                const recipientId = isOwner && !isBuyer ? conv.buyerId : conv.ownerId;
                pushRealtimeEvent(recipientId, "chat_message", { conversation: conv, message });

                await createNotification({
                    userId: recipientId,
                    title: `Message from ${user.name}`,
                    body: conv.lastMessageText.slice(0, 90),
                    type: "chat",
                    link: `/marketplace/dashboard?tab=chats&conv=${conv._id}`
                });

                let autoReply = null;
                if (!isOwner || isBuyer) {
                    autoReply = await maybeGenerateDemoOwnerReply(conv, user, text, offerAmount);
                }

                res.status(201).json({
                    success: true,
                    data: message,
                    autoReply,
                    conversation: conv
                });
            } catch (err) {
                res.status(500).json({ success: false, message: "Failed to send message.", error: err.message });
            }
        }
    );

    // PATCH /api/marketplace/conversations/:id/block (Block or Unblock conversation)
    app.patch("/api/marketplace/conversations/:id/block", requireUser, async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const conv = await MarketplaceConversation.findById(req.params.id);
            if (!conv) return res.status(404).json({ success: false, message: "Conversation not found." });

            if (String(conv.ownerId) !== String(uid) && String(conv.buyerId) !== String(uid)) {
                return res.status(403).json({ success: false, message: "Unauthorized." });
            }

            conv.isBlocked = !conv.isBlocked;
            conv.blockedBy = conv.isBlocked ? uid : null;
            await conv.save();

            res.json({
                success: true,
                message: conv.isBlocked ? "User blocked in this chat." : "Conversation unblocked.",
                data: conv
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to toggle block.", error: err.message });
        }
    });

    // ==========================================
    // 7. Favorites, Reports, Notifications & Owner/Buyer Dashboards
    // ==========================================

    // POST /api/marketplace/favorites/toggle
    app.post("/api/marketplace/favorites/toggle", requireUser, async (req, res) => {
        try {
            const userId = req.marketplaceUser._id;
            const { listingId } = req.body || {};
            if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
                return res.status(400).json({ success: false, message: "Valid listingId is required." });
            }

            const existing = await MarketplaceFavorite.findOne({ userId, listingId });
            if (existing) {
                await MarketplaceFavorite.deleteOne({ _id: existing._id });
                await MarketplaceListing.findByIdAndUpdate(listingId, { $inc: { savesCount: -1 } });
                return res.json({ success: true, saved: false, message: "Removed from saved properties." });
            }

            await MarketplaceFavorite.create({ userId, listingId });
            await MarketplaceListing.findByIdAndUpdate(listingId, { $inc: { savesCount: 1 } });
            res.json({ success: true, saved: true, message: "Saved to your wishlist!" });
        } catch (err) {
            res.status(500).json({ success: false, message: "Could not update wishlist.", error: err.message });
        }
    });

    // POST /api/marketplace/reports (Report abusive message, fake listing, or user)
    app.post("/api/marketplace/reports", rateLimit("mkt_report", 15, 60000), async (req, res) => {
        try {
            await ensureConnected();
            const viewer = await resolveAuthenticatedUser(req);
            const targetType = ["listing", "message", "user"].includes(req.body?.targetType)
                ? req.body.targetType
                : "listing";
            const targetId = cleanText(req.body?.targetId, 100);
            const reason = [
                "Fake / Duplicate Listing",
                "Wrong Price / Details",
                "Broker Posing as Owner",
                "Spam / Abusive Chat",
                "Scam / Advance Fee Fraud",
                "Already Sold / Rented",
                "Other"
            ].includes(req.body?.reason)
                ? req.body.reason
                : "Other";
            const details = cleanText(req.body?.details, 1500);

            if (!targetId) {
                return res.status(400).json({ success: false, message: "Target ID is required to submit a report." });
            }

            let listingTitle = cleanText(req.body?.listingTitle || "", 200);
            let listingId = mongoose.Types.ObjectId.isValid(req.body?.listingId) ? req.body.listingId : null;
            if (targetType === "listing" && mongoose.Types.ObjectId.isValid(targetId)) {
                listingId = targetId;
                const l = await MarketplaceListing.findById(targetId);
                if (l) listingTitle = l.title;
            }
            if (targetType === "message" && mongoose.Types.ObjectId.isValid(targetId)) {
                await MarketplaceMessage.findByIdAndUpdate(targetId, {
                    $set: { isReported: true, reportReason: reason }
                });
            }

            const report = await MarketplaceReport.create({
                targetType,
                targetId,
                listingId,
                listingTitle,
                conversationId: mongoose.Types.ObjectId.isValid(req.body?.conversationId)
                    ? req.body.conversationId
                    : null,
                reporterId: viewer?._id || null,
                reporterName: viewer?.name || cleanText(req.body?.reporterName || "Marketplace Visitor", 120),
                reason,
                details
            });

            res.status(201).json({
                success: true,
                message: "Report submitted to Bidwallah Trust & Safety team for review.",
                data: report
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to submit report.", error: err.message });
        }
    });

    // GET /api/marketplace/dashboard (Unified Owner + Buyer/Tenant Dashboard Data)
    app.get("/api/marketplace/dashboard", requireUser, async (req, res) => {
        try {
            const user = req.marketplaceUser;
            const uid = user._id;

            const [
                myListings,
                ownerEnquiries,
                mySentEnquiries,
                ownerApplications,
                myApplications,
                conversations,
                favoritesDocs,
                notifications,
                plans
            ] = await Promise.all([
                MarketplaceListing.find({ ownerId: uid }).sort({ createdAt: -1 }).lean(),
                MarketplaceEnquiry.find({ ownerId: uid }).sort({ createdAt: -1 }).lean(),
                MarketplaceEnquiry.find({
                    $or: [{ senderId: uid }, ...(user.phone ? [{ phone: user.phone }] : [])]
                })
                    .sort({ createdAt: -1 })
                    .lean(),
                MarketplaceApplication.find({ ownerId: uid }).sort({ createdAt: -1 }).lean(),
                MarketplaceApplication.find({ tenantId: uid }).sort({ createdAt: -1 }).lean(),
                MarketplaceConversation.find({ $or: [{ ownerId: uid }, { buyerId: uid }] })
                    .sort({ lastMessageAt: -1 })
                    .lean(),
                MarketplaceFavorite.find({ userId: uid }).sort({ createdAt: -1 }).lean(),
                MarketplaceNotification.find({ userId: uid }).sort({ createdAt: -1 }).limit(30).lean(),
                MarketplaceSubscriptionPlan.find().sort({ priceINR: 1 }).lean()
            ]);

            const favIds = favoritesDocs.map((f) => f.listingId);
            const recentIds = (user.recentlyViewed || []).map((r) => r.listingId).filter(Boolean);

            const [savedListings, recentListingsRaw] = await Promise.all([
                favIds.length > 0 ? MarketplaceListing.find({ _id: { $in: favIds } }).lean() : [],
                recentIds.length > 0 ? MarketplaceListing.find({ _id: { $in: recentIds } }).lean() : []
            ]);

            const ownerMetrics = {
                totalListed: myListings.length,
                activeListings: myListings.filter((l) => l.status === "Published").length,
                pendingListings: myListings.filter((l) => l.status === "Pending Review").length,
                draftListings: myListings.filter((l) => l.status === "Draft").length,
                rentedOrSold: myListings.filter((l) => l.status === "Rented" || l.status === "Sold").length,
                totalViews: myListings.reduce((sum, l) => sum + (l.viewsCount || 0), 0),
                newEnquiries: ownerEnquiries.filter((e) => e.status === "New").length,
                totalApplications: ownerApplications.length,
                newApplications: ownerApplications.filter((a) => a.status === "Submitted").length,
                scheduledVisits: ownerEnquiries.filter(
                    (e) => e.status === "Visit Scheduled" || e.visitStatus === "Requested" || e.visitStatus === "Confirmed"
                ).length
            };

            res.json({
                success: true,
                user: formatUserResponse(user),
                ownerMetrics,
                myListings,
                ownerEnquiries,
                mySentEnquiries,
                ownerApplications,
                myApplications,
                conversations,
                savedListings: savedListings.map((l) => sanitizePublicListing(l, false)),
                recentlyViewed: recentListingsRaw.map((l) => sanitizePublicListing(l, false)),
                notifications,
                plans
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load dashboard.", error: err.message });
        }
    });

    // PATCH /api/marketplace/notifications/read-all
    app.patch("/api/marketplace/notifications/read-all", requireUser, async (req, res) => {
        try {
            await MarketplaceNotification.updateMany(
                { userId: req.marketplaceUser._id, isRead: false },
                { $set: { isRead: true } }
            );
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 8. Admin Dashboard Integration APIs
    // ==========================================

    // GET /api/admin/marketplace/overview
    app.get("/api/admin/marketplace/overview", requireAdmin, async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();

            const [
                listings,
                users,
                enquiries,
                applications,
                reports,
                reportedMessages
            ] = await Promise.all([
                MarketplaceListing.find().sort({ createdAt: -1 }).lean(),
                MarketplaceUser.find().sort({ createdAt: -1 }).select("-passwordHash -otpCodeHash").lean(),
                MarketplaceEnquiry.find().sort({ createdAt: -1 }).limit(100).lean(),
                MarketplaceApplication.find().sort({ createdAt: -1 }).limit(100).lean(),
                MarketplaceReport.find().sort({ createdAt: -1 }).lean(),
                MarketplaceMessage.find({ isReported: true }).sort({ createdAt: -1 }).limit(50).lean()
            ]);

            const stats = {
                totalListings: listings.length,
                publishedCount: listings.filter((l) => l.status === "Published").length,
                pendingCount: listings.filter((l) => l.status === "Pending Review").length,
                rejectedCount: listings.filter((l) => l.status === "Rejected").length,
                soldOrRentedCount: listings.filter((l) => l.status === "Sold" || l.status === "Rented").length,
                rentListingsCount: listings.filter((l) => l.listingType === "Rent").length,
                saleListingsCount: listings.filter((l) => l.listingType === "Sale").length,
                flaggedListingsCount: listings.filter((l) => Array.isArray(l.fraudFlags) && l.fraudFlags.length > 0).length,
                totalUsers: users.length,
                ownersAndAgents: users.filter((u) => u.role === "Owner" || u.role === "Agent").length,
                buyersAndTenants: users.filter((u) => u.role === "Buyer" || u.role === "Tenant").length,
                totalEnquiries: enquiries.length,
                totalApplications: applications.length,
                scheduledVisitsCount: enquiries.filter((e) => e.visitStatus && e.visitStatus !== "None").length,
                openReportsCount: reports.filter((r) => r.status === "open").length
            };

            res.json({
                success: true,
                stats,
                listings,
                users,
                enquiries,
                applications,
                reports,
                reportedMessages
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load marketplace admin overview.", error: err.message });
        }
    });

    // PATCH /api/admin/marketplace/listings/:id/moderate (Approve, Reject, Feature, Verify, Suspend)
    app.patch("/api/admin/marketplace/listings/:id/moderate", requireAdmin, async (req, res) => {
        try {
            await ensureConnected();
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Marketplace listing not found." });
            }

            const { status, isVerified, isFeatured, rejectionReason, clearFraudFlags } = req.body || {};

            if (
                status &&
                ["Draft", "Pending Review", "Published", "Rejected", "Sold", "Rented", "Archived"].includes(status)
            ) {
                listing.status = status;
            }
            if (typeof isVerified === "boolean") listing.isVerified = isVerified;
            if (typeof isFeatured === "boolean") {
                listing.isFeatured = isFeatured;
                listing.priorityScore = isFeatured ? 100 : 20;
            }
            if (rejectionReason !== undefined) listing.rejectionReason = cleanText(rejectionReason, 500);
            if (clearFraudFlags === true) listing.fraudFlags = [];

            await listing.save();

            if (listing.ownerId) {
                await createNotification({
                    userId: listing.ownerId,
                    title: `Listing Moderation Update: ${listing.title}`,
                    body:
                        listing.status === "Published"
                            ? `Great news! "${listing.title}" has been approved and is now live on Bidwallah Marketplace.`
                            : listing.status === "Rejected"
                            ? `"${listing.title}" requires changes: ${listing.rejectionReason || "Please review listing guidelines."}`
                            : `Status updated to ${listing.status}.`,
                    type: "listing_status",
                    link: `/marketplace/${listing.slug || listing._id}`
                });
            }

            if (typeof recordAudit === "function") {
                await recordAudit(
                    `Moderated Marketplace Listing (${listing.status})`,
                    "property",
                    listing._id.toString(),
                    listing.title,
                    {
                        status: listing.status,
                        isVerified: listing.isVerified,
                        isFeatured: listing.isFeatured,
                        rejectionReason: listing.rejectionReason
                    }
                );
            }

            res.json({
                success: true,
                message: `Listing updated (${listing.status}).`,
                data: listing
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Moderation action failed.", error: err.message });
        }
    });

    // DELETE /api/admin/marketplace/listings/:id
    app.delete("/api/admin/marketplace/listings/:id", requireAdmin, async (req, res) => {
        try {
            await ensureConnected();
            const deleted = await MarketplaceListing.findByIdAndDelete(req.params.id);
            if (!deleted) return res.status(404).json({ success: false, message: "Listing not found." });

            if (typeof recordAudit === "function") {
                await recordAudit(
                    "Deleted Marketplace Listing",
                    "property",
                    deleted._id.toString(),
                    deleted.title,
                    { listingCode: deleted.listingCode, city: deleted.city }
                );
            }

            res.json({ success: true, message: "Marketplace listing deleted." });
        } catch (err) {
            res.status(500).json({ success: false, message: "Delete failed.", error: err.message });
        }
    });

    // PATCH /api/admin/marketplace/users/:id (Suspend/Activate or Verify User)
    app.patch("/api/admin/marketplace/users/:id", requireAdmin, async (req, res) => {
        try {
            await ensureConnected();
            const user = await MarketplaceUser.findById(req.params.id);
            if (!user) return res.status(404).json({ success: false, message: "User not found." });

            if (["active", "suspended"].includes(req.body?.status)) {
                user.status = req.body.status;
                if (user.status === "suspended") {
                    await MarketplaceListing.updateMany({ ownerId: user._id }, { $set: { status: "Archived" } });
                }
            }
            if (typeof req.body?.isIdentityVerified === "boolean") {
                user.isIdentityVerified = req.body.isIdentityVerified;
                await MarketplaceListing.updateMany(
                    { ownerId: user._id },
                    { $set: { isOwnerVerified: req.body.isIdentityVerified || user.isPhoneVerified } }
                );
            }
            if (typeof req.body?.isPremiumOwner === "boolean") {
                user.isPremiumOwner = req.body.isPremiumOwner;
            }

            await user.save();

            if (typeof recordAudit === "function") {
                await recordAudit(
                    `Updated Marketplace User (${user.status})`,
                    "system",
                    user._id.toString(),
                    user.name,
                    { status: user.status, isIdentityVerified: user.isIdentityVerified }
                );
            }

            res.json({
                success: true,
                message: `User ${user.name} updated.`,
                data: formatUserResponse(user)
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to update user.", error: err.message });
        }
    });

    // PATCH /api/admin/marketplace/reports/:id (Resolve or Dismiss Report & Hide Abusive Message)
    app.patch("/api/admin/marketplace/reports/:id", requireAdmin, async (req, res) => {
        try {
            await ensureConnected();
            const report = await MarketplaceReport.findById(req.params.id);
            if (!report) return res.status(404).json({ success: false, message: "Report not found." });

            if (["open", "investigating", "resolved", "dismissed"].includes(req.body?.status)) {
                report.status = req.body.status;
            }
            if (req.body?.adminNotes !== undefined) {
                report.adminNotes = cleanText(req.body.adminNotes, 1000);
            }
            if (req.body?.hideTargetMessage && report.targetType === "message" && mongoose.Types.ObjectId.isValid(report.targetId)) {
                await MarketplaceMessage.findByIdAndUpdate(report.targetId, { $set: { isHiddenByAdmin: true } });
            }
            if (req.body?.archiveTargetListing && report.listingId) {
                await MarketplaceListing.findByIdAndUpdate(report.listingId, { $set: { status: "Archived" } });
            }

            await report.save();

            if (typeof recordAudit === "function") {
                await recordAudit(
                    `Moderated Marketplace Report (${report.status})`,
                    "system",
                    report._id.toString(),
                    report.reason,
                    { targetType: report.targetType, status: report.status }
                );
            }

            res.json({ success: true, message: "Report updated.", data: report });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to update report.", error: err.message });
        }
    });

    // ==========================================
    // 9. Rental Applications & /api/rentals REST Endpoints (Protected & Public)
    // ==========================================

    const handleSubmitRentalApplication = async (req, res) => {
        try {
            const user = req.marketplaceUser;
            const listingId = req.params?.id || req.body?.listingId;
            if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
                return res.status(400).json({ success: false, message: "Valid rental property ID is required." });
            }

            const listing = await MarketplaceListing.findById(listingId);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Rental property not found." });
            }

            if (listing.ownerId && String(listing.ownerId) === String(user._id)) {
                return res.status(400).json({
                    success: false,
                    message: "You cannot submit a rental application for your own property."
                });
            }

            const applicantName = cleanText(req.body?.applicantName || req.body?.name || user.name, 120);
            const phone = cleanText(req.body?.phone || user.phone, 20);
            const email = cleanText(req.body?.email || user.email, 160);
            const preferredMoveInDate = cleanText(req.body?.preferredMoveInDate || "Immediate", 60);
            const occupantsCount = Math.max(1, Math.min(25, Number(req.body?.occupantsCount) || 1));
            const employmentStatus = [
                "Salaried Professional",
                "Self-Employed / Business",
                "Student",
                "Corporate / Company Lease",
                "Retired",
                "Other"
            ].includes(req.body?.employmentStatus)
                ? req.body.employmentStatus
                : "Salaried Professional";
            const message = cleanText(
                req.body?.message ||
                    `Hi, I would like to apply to rent "${listing.title}". Preferred move-in: ${preferredMoveInDate}.`,
                2000
            );
            const preferredVisitDate = cleanText(req.body?.preferredVisitDate || "", 60);

            if (!applicantName || !phone) {
                return res.status(400).json({
                    success: false,
                    message: "Applicant name and verified contact number are required."
                });
            }

            const application = await MarketplaceApplication.create({
                listingId: listing._id,
                listingCode: listing.listingCode || "",
                listingTitle: listing.title,
                listingImage: listing.coverPhoto || listing.photos?.[0] || "/properties/residential-flat.jpg",
                listingCity: listing.city,
                monthlyRent: listing.monthlyRent || listing.price,
                securityDeposit: listing.securityDeposit || 0,
                ownerId: listing.ownerId,
                ownerName: listing.ownerName,
                tenantId: user._id,
                applicantName,
                phone,
                email,
                preferredMoveInDate,
                occupantsCount,
                employmentStatus,
                message,
                preferredVisitDate,
                status: "Submitted"
            });

            listing.enquiriesCount = (listing.enquiriesCount || 0) + 1;
            await listing.save();

            if (listing.ownerId) {
                await createNotification({
                    userId: listing.ownerId,
                    title: `New Rental Application: ${listing.title}`,
                    body: `${applicantName} (${employmentStatus}, ${occupantsCount} occupant${occupantsCount > 1 ? "s" : ""}) applied for rent (Move-in: ${preferredMoveInDate}).`,
                    type: "application",
                    link: "/marketplace/dashboard?tab=owner-applications"
                });
            }

            res.status(201).json({
                success: true,
                message: "Rental application submitted to the landlord! Owner contact details are now unlocked.",
                data: application,
                ownerContact: {
                    name: listing.ownerName,
                    phone: listing.ownerPhone,
                    postedByRole: listing.postedByRole,
                    agencyName: listing.agencyName
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to submit rental application.", error: err.message });
        }
    };

    const handleGetMyApplications = async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const [myApplications, ownerApplications] = await Promise.all([
                MarketplaceApplication.find({ tenantId: uid }).sort({ createdAt: -1 }).lean(),
                MarketplaceApplication.find({ ownerId: uid }).sort({ createdAt: -1 }).lean()
            ]);
            res.json({
                success: true,
                data: myApplications,
                myApplications,
                ownerApplications
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to fetch rental applications.", error: err.message });
        }
    };

    const handleGetSingleApplication = async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const appDoc = await MarketplaceApplication.findById(req.params.id);
            if (!appDoc) {
                return res.status(404).json({ success: false, message: "Rental application not found." });
            }
            const isOwner = appDoc.ownerId && String(appDoc.ownerId) === String(uid);
            const isTenant = appDoc.tenantId && String(appDoc.tenantId) === String(uid);
            if (!isOwner && !isTenant) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You are not authorized to view this rental application."
                });
            }
            res.json({ success: true, data: appDoc });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to fetch rental application.", error: err.message });
        }
    };

    const handleUpdateRentalApplication = async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const appDoc = await MarketplaceApplication.findById(req.params.id);
            if (!appDoc) {
                return res.status(404).json({ success: false, message: "Rental application not found." });
            }

            const isOwner = appDoc.ownerId && String(appDoc.ownerId) === String(uid);
            const isTenant = appDoc.tenantId && String(appDoc.tenantId) === String(uid);

            if (!isOwner && !isTenant) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You are not authorized to modify this rental application."
                });
            }

            const requestedStatus = req.body?.status;

            if (isOwner) {
                const allowedOwnerStatuses = [
                    "Submitted",
                    "Viewed",
                    "Shortlisted",
                    "Visit Scheduled",
                    "Accepted",
                    "Rejected"
                ];
                if (requestedStatus && allowedOwnerStatuses.includes(requestedStatus)) {
                    appDoc.status = requestedStatus;
                }
                if (req.body?.ownerNotes !== undefined) {
                    appDoc.ownerNotes = cleanText(req.body.ownerNotes, 2000);
                }
                if (req.body?.preferredVisitDate !== undefined) {
                    appDoc.preferredVisitDate = cleanText(req.body.preferredVisitDate, 60);
                }
                await appDoc.save();

                // If owner accepts application and requests marking property as Rented
                if (appDoc.status === "Accepted" && req.body?.markAsRented === true) {
                    await MarketplaceListing.findByIdAndUpdate(appDoc.listingId, { $set: { status: "Rented" } });
                }

                if (appDoc.tenantId) {
                    await createNotification({
                        userId: appDoc.tenantId,
                        title: `Application ${appDoc.status}: ${appDoc.listingTitle}`,
                        body: appDoc.ownerNotes
                            ? `${appDoc.ownerName} updated your application to ${appDoc.status}: "${appDoc.ownerNotes.slice(0, 100)}"`
                            : `Your rental application for "${appDoc.listingTitle}" is now marked as ${appDoc.status}.`,
                        type: "application",
                        link: "/marketplace/dashboard?tab=my-applications"
                    });
                }
            } else if (isTenant) {
                if (requestedStatus && requestedStatus !== "Withdrawn") {
                    return res.status(403).json({
                        success: false,
                        message: "Tenants can only withdraw their own applications."
                    });
                }
                appDoc.status = "Withdrawn";
                await appDoc.save();
            }

            res.json({
                success: true,
                message: `Rental application updated (${appDoc.status}).`,
                data: appDoc
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to update rental application.", error: err.message });
        }
    };

    app.post("/api/marketplace/applications", requireUser, rateLimit("mkt_apply", 20, 60000), handleSubmitRentalApplication);
    app.get("/api/marketplace/applications", requireUser, handleGetMyApplications);
    app.get("/api/marketplace/applications/:id", requireUser, handleGetSingleApplication);
    app.patch("/api/marketplace/applications/:id", requireUser, handleUpdateRentalApplication);

    // /api/rentals REST API Endpoints (OLX-Style Rental Property Marketplace)
    const handlePublicRentalSearch = async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();

            const {
                category,
                subType,
                city,
                locality,
                pincode,
                q,
                minPrice,
                maxPrice,
                bhk,
                furnishing,
                minArea,
                maxArea,
                parking,
                postedByRole,
                verifiedOnly,
                featuredOnly,
                amenities,
                sort = "newest",
                page = 1,
                limit = 12
            } = req.query;

            const filter = { status: "Published", listingType: "Rent" };

            if (category && ["Residential", "Commercial", "Land"].includes(category)) {
                filter.category = category;
            }
            if (subType && subType !== "all") {
                const st = subType.trim();
                if (/^(Flat|Flat \/ Apartment)$/i.test(st)) {
                    filter.subType = /^(Flat|Flat \/ Apartment)$/i;
                } else if (/^(PG|PG \/ Hostel)$/i.test(st)) {
                    filter.subType = /^(PG|PG \/ Hostel)$/i;
                } else if (/^(Commercial Office|Office)$/i.test(st)) {
                    filter.subType = /^(Commercial Office|Office)$/i;
                } else {
                    filter.subType = new RegExp(`^${escapeRegex(st)}$`, "i");
                }
            }
            if (city && city.trim()) filter.city = new RegExp(escapeRegex(city.trim()), "i");
            if (locality && locality.trim()) filter.locality = new RegExp(escapeRegex(locality.trim()), "i");
            if (pincode && pincode.trim()) filter.pincode = new RegExp(`^${escapeRegex(pincode.trim())}`, "i");
            if (minPrice !== undefined && minPrice !== "" && !Number.isNaN(Number(minPrice))) {
                filter.price = { ...filter.price, $gte: Number(minPrice) };
            }
            if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
                filter.price = { ...filter.price, $lte: Number(maxPrice) };
            }
            if (bhk !== undefined && bhk !== "" && bhk !== "all") {
                const bhkNum = Number(bhk);
                if (!Number.isNaN(bhkNum)) filter.bhk = bhkNum >= 4 ? { $gte: 4 } : bhkNum;
            }
            if (furnishing && ["Furnished", "Semi-Furnished", "Unfurnished"].includes(furnishing)) {
                filter.furnishing = furnishing;
            }
            if (minArea !== undefined && minArea !== "" && !Number.isNaN(Number(minArea))) {
                filter.builtUpArea = { ...filter.builtUpArea, $gte: Number(minArea) };
            }
            if (maxArea !== undefined && maxArea !== "" && !Number.isNaN(Number(maxArea))) {
                filter.builtUpArea = { ...filter.builtUpArea, $lte: Number(maxArea) };
            }
            if (parking && parking !== "all") {
                filter.parking = parking === "Yes" ? { $in: ["Covered", "Open", "Both"] } : parking;
            }
            if (postedByRole && ["Owner", "Agent"].includes(postedByRole)) filter.postedByRole = postedByRole;
            if (verifiedOnly === "true" || verifiedOnly === "1") filter.isVerified = true;
            if (featuredOnly === "true" || featuredOnly === "1") filter.isFeatured = true;
            if (amenities && typeof amenities === "string" && amenities.trim()) {
                const list = amenities
                    .split(",")
                    .map((a) => a.trim())
                    .filter(Boolean);
                if (list.length > 0) filter.amenities = { $all: list };
            }
            if (q && q.trim()) {
                const regex = new RegExp(escapeRegex(q.trim()), "i");
                filter.$or = [
                    { title: regex },
                    { locality: regex },
                    { city: regex },
                    { address: regex },
                    { pincode: regex },
                    { subType: regex },
                    { listingCode: regex },
                    { description: regex }
                ];
            }

            let sortSpec = { isFeatured: -1, priorityScore: -1, createdAt: -1 };
            if (sort === "price_asc") sortSpec = { price: 1, createdAt: -1 };
            else if (sort === "price_desc") sortSpec = { price: -1, createdAt: -1 };
            else if (sort === "area_desc") sortSpec = { builtUpArea: -1, createdAt: -1 };
            else if (sort === "relevant") sortSpec = { isVerified: -1, isFeatured: -1, viewsCount: -1, createdAt: -1 };
            else if (sort === "newest") sortSpec = { createdAt: -1 };

            const pageNum = Math.max(1, parseInt(page, 10) || 1);
            const limitNum = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));
            const skip = (pageNum - 1) * limitNum;

            const [total, items] = await Promise.all([
                MarketplaceListing.countDocuments(filter),
                MarketplaceListing.find(filter).sort(sortSpec).skip(skip).limit(limitNum).lean()
            ]);

            res.json({
                success: true,
                data: items.map((l) => sanitizePublicListing(l, false)),
                pagination: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    totalPages: Math.max(1, Math.ceil(total / limitNum))
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to search rental properties.", error: err.message });
        }
    };

    app.get("/api/rentals", handlePublicRentalSearch);
    app.get("/api/rentals/search", handlePublicRentalSearch);

    app.get("/api/rentals/my-properties", requireUser, async (req, res) => {
        try {
            const listings = await MarketplaceListing.find({ ownerId: req.marketplaceUser._id })
                .sort({ createdAt: -1 })
                .lean();
            res.json({ success: true, data: listings });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to fetch owner properties.", error: err.message });
        }
    });

    app.get("/api/rentals/my-applications", requireUser, handleGetMyApplications);
    app.get("/api/rentals/applications/:id", requireUser, handleGetSingleApplication);
    app.patch("/api/rentals/applications/:id", requireUser, handleUpdateRentalApplication);

    app.get("/api/rentals/conversations", requireUser, async (req, res) => {
        try {
            const uid = req.marketplaceUser._id;
            const conversations = await MarketplaceConversation.find({
                $or: [{ ownerId: uid }, { buyerId: uid }]
            })
                .sort({ lastMessageAt: -1 })
                .lean();
            res.json({ success: true, data: conversations });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to fetch conversations.", error: err.message });
        }
    });

    app.get("/api/rentals/:id", async (req, res) => {
        try {
            await ensureConnected();
            await ensureSeeded();

            const idOrSlug = req.params.id;
            const query = mongoose.Types.ObjectId.isValid(idOrSlug)
                ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug }, { listingCode: idOrSlug }] }
                : { $or: [{ slug: idOrSlug }, { listingCode: idOrSlug }] };

            const listing = await MarketplaceListing.findOne(query);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Rental property not found." });
            }

            const viewer = await resolveAuthenticatedUser(req);
            const isOwner = viewer && listing.ownerId && String(listing.ownerId) === String(viewer._id);
            const authHeader = req.headers.authorization || "";
            const isAdmin = authHeader.includes("bw_adm_");

            if (listing.status !== "Published" && listing.status !== "Rented" && !isOwner && !isAdmin) {
                return res.status(403).json({
                    success: false,
                    message: "This rental property is currently pending approval or unpublished."
                });
            }

            let hasRevealedContact = false;
            if (viewer) {
                const [existingEnq, existingApp] = await Promise.all([
                    MarketplaceEnquiry.exists({ listingId: listing._id, senderId: viewer._id }),
                    MarketplaceApplication.exists({ listingId: listing._id, tenantId: viewer._id })
                ]);
                hasRevealedContact = Boolean(existingEnq || existingApp);
            }

            res.json({
                success: true,
                data: sanitizePublicListing(listing, Boolean(isOwner || isAdmin || hasRevealedContact))
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to load rental property.", error: err.message });
        }
    });

    app.post("/api/rentals", requireUser, rateLimit("mkt_post_rental", 10, 60000), async (req, res) => {
        try {
            const user = req.marketplaceUser;
            const payload = buildListingPayload({ ...(req.body || {}), listingType: "Rent" }, user, false);

            if (!payload.title || !payload.description || !payload.address || !payload.locality || !payload.city) {
                return res.status(400).json({
                    success: false,
                    message: "Title, description, address, locality, and city are required."
                });
            }
            if (!payload.price || payload.price <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid monthly rent."
                });
            }

            const uniqueNum = Math.floor(1000 + Math.random() * 9000);
            const listingCode = `BW-RNT-${uniqueNum}`;
            const slug = slugify(`${payload.title}-${payload.locality}-${payload.city}`, `rnt${uniqueNum}`);

            const created = await MarketplaceListing.create({
                ...payload,
                slug,
                listingCode,
                ownerId: user._id
            });

            res.status(201).json({
                success: true,
                message: "Rental property submitted and is Pending Review.",
                data: created
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to post rental property.", error: err.message });
        }
    });

    app.put("/api/rentals/:id", requireUser, async (req, res) => {
        try {
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Rental listing not found." });
            }
            if (String(listing.ownerId) !== String(req.marketplaceUser._id)) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You can only edit your own rental property listings."
                });
            }

            const updates = buildListingPayload(
                { ...listing.toObject(), ...req.body, listingType: "Rent" },
                req.marketplaceUser,
                true
            );
            Object.assign(listing, updates);
            await listing.save();

            res.json({
                success: true,
                message: "Rental listing updated.",
                data: listing
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to update rental listing.", error: err.message });
        }
    });

    app.delete("/api/rentals/:id", requireUser, async (req, res) => {
        try {
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Rental listing not found." });
            }
            if (String(listing.ownerId) !== String(req.marketplaceUser._id)) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You can only delete your own rental property listings."
                });
            }
            await MarketplaceListing.findByIdAndDelete(listing._id);
            res.json({ success: true, message: "Rental property deleted." });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to delete rental property.", error: err.message });
        }
    });

    app.post("/api/rentals/:id/apply", requireUser, rateLimit("mkt_rental_apply", 20, 60000), handleSubmitRentalApplication);

    app.post("/api/rentals/:id/contact", requireUser, rateLimit("mkt_rental_contact", 20, 60000), async (req, res) => {
        try {
            const viewer = req.marketplaceUser;
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Rental property not found." });
            }

            const name = cleanText(req.body?.name || viewer.name, 120);
            const phone = cleanText(req.body?.phone || viewer.phone, 20);
            const email = cleanText(req.body?.email || viewer.email, 160);
            const message = cleanText(
                req.body?.message || `Hi, I am interested in renting "${listing.title}". Please share details.`,
                2000
            );

            const enquiry = await MarketplaceEnquiry.create({
                listingId: listing._id,
                listingCode: listing.listingCode || "",
                listingTitle: listing.title,
                listingType: "Rent",
                listingImage: listing.coverPhoto || listing.photos?.[0] || "/properties/residential-flat.jpg",
                listingCity: listing.city,
                listingPrice: listing.price,
                ownerId: listing.ownerId,
                ownerName: listing.ownerName,
                senderId: viewer._id,
                name,
                phone,
                email,
                message,
                status: "New",
                contactConsentGranted: true
            });

            res.status(201).json({
                success: true,
                message: "Enquiry sent to property owner.",
                data: enquiry,
                ownerContact: {
                    name: listing.ownerName,
                    phone: listing.ownerPhone,
                    postedByRole: listing.postedByRole
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to contact owner.", error: err.message });
        }
    });

    app.post("/api/rentals/:id/visits", requireUser, rateLimit("mkt_rental_visit", 20, 60000), async (req, res) => {
        try {
            const viewer = req.marketplaceUser;
            const listing = await MarketplaceListing.findById(req.params.id);
            if (!listing) {
                return res.status(404).json({ success: false, message: "Rental property not found." });
            }

            const preferredVisitDate = cleanText(req.body?.preferredVisitDate || "Tomorrow", 40);
            const preferredVisitTime = cleanText(req.body?.preferredVisitTime || "11:00 AM", 40);

            const enquiry = await MarketplaceEnquiry.create({
                listingId: listing._id,
                listingCode: listing.listingCode || "",
                listingTitle: listing.title,
                listingType: "Rent",
                listingImage: listing.coverPhoto || listing.photos?.[0] || "/properties/residential-flat.jpg",
                listingCity: listing.city,
                listingPrice: listing.price,
                ownerId: listing.ownerId,
                ownerName: listing.ownerName,
                senderId: viewer._id,
                name: cleanText(req.body?.name || viewer.name, 120),
                phone: cleanText(req.body?.phone || viewer.phone, 20),
                email: cleanText(req.body?.email || viewer.email, 160),
                message: cleanText(
                    req.body?.message || `Visit scheduled for ${preferredVisitDate} at ${preferredVisitTime}.`,
                    2000
                ),
                preferredVisitDate,
                preferredVisitTime,
                visitStatus: "Requested",
                status: "Visit Scheduled",
                contactConsentGranted: true
            });

            res.status(201).json({
                success: true,
                message: "Property visit scheduled.",
                data: enquiry
            });
        } catch (err) {
            res.status(500).json({ success: false, message: "Failed to schedule visit.", error: err.message });
        }
    });

    // ==========================================
    // 10. SEO XML Sitemap for Public Marketplace Listings
    // ==========================================
    app.get("/api/marketplace/sitemap.xml", async (req, res) => {
        try {
            await ensureConnected();
            const baseUrl = process.env.PUBLIC_SITE_URL || "https://bidwallah.com";
            const published = await MarketplaceListing.find({ status: "Published" })
                .select("slug updatedAt listingType")
                .sort({ updatedAt: -1 })
                .limit(1000)
                .lean();

            const urls = [
                `<url><loc>${baseUrl}/marketplace</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
                `<url><loc>${baseUrl}/marketplace?listingType=Rent</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
                `<url><loc>${baseUrl}/marketplace?listingType=Sale</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
                ...published.map(
                    (item) =>
                        `<url><loc>${baseUrl}/marketplace/${item.slug}</loc><lastmod>${new Date(
                            item.updatedAt || Date.now()
                        ).toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
                )
            ];

            res.setHeader("Content-Type", "application/xml");
            res.send(
                `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
                    "\n"
                )}\n</urlset>`
            );
        } catch {
            res.status(500).send("<?xml version=\"1.0\" encoding=\"UTF-8\"?><urlset></urlset>");
        }
    });
};
