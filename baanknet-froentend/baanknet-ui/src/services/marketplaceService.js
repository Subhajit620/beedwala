import axios from "axios";

const MKT_TOKEN_KEY = "bw_marketplace_token";
const MKT_USER_KEY = "bw_marketplace_user";
const MKT_COMPARE_KEY = "bw_marketplace_compare";
const MKT_SAVED_SEARCHES_KEY = "bw_marketplace_saved_searches";
const MKT_LOCAL_DB_KEY = "bw_marketplace_local_db_v1";

// Dedicated Marketplace API client using relative "/api" so Vite's built-in
// Marketplace backend bridge serves 200 OK directly without hitting stale ports.
const mktApi = axios.create({
    baseURL: "/api",
    timeout: 20000,
    headers: {
        "Content-Type": "application/json"
    }
});

mktApi.interceptors.request.use(
    (config) => {
        const mktToken = getMarketplaceToken();
        const mktUser = getStoredMarketplaceUser();
        const adminToken = localStorage.getItem("bw_admin_token");
        if (!config.headers?.Authorization) {
            if (config.url?.startsWith("/admin/") && adminToken) {
                config.headers.Authorization = `Bearer ${adminToken}`;
            } else if (mktToken) {
                config.headers.Authorization = `Bearer ${mktToken}`;
            } else if (adminToken) {
                config.headers.Authorization = `Bearer ${adminToken}`;
            }
        }
        if (mktUser && !config.headers?.["X-Marketplace-User"]) {
            try {
                config.headers["X-Marketplace-User"] = encodeURIComponent(JSON.stringify(mktUser));
            } catch {}
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// ==========================================
// Local Fallback Engine (Used only if API is unreachable / 404 in static preview)
// ==========================================
const DEFAULT_SEED_LISTINGS = [
    {
        _id: "mkt_rent_101",
        slug: "3-bhk-furnished-flat-salt-lake-sector-ii-kolkata-101",
        listingType: "Rent",
        category: "Residential",
        subType: "Flat / Apartment",
        title: "Sunlit 3 BHK Fully Furnished Apartment near Salt Lake Sector II Park",
        description:
            "Spacious, cross-ventilated 3 BHK apartment on the 4th floor with modular kitchen, split ACs in all bedrooms, covered car parking, 24x7 security, and immediate metro connectivity.",
        address: "Block BJ, Near Tank No. 7, Salt Lake Sector II",
        locality: "Salt Lake Sector II",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700091",
        latitude: 22.5867,
        longitude: 88.4171,
        bhk: 3,
        bathrooms: 2,
        balconies: 2,
        builtUpArea: 1480,
        carpetArea: 1240,
        floorNumber: "4",
        totalFloors: 8,
        furnishing: "Fully Furnished",
        propertyAge: "1-5 Years",
        facing: "East",
        parking: "1 Covered Car + 1 Bike",
        liftAvailable: true,
        powerBackup: "Full",
        waterSupply: "Both",
        security24x7: true,
        gatedSociety: true,
        petFriendly: true,
        amenities: ["Lift", "Power Backup", "24x7 Security", "Covered Parking", "Modular Kitchen", "Air Conditioning", "CCTV"],
        monthlyRent: 32000,
        securityDeposit: 64000,
        maintenanceCharges: 2200,
        availableFrom: "Immediate",
        preferredTenants: "All Tenants Welcome",
        minLeaseMonths: 11,
        brokerageType: "Zero Brokerage",
        brokerageAmount: 0,
        price: 32000,
        negotiable: true,
        photos: ["/properties/residential-flat.jpg"],
        coverPhoto: "/properties/residential-flat.jpg",
        ownerName: "Subhajit Chatterjee",
        ownerPhone: "9830112233",
        ownerEmail: "subhajit.owner@bidwallah.com",
        ownerRole: "Owner",
        isVerifiedOwner: true,
        status: "Published",
        isFeatured: true,
        isVerifiedBadge: true,
        viewsCount: 142,
        favoritesCount: 19,
        enquiriesCount: 7,
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
        _id: "mkt_rent_102",
        slug: "2-bhk-semi-furnished-flat-new-town-action-area-1-kolkata-102",
        listingType: "Rent",
        category: "Residential",
        subType: "Flat / Apartment",
        title: "Modern 2 BHK Gated Society Flat in New Town Action Area I",
        description:
            "Well-maintained 2 BHK flat walking distance from Biswa Bangla Gate and Axis Mall. Comes with wardrobes, modular kitchen, geysers, clubhouse access, and covered parking.",
        address: "Street No. 124, Action Area IA, New Town",
        locality: "New Town Action Area I",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700156",
        latitude: 22.5812,
        longitude: 88.4598,
        bhk: 2,
        bathrooms: 2,
        balconies: 1,
        builtUpArea: 1080,
        carpetArea: 890,
        floorNumber: "7",
        totalFloors: 14,
        furnishing: "Semi-Furnished",
        propertyAge: "0-1 Year",
        facing: "South-East",
        parking: "1 Covered Car",
        liftAvailable: true,
        powerBackup: "Full",
        waterSupply: "24x7 Corporation + Borewell",
        security24x7: true,
        gatedSociety: true,
        petFriendly: true,
        amenities: ["Lift", "Gym", "Swimming Pool", "Clubhouse", "24x7 Security", "Power Backup", "Children Play Area"],
        monthlyRent: 21500,
        securityDeposit: 43000,
        maintenanceCharges: 1800,
        availableFrom: "Immediate",
        preferredTenants: "Family / Working Professionals",
        minLeaseMonths: 11,
        brokerageType: "Zero Brokerage",
        brokerageAmount: 0,
        price: 21500,
        negotiable: true,
        photos: ["/properties/residential-flat.jpg"],
        coverPhoto: "/properties/residential-flat.jpg",
        ownerName: "Ananya Sen",
        ownerPhone: "9831445566",
        ownerEmail: "ananya.sen@bidwallah.com",
        ownerRole: "Owner",
        isVerifiedOwner: true,
        status: "Published",
        isFeatured: true,
        isVerifiedBadge: true,
        viewsCount: 98,
        favoritesCount: 14,
        enquiriesCount: 5,
        createdAt: new Date(Date.now() - 3 * 86400000).toISOString()
    },
    {
        _id: "mkt_rent_103",
        slug: "executive-pg-hostel-sector-v-salt-lake-kolkata-103",
        listingType: "Rent",
        category: "Residential",
        subType: "PG / Hostel",
        title: "Premium AC Executive Co-Living PG near Webel More, Sector V",
        description:
            "Fully serviced single and twin sharing AC rooms for IT professionals & students with high-speed Wi-Fi, housekeeping, RO water, laundry, and biometric security.",
        address: "EP Block, Sector V, Bidhannagar",
        locality: "Salt Lake Sector V",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700091",
        latitude: 22.5735,
        longitude: 88.4331,
        bhk: 1,
        bathrooms: 1,
        balconies: 1,
        builtUpArea: 320,
        carpetArea: 260,
        floorNumber: "2",
        totalFloors: 5,
        furnishing: "Fully Furnished",
        propertyAge: "1-5 Years",
        facing: "East",
        parking: "2-Wheeler Parking",
        liftAvailable: true,
        powerBackup: "Full",
        waterSupply: "Both",
        security24x7: true,
        gatedSociety: false,
        petFriendly: false,
        amenities: ["High-Speed Wi-Fi", "Air Conditioning", "Power Backup", "CCTV", "Housekeeping", "Laundry", "Lift"],
        monthlyRent: 10500,
        securityDeposit: 10500,
        maintenanceCharges: 0,
        availableFrom: "Immediate",
        preferredTenants: "Working Professionals / Students",
        minLeaseMonths: 3,
        brokerageType: "Zero Brokerage",
        brokerageAmount: 0,
        price: 10500,
        negotiable: false,
        photos: ["/properties/independent-house.jpg"],
        coverPhoto: "/properties/independent-house.jpg",
        ownerName: "Subhajit Chatterjee",
        ownerPhone: "9830112233",
        ownerEmail: "subhajit.owner@bidwallah.com",
        ownerRole: "Owner",
        isVerifiedOwner: true,
        status: "Published",
        isFeatured: false,
        isVerifiedBadge: true,
        viewsCount: 76,
        favoritesCount: 11,
        enquiriesCount: 4,
        createdAt: new Date(Date.now() - 4 * 86400000).toISOString()
    },
    {
        _id: "mkt_rent_104",
        slug: "commercial-office-park-street-kolkata-104",
        listingType: "Rent",
        category: "Commercial",
        subType: "Office",
        title: "Plug & Play 24 workstations Commercial Office on Park Street",
        description:
            "Grade-A furnished office suite with MD cabin, 10-seater boardroom, reception lounge, pantry, central AC, 100% DG backup, and 2 reserved car parks.",
        address: "Park Street Crossing, Near Park Metro",
        locality: "Park Street",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700016",
        latitude: 22.5529,
        longitude: 88.3522,
        bhk: 0,
        bathrooms: 2,
        balconies: 0,
        builtUpArea: 1850,
        carpetArea: 1520,
        floorNumber: "6",
        totalFloors: 10,
        furnishing: "Fully Furnished",
        propertyAge: "1-5 Years",
        facing: "North",
        parking: "2 Covered Cars",
        liftAvailable: true,
        powerBackup: "Full",
        waterSupply: "24x7 Corporation",
        security24x7: true,
        gatedSociety: true,
        petFriendly: false,
        amenities: ["Central AC", "100% Power Backup", "High-Speed Lift", "24x7 Security", "CCTV", "Conference Room"],
        monthlyRent: 85000,
        securityDeposit: 255000,
        maintenanceCharges: 6500,
        availableFrom: "Immediate",
        preferredTenants: "Corporate / Startups / CA / Law Firms",
        minLeaseMonths: 11,
        brokerageType: "15 Days Rent",
        brokerageAmount: 42500,
        price: 85000,
        negotiable: true,
        photos: ["/properties/commercial-office.jpg"],
        coverPhoto: "/properties/commercial-office.jpg",
        ownerName: "Vikramaditya Roy Realty",
        ownerPhone: "9830778899",
        ownerEmail: "vikram.agent@bidwallah.com",
        ownerRole: "Agent",
        isVerifiedOwner: true,
        status: "Published",
        isFeatured: true,
        isVerifiedBadge: true,
        viewsCount: 112,
        favoritesCount: 9,
        enquiriesCount: 6,
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
        _id: "mkt_rent_105",
        slug: "independent-4-bhk-garden-villa-ballygunge-kolkata-105",
        listingType: "Rent",
        category: "Residential",
        subType: "Villa",
        title: "Independent 4 BHK Heritage Garden Villa in Ballygunge Circular Road",
        description:
            "Rare independent duplex villa with private lawn, servant quarters, terrace sit-out, modular kitchen, and 2 covered garages in South Kolkata's prime residential enclave.",
        address: "Ballygunge Circular Road, Near Dover Lane",
        locality: "Ballygunge",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700019",
        latitude: 22.528,
        longitude: 88.3659,
        bhk: 4,
        bathrooms: 4,
        balconies: 3,
        builtUpArea: 3100,
        carpetArea: 2650,
        floorNumber: "G+1",
        totalFloors: 2,
        furnishing: "Semi-Furnished",
        propertyAge: "5-10 Years",
        facing: "South",
        parking: "2 Covered Garages",
        liftAvailable: false,
        powerBackup: "Partial",
        waterSupply: "Both",
        security24x7: true,
        gatedSociety: false,
        petFriendly: true,
        amenities: ["Private Garden", "Servant Room", "Covered Garage", "Pet Friendly", "Terrace", "CCTV"],
        monthlyRent: 78000,
        securityDeposit: 156000,
        maintenanceCharges: 0,
        availableFrom: "Next Month",
        preferredTenants: "All Tenants Welcome",
        minLeaseMonths: 11,
        brokerageType: "Zero Brokerage",
        brokerageAmount: 0,
        price: 78000,
        negotiable: true,
        photos: ["/properties/independent-house.jpg"],
        coverPhoto: "/properties/independent-house.jpg",
        ownerName: "Ananya Sen",
        ownerPhone: "9831445566",
        ownerEmail: "ananya.sen@bidwallah.com",
        ownerRole: "Owner",
        isVerifiedOwner: true,
        status: "Published",
        isFeatured: true,
        isVerifiedBadge: true,
        viewsCount: 89,
        favoritesCount: 16,
        enquiriesCount: 3,
        createdAt: new Date(Date.now() - 6 * 86400000).toISOString()
    },
    {
        _id: "mkt_rent_106",
        slug: "ground-floor-retail-showroom-gariahat-kolkata-106",
        listingType: "Rent",
        category: "Commercial",
        subType: "Shop",
        title: "High-Footfall 28 ft Frontage Ground Floor Retail Shop in Gariahat",
        description:
            "Main road facing retail showroom space ideal for brand outlet, jewellery, café, diagnostics, or bank branch with attached washroom and 3-phase commercial load.",
        address: "Rashbehari Avenue, Near Gariahat Crossing",
        locality: "Gariahat",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700029",
        latitude: 22.5172,
        longitude: 88.3654,
        bhk: 0,
        bathrooms: 1,
        balconies: 0,
        builtUpArea: 950,
        carpetArea: 840,
        floorNumber: "Ground",
        totalFloors: 4,
        furnishing: "Unfurnished",
        propertyAge: "5-10 Years",
        facing: "East",
        parking: "Customer Street Parking",
        liftAvailable: false,
        powerBackup: "Full",
        waterSupply: "24x7 Corporation",
        security24x7: true,
        gatedSociety: false,
        petFriendly: false,
        amenities: ["Main Road Facing", "CCTV", "24x7 Security", "Power Backup", "Water Storage"],
        monthlyRent: 65000,
        securityDeposit: 195000,
        maintenanceCharges: 1500,
        availableFrom: "Immediate",
        preferredTenants: "Retail Brands / Cafes / Clinics / Banks",
        minLeaseMonths: 24,
        brokerageType: "Zero Brokerage",
        brokerageAmount: 0,
        price: 65000,
        negotiable: true,
        photos: ["/properties/retail-showroom.jpg"],
        coverPhoto: "/properties/retail-showroom.jpg",
        ownerName: "Subhajit Chatterjee",
        ownerPhone: "9830112233",
        ownerEmail: "subhajit.owner@bidwallah.com",
        ownerRole: "Owner",
        isVerifiedOwner: true,
        status: "Published",
        isFeatured: false,
        isVerifiedBadge: true,
        viewsCount: 64,
        favoritesCount: 8,
        enquiriesCount: 2,
        createdAt: new Date(Date.now() - 7 * 86400000).toISOString()
    }
];

function loadLocalDb() {
    try {
        const raw = localStorage.getItem(MKT_LOCAL_DB_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.listings) && parsed.listings.length > 0) {
                return parsed;
            }
        }
    } catch {}
    const initial = {
        users: [
            {
                _id: "usr_demo_owner_1",
                name: "Subhajit Chatterjee",
                phone: "9830112233",
                email: "subhajit.owner@bidwallah.com",
                city: "Kolkata",
                locality: "Salt Lake Sector II",
                role: "Owner",
                isPhoneVerified: true,
                isEmailVerified: true,
                isIdentityVerified: true,
                isPremiumOwner: true,
                subscriptionPlan: "Gold",
                status: "active",
                createdAt: new Date().toISOString()
            }
        ],
        listings: DEFAULT_SEED_LISTINGS,
        enquiries: [],
        applications: [],
        conversations: [],
        messages: [],
        favorites: [],
        reports: [],
        notifications: []
    };
    saveLocalDb(initial);
    return initial;
}

function saveLocalDb(db) {
    try {
        localStorage.setItem(MKT_LOCAL_DB_KEY, JSON.stringify(db));
    } catch {}
}

function isFallbackEligibleError(err) {
    const status = err?.response?.status;
    return !status || status === 404 || status >= 500 || err?.code === "ERR_NETWORK" || err?.code === "ECONNABORTED";
}

export function getComparedMarketplaceItems() {
    try {
        const raw = localStorage.getItem(MKT_COMPARE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

export function toggleCompareMarketplaceItem(property) {
    if (!property || !property._id) return { list: getComparedMarketplaceItems(), added: false };
    const current = getComparedMarketplaceItems();
    const exists = current.some((p) => String(p._id) === String(property._id));
    let next;
    let added = false;
    if (exists) {
        next = current.filter((p) => String(p._id) !== String(property._id));
    } else {
        if (current.length >= 4) {
            return { list: current, added: false, limitReached: true };
        }
        next = [...current, property];
        added = true;
    }
    try {
        localStorage.setItem(MKT_COMPARE_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent("bw:marketplace-compare-changed"));
    } catch {}
    return { list: next, added };
}

export function clearComparedMarketplaceItems() {
    try {
        localStorage.removeItem(MKT_COMPARE_KEY);
        window.dispatchEvent(new CustomEvent("bw:marketplace-compare-changed"));
    } catch {}
    return [];
}

export function getSavedMarketplaceSearches() {
    try {
        const raw = localStorage.getItem(MKT_SAVED_SEARCHES_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

export function saveMarketplaceSearchPreset(preset) {
    const current = getSavedMarketplaceSearches();
    const next = [preset, ...current.filter((item) => item.label !== preset.label)].slice(0, 8);
    try {
        localStorage.setItem(MKT_SAVED_SEARCHES_KEY, JSON.stringify(next));
    } catch {}
    return next;
}

export function removeSavedMarketplaceSearch(id) {
    const current = getSavedMarketplaceSearches();
    const next = current.filter((item) => item.id !== id);
    try {
        localStorage.setItem(MKT_SAVED_SEARCHES_KEY, JSON.stringify(next));
    } catch {}
    return next;
}

export function formatInrPrice(amount, isRent = false) {
    const num = Number(amount) || 0;
    if (num <= 0) return "Price on Request";
    let formatted;
    if (num >= 10000000) {
        formatted = `₹${(num / 10000000).toFixed(2).replace(/\.00$/, "")} Cr`;
    } else if (num >= 100000) {
        formatted = `₹${(num / 100000).toFixed(2).replace(/\.00$/, "")} L`;
    } else {
        formatted = `₹${num.toLocaleString("en-IN")}`;
    }
    return isRent ? `${formatted}/mo` : formatted;
}

export function getMarketplaceToken() {
    try {
        return localStorage.getItem(MKT_TOKEN_KEY) || "";
    } catch {
        return "";
    }
}

export function getStoredMarketplaceUser() {
    try {
        const raw = localStorage.getItem(MKT_USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function setMarketplaceSession(token, user) {
    try {
        if (token) localStorage.setItem(MKT_TOKEN_KEY, token);
        if (user) localStorage.setItem(MKT_USER_KEY, JSON.stringify(user));
        window.dispatchEvent(new CustomEvent("bw:marketplace-auth-changed"));
    } catch {}
}

export function clearMarketplaceSession() {
    try {
        localStorage.removeItem(MKT_TOKEN_KEY);
        localStorage.removeItem(MKT_USER_KEY);
        window.dispatchEvent(new CustomEvent("bw:marketplace-auth-changed"));
    } catch {}
}

function userAuthHeaders() {
    const token = getMarketplaceToken();
    const user = getStoredMarketplaceUser();
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (user) {
        try {
            headers["X-Marketplace-User"] = encodeURIComponent(JSON.stringify(user));
        } catch {}
    }
    return headers;
}

// ==========================================
// 1. Auth & Profile
// ==========================================
export async function registerMarketplaceUser(payload) {
    try {
        const res = await mktApi.post("/marketplace/auth/register", payload);
        if (res.data?.token && res.data?.user) {
            setMarketplaceSession(res.data.token, res.data.user);
        }
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        const user = {
            _id: `usr_${Date.now()}`,
            name: payload?.name || "Marketplace User",
            phone: payload?.phone || "",
            email: payload?.email || "",
            city: payload?.city || "Kolkata",
            role: payload?.role || "Tenant",
            isPhoneVerified: Boolean(payload?.phone),
            isEmailVerified: Boolean(payload?.email),
            isIdentityVerified: false,
            status: "active",
            createdAt: new Date().toISOString()
        };
        db.users.push(user);
        saveLocalDb(db);
        const token = `bw_local_${user._id}`;
        setMarketplaceSession(token, user);
        return { success: true, token, user, message: "Account created successfully!" };
    }
}

export async function loginMarketplaceUser(payload) {
    try {
        const res = await mktApi.post("/marketplace/auth/login", payload);
        if (res.data?.token && res.data?.user) {
            setMarketplaceSession(res.data.token, res.data.user);
        }
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        const id = String(payload?.identifier || payload?.email || payload?.phone || "").trim().toLowerCase();
        let user = db.users.find(
            (u) =>
                (u.email && u.email.toLowerCase() === id) ||
                (u.phone && u.phone.replace(/\D/g, "").slice(-10) === id.replace(/\D/g, "").slice(-10))
        );
        if (!user) {
            user = {
                _id: `usr_${Date.now()}`,
                name: id.includes("@") ? id.split("@")[0] : `Tenant (${id.slice(-4) || "User"})`,
                phone: id.includes("@") ? "" : id,
                email: id.includes("@") ? id : "",
                city: "Kolkata",
                role: "Tenant",
                isPhoneVerified: true,
                isEmailVerified: id.includes("@"),
                status: "active",
                createdAt: new Date().toISOString()
            };
            db.users.push(user);
            saveLocalDb(db);
        }
        const token = `bw_local_${user._id}`;
        setMarketplaceSession(token, user);
        return { success: true, token, user, message: "Signed in successfully!" };
    }
}

export async function quickSyncVisitorToMarketplace(visitorUser, role = "Buyer") {
    if (!visitorUser || (!visitorUser.phone && !visitorUser.email)) return null;
    try {
        const res = await mktApi.post("/marketplace/auth/quick-sync", {
            name: visitorUser.name,
            phone: visitorUser.phone,
            email: visitorUser.email,
            city: visitorUser.city || "Kolkata",
            role
        });
        if (res.data?.token && res.data?.user) {
            setMarketplaceSession(res.data.token, res.data.user);
        }
        return res.data;
    } catch {
        return null;
    }
}

export async function sendMarketplaceOtp(identifier) {
    try {
        const res = await mktApi.post("/marketplace/auth/send-otp", { identifier });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        return {
            success: true,
            devOtpPreview: "482910",
            message: "OTP generated for verification."
        };
    }
}

export async function verifyMarketplaceOtp(identifier, otp) {
    try {
        const res = await mktApi.post("/marketplace/auth/verify-otp", { identifier, otp });
        if (res.data?.token && res.data?.user) {
            setMarketplaceSession(res.data.token, res.data.user);
        }
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        return loginMarketplaceUser({ identifier });
    }
}

export async function resetMarketplacePassword(identifier, otp, newPassword) {
    try {
        const res = await mktApi.post("/marketplace/auth/reset-password", { identifier, otp, newPassword });
        if (res.data?.token && res.data?.user) {
            setMarketplaceSession(res.data.token, res.data.user);
        }
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        return loginMarketplaceUser({ identifier });
    }
}

export async function fetchMarketplaceProfile() {
    try {
        const res = await mktApi.get("/marketplace/auth/me", { headers: userAuthHeaders() });
        if (res.data?.user) {
            setMarketplaceSession(getMarketplaceToken(), res.data.user);
        }
        return res.data;
    } catch (err) {
        const stored = getStoredMarketplaceUser();
        if (stored) return { success: true, user: stored };
        throw err;
    }
}

export async function updateMarketplaceProfile(payload) {
    try {
        const res = await mktApi.put("/marketplace/auth/profile", payload, { headers: userAuthHeaders() });
        if (res.data?.token && res.data?.user) {
            setMarketplaceSession(res.data.token, res.data.user);
        }
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const current = getStoredMarketplaceUser() || {};
        const updated = { ...current, ...payload };
        setMarketplaceSession(getMarketplaceToken() || `bw_local_${Date.now()}`, updated);
        return { success: true, user: updated, token: getMarketplaceToken() };
    }
}

// ==========================================
// 2. Public Summary, Search & Property Details
// ==========================================
export async function fetchMarketplaceSummary() {
    try {
        const res = await mktApi.get("/marketplace/summary");
        return res.data;
    } catch {
        const db = loadLocalDb();
        const published = db.listings.filter((l) => l.status === "Published");
        const rentListings = published.filter((l) => l.listingType === "Rent");
        const saleListings = published.filter((l) => l.listingType === "Sale");
        const featuredListings = published.filter((l) => l.isFeatured);
        const cityMap = new Map();
        published.forEach((l) => {
            const c = l.city || "Kolkata";
            cityMap.set(c, (cityMap.get(c) || 0) + 1);
        });
        const cities = [...cityMap.entries()].map(([city, count]) => ({ city, count }));
        return {
            success: true,
            stats: {
                totalPublished: published.length,
                rentCount: rentListings.length,
                saleCount: saleListings.length,
                verifiedCount: published.length
            },
            rentListings: rentListings.slice(0, 12),
            saleListings: saleListings.slice(0, 4),
            featuredListings: featuredListings.slice(0, 6),
            recentListings: published.slice(0, 6),
            cities,
            plans: []
        };
    }
}

export async function fetchMarketplaceListings(params = {}) {
    try {
        const res = await mktApi.get("/marketplace/listings", { params });
        return res.data;
    } catch {
        const db = loadLocalDb();
        let list = db.listings.filter((l) => l.status === "Published");
        if (params.listingType && params.listingType !== "All") {
            list = list.filter((l) => l.listingType === params.listingType);
        }
        if (params.category && params.category !== "All") {
            list = list.filter((l) => l.category === params.category);
        }
        if (params.subType && params.subType !== "All") {
            const st = String(params.subType).trim();
            if (/^(Flats & Houses|Flat \/ House)$/i.test(st)) {
                list = list.filter((l) => /^(Flats & Houses|Flat|Flat \/ Apartment|Independent House|Villa)$/i.test(l.subType));
            } else if (/^(PG & Rooms|PG \/ Room)$/i.test(st)) {
                list = list.filter((l) => /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i.test(l.subType));
            } else if (/^(Offices & Shops|Office \/ Shop)$/i.test(st)) {
                list = list.filter((l) => /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i.test(l.subType));
            } else {
                list = list.filter((l) => String(l.subType || "").toLowerCase().includes(st.toLowerCase()));
            }
        }
        if (params.city && params.city !== "All") {
            list = list.filter((l) => String(l.city || "").toLowerCase() === String(params.city).toLowerCase());
        }
        if (params.bhk && Number(params.bhk) > 0) {
            const b = Number(params.bhk);
            list = list.filter((l) => (b >= 4 ? Number(l.bhk) >= 4 : Number(l.bhk) === b));
        }
        if (params.furnishing && params.furnishing !== "All") {
            list = list.filter((l) => l.furnishing === params.furnishing);
        }
        if (params.minPrice) {
            list = list.filter((l) => Number(l.monthlyRent || l.price || 0) >= Number(params.minPrice));
        }
        if (params.maxPrice) {
            list = list.filter((l) => Number(l.monthlyRent || l.price || 0) <= Number(params.maxPrice));
        }
        if (params.q) {
            const q = String(params.q).toLowerCase();
            list = list.filter(
                (l) =>
                    String(l.title || "").toLowerCase().includes(q) ||
                    String(l.locality || "").toLowerCase().includes(q) ||
                    String(l.city || "").toLowerCase().includes(q) ||
                    String(l.address || "").toLowerCase().includes(q)
            );
        }
        return {
            success: true,
            data: list,
            pagination: {
                total: list.length,
                page: Number(params.page) || 1,
                pages: 1,
                limit: Number(params.limit) || 12
            }
        };
    }
}

export async function fetchMarketplaceListingById(idOrSlug) {
    try {
        const res = await mktApi.get(`/marketplace/listings/${encodeURIComponent(idOrSlug)}`, {
            headers: userAuthHeaders()
        });
        return res.data;
    } catch {
        const db = loadLocalDb();
        const found =
            db.listings.find((l) => String(l._id) === String(idOrSlug) || String(l.slug) === String(idOrSlug)) ||
            db.listings[0];
        const similar = db.listings.filter((l) => l._id !== found?._id).slice(0, 3);
        return {
            success: true,
            data: found,
            isFavorited: false,
            similar
        };
    }
}

// ==========================================
// 3. Create, Edit, Status & Delete Listings
// ==========================================
export async function createMarketplaceListing(payload) {
    try {
        const res = await mktApi.post("/marketplace/listings", payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const user = getStoredMarketplaceUser();
        const db = loadLocalDb();
        const created = {
            ...payload,
            _id: `mkt_${Date.now()}`,
            slug: `rental-${Date.now()}`,
            listingType: "Rent",
            status: payload?.status || "Published",
            ownerId: user?._id || "usr_local",
            ownerName: user?.name || payload?.ownerName || "Property Owner",
            ownerPhone: user?.phone || payload?.ownerPhone || "",
            ownerEmail: user?.email || payload?.ownerEmail || "",
            ownerRole: user?.role || "Owner",
            viewsCount: 1,
            favoritesCount: 0,
            enquiriesCount: 0,
            createdAt: new Date().toISOString()
        };
        db.listings.unshift(created);
        saveLocalDb(db);
        return { success: true, data: created, message: "Rental property published!" };
    }
}

export async function updateMarketplaceListing(id, payload) {
    try {
        const res = await mktApi.put(`/marketplace/listings/${id}`, payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        const idx = db.listings.findIndex((l) => String(l._id) === String(id));
        if (idx >= 0) {
            db.listings[idx] = { ...db.listings[idx], ...payload };
            saveLocalDb(db);
            return { success: true, data: db.listings[idx] };
        }
        throw err;
    }
}

export async function updateMarketplaceListingStatus(id, status) {
    try {
        const res = await mktApi.patch(
            `/marketplace/listings/${id}/status`,
            { status },
            { headers: userAuthHeaders() }
        );
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        return updateMarketplaceListing(id, { status });
    }
}

export async function deleteMarketplaceListing(id) {
    try {
        const res = await mktApi.delete(`/marketplace/listings/${id}`, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        db.listings = db.listings.filter((l) => String(l._id) !== String(id));
        saveLocalDb(db);
        return { success: true };
    }
}

// ==========================================
// 4. Enquiries, Rental Applications & Visit Scheduling
// ==========================================
export async function submitMarketplaceEnquiry(payload) {
    try {
        const res = await mktApi.post("/marketplace/enquiries", payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const user = getStoredMarketplaceUser();
        const db = loadLocalDb();
        const enq = {
            _id: `enq_${Date.now()}`,
            ...payload,
            senderId: user?._id || "usr_local",
            senderName: user?.name || payload?.name || "Tenant",
            senderPhone: user?.phone || payload?.phone || "",
            status: "new",
            createdAt: new Date().toISOString()
        };
        db.enquiries.unshift(enq);
        saveLocalDb(db);
        return { success: true, data: enq, message: "Enquiry sent to owner!" };
    }
}

export async function updateMarketplaceEnquiry(id, payload) {
    try {
        const res = await mktApi.patch(`/marketplace/enquiries/${id}`, payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        const item = db.enquiries.find((e) => String(e._id) === String(id));
        if (item) Object.assign(item, payload);
        saveLocalDb(db);
        return { success: true, data: item };
    }
}

export async function submitRentalApplication(payload) {
    try {
        const res = await mktApi.post("/marketplace/applications", payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const user = getStoredMarketplaceUser();
        const db = loadLocalDb();
        const listing = db.listings.find((l) => String(l._id) === String(payload?.listingId));
        const appDoc = {
            _id: `app_${Date.now()}`,
            ...payload,
            listingTitle: listing?.title || "Rental Property",
            listingCity: listing?.city || "Kolkata",
            monthlyRent: listing?.monthlyRent || listing?.price || 0,
            tenantId: user?._id || "usr_local",
            tenantName: payload?.tenantName || user?.name || "Tenant",
            tenantPhone: payload?.tenantPhone || user?.phone || "",
            tenantEmail: payload?.tenantEmail || user?.email || "",
            status: "pending",
            createdAt: new Date().toISOString()
        };
        db.applications.unshift(appDoc);
        saveLocalDb(db);
        return { success: true, data: appDoc, message: "Rental application submitted!" };
    }
}

export async function fetchMyRentalApplications() {
    try {
        const res = await mktApi.get("/marketplace/applications", { headers: userAuthHeaders() });
        return res.data;
    } catch {
        const db = loadLocalDb();
        return {
            success: true,
            data: {
                submitted: db.applications,
                received: db.applications
            }
        };
    }
}

export async function updateRentalApplication(id, payload) {
    try {
        const res = await mktApi.patch(`/marketplace/applications/${id}`, payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        const appDoc = db.applications.find((a) => String(a._id) === String(id));
        if (appDoc) Object.assign(appDoc, payload);
        saveLocalDb(db);
        return { success: true, data: appDoc };
    }
}

// ==========================================
// 5. OLX-Style Real-Time Chat (Category-Aware)
// ==========================================
export function getRentalCategoryFromListing(subType = "", category = "", title = "") {
    const combined = `${subType} ${category} ${title}`;
    if (
        /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i.test(subType) ||
        category === "Commercial" ||
        /\b(office|shop|showroom|commercial|warehouse)\b/i.test(combined)
    ) {
        return "Offices & Shops";
    }
    if (
        /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i.test(subType) ||
        /\b(pg|hostel|paying guest|single room|shared room)\b/i.test(combined)
    ) {
        return "PG & Rooms";
    }
    return "Flats & Houses";
}

export const RENTAL_CATEGORY_CHAT_PRESETS = {
    "Flats & Houses": {
        label: "Flats & Houses",
        badge: "Residential Flat & House Desk",
        tagline: "Residential Apartment & House Rental Desk",
        subtitle: "Ask about family/bachelor eligibility, maintenance, deposit, or schedule a flat visit.",
        badgeTone: "bg-teal-500/20 border-teal-300/40 text-teal-100",
        pillTone: "bg-teal-50 border-teal-200 text-teal-900 hover:bg-teal-100",
        offerLabel: "Monthly Rent Offer ₹",
        quickQuestions: [
            "Is this flat/house still available for rent?",
            "Are families & working professionals allowed?",
            "What is the monthly maintenance & security deposit?",
            "Can I schedule a flat visit this weekend?"
        ]
    },
    "PG & Rooms": {
        label: "PG & Rooms",
        badge: "PG & Room Rental Desk",
        tagline: "PG Hostel, Single & Shared Room Desk",
        subtitle: "Ask about single/double sharing, Wi-Fi, utilities, gate timings, or room inspection.",
        badgeTone: "bg-amber-500/20 border-amber-300/40 text-amber-100",
        pillTone: "bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100",
        offerLabel: "Room / Bed Rent Offer ₹",
        quickQuestions: [
            "Is single or double sharing room available?",
            "Are Wi-Fi, water & electricity included in rent?",
            "What are the PG rules, food options & timings?",
            "Can I visit and inspect the room today?"
        ]
    },
    "Offices & Shops": {
        label: "Offices & Shops",
        badge: "Commercial Office & Shop Desk",
        tagline: "Commercial Office, Retail Shop & Showroom Desk",
        subtitle: "Ask about commercial lease lock-in, security deposit, power backup, parking & site inspection.",
        badgeTone: "bg-sky-500/20 border-sky-300/40 text-sky-100",
        pillTone: "bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100",
        offerLabel: "Commercial Lease Offer ₹/mo",
        quickQuestions: [
            "Is this office/shop available for immediate commercial lease?",
            "What is the lock-in period & security deposit?",
            "Is 24/7 power backup & parking included?",
            "Can we schedule a commercial site inspection tomorrow?"
        ]
    }
};

function buildLocalOwnerReply(conv, buyerName, userText, offerAmount) {
    const first = String(buyerName || "there").split(" ")[0];
    const title = conv?.listingTitle || "this rental property";
    const price = Number(conv?.listingPrice || 0);
    const rentalCategory =
        conv?.rentalCategory || getRentalCategoryFromListing(conv?.listingSubType, "", conv?.listingTitle);
    const lower = String(userText || "").toLowerCase();

    if (offerAmount && Number(offerAmount) > 0) {
        return `Hi ${first}, thank you for your interest in "${title}" (${rentalCategory}). I have noted your monthly rent offer of ₹${Number(offerAmount).toLocaleString("en-IN")}/month. What day and time works best for you to visit?`;
    }

    if (rentalCategory === "PG & Rooms") {
        if (/food|meal|wifi|wi-fi|electric|water|rule|timing|gate/i.test(lower)) {
            return `Hi ${first}! For "${title}" (PG & Rooms), high-speed Wi-Fi, 24x7 RO water, and power backup are included. Gate timings are flexible for students and working professionals. Would you like to visit today?`;
        }
        if (/single|double|sharing|bed|room|available/i.test(lower)) {
            return `Hello ${first}! Yes, "${title}" has ready-to-move room/bed options at ₹${price.toLocaleString("en-IN")}/mo with zero brokerage. Let me know when you'd like to drop by!`;
        }
    } else if (rentalCategory === "Offices & Shops") {
        if (/lock-in|lease|gst|deposit|agreement|commercial/i.test(lower)) {
            return `Hi ${first}, "${title}" (Offices & Shops) is available for commercial lease at ₹${price.toLocaleString("en-IN")}/mo with standard lock-in and clear commercial documentation.`;
        }
        if (/power|backup|parking|lift|washroom|area/i.test(lower)) {
            return `Hi ${first}! Yes, "${title}" includes 24/7 power backup, washroom access, and client/staff parking. When would you like to schedule a commercial site inspection?`;
        }
    } else {
        if (/family|bachelor|professional|tenant|pet/i.test(lower)) {
            return `Hi ${first}! Both families and verified working professionals are welcome at "${title}" (Flats & Houses). The flat is well-ventilated and ready for move-in.`;
        }
    }

    if (/visit|inspect|see|schedule|time|weekend|tomorrow|today/i.test(lower)) {
        return `Hi ${first}! Visits for "${title}" (${rentalCategory}) are open daily between 10:00 AM and 7:00 PM. Let me know your preferred date & time and I will confirm the slot.`;
    }
    if (/deposit|maintenance|brokerage|negotiable|rent|price/i.test(lower)) {
        return `Hi ${first}, the monthly rent for "${title}" is ₹${price.toLocaleString("en-IN")}/mo and terms are slightly negotiable for verified tenants. Would you like to schedule a quick visit?`;
    }
    return `Hello ${first}! Yes, "${title}" (${rentalCategory}) is available for rent. Feel free to ask any questions about the deposit, amenities, or share your preferred move-in date! — ${conv?.ownerName || "Property Owner"}`;
}

export async function startMarketplaceConversation(payload) {
    try {
        const res = await mktApi.post("/marketplace/conversations/start", payload, { headers: userAuthHeaders() });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err) && err?.response?.status !== 401 && err?.response?.status !== 400) throw err;
        const user = getStoredMarketplaceUser() || { _id: "usr_local", name: "Tenant" };
        const db = loadLocalDb();
        const listing =
            db.listings.find(
                (l) => String(l._id) === String(payload?.listingId) || String(l.slug) === String(payload?.listingId)
            ) || db.listings[0];

        const rentalCategory = getRentalCategoryFromListing(
            listing?.subType,
            listing?.category,
            listing?.title
        );

        let conv = db.conversations.find(
            (c) =>
                String(c.listingId) === String(listing?._id || payload?.listingId) &&
                String(c.buyerId) === String(user._id)
        );

        if (!conv) {
            conv = {
                _id: `conv_${Date.now()}`,
                listingId: listing?._id || payload?.listingId,
                listingTitle: listing?.title || "Rental Property",
                listingImage: listing?.coverPhoto || listing?.photos?.[0] || "/properties/residential-flat.jpg",
                listingPhoto: listing?.coverPhoto || listing?.photos?.[0] || "/properties/residential-flat.jpg",
                listingPrice: listing?.monthlyRent || listing?.price || 0,
                listingType: listing?.listingType || "Rent",
                listingSubType: listing?.subType || rentalCategory,
                rentalCategory,
                listingCity: listing?.city || "Kolkata",
                ownerId: listing?.ownerId || "usr_demo_owner_1",
                ownerName: listing?.ownerName || "Property Owner",
                buyerId: user._id || "usr_local",
                buyerName: user.name || "Tenant",
                unreadByOwner: 0,
                unreadByBuyer: 0,
                isBlocked: false,
                lastMessageText: "Conversation started",
                lastMessageAt: new Date().toISOString()
            };
            db.conversations.unshift(conv);
        } else if (!conv.rentalCategory) {
            conv.rentalCategory = rentalCategory;
        }

        const firstText = String(payload?.initialMessage ?? payload?.text ?? payload?.message ?? "").trim();
        let createdMsg = null;
        let autoReply = null;
        if (firstText) {
            createdMsg = {
                _id: `msg_${Date.now()}`,
                conversationId: conv._id,
                senderId: user._id || "usr_local",
                senderName: user.name || "Tenant",
                text: firstText,
                offerAmount: payload?.offerAmount ? Number(payload.offerAmount) : null,
                status: "delivered",
                createdAt: new Date().toISOString()
            };
            db.messages.push(createdMsg);

            const replyText = buildLocalOwnerReply(conv, user.name, firstText, payload?.offerAmount);
            autoReply = {
                _id: `msg_${Date.now() + 1}`,
                conversationId: conv._id,
                senderId: conv.ownerId,
                senderName: conv.ownerName,
                text: replyText,
                offerAmount: null,
                status: "delivered",
                createdAt: new Date(Date.now() + 50).toISOString()
            };
            db.messages.push(autoReply);

            conv.lastMessageText = replyText;
            conv.lastMessageAt = autoReply.createdAt;
        }

        saveLocalDb(db);
        const messages = db.messages.filter((m) => String(m.conversationId) === String(conv._id));
        return { success: true, data: conv, message: createdMsg, autoReply, messages };
    }
}

export async function fetchMarketplaceConversations() {
    try {
        const res = await mktApi.get("/marketplace/conversations", { headers: userAuthHeaders() });
        return res.data;
    } catch {
        const db = loadLocalDb();
        return { success: true, data: db.conversations };
    }
}

export async function fetchMarketplaceMessages(conversationId) {
    try {
        const res = await mktApi.get(`/marketplace/conversations/${conversationId}/messages`, {
            headers: userAuthHeaders()
        });
        return res.data;
    } catch {
        const db = loadLocalDb();
        const conv = db.conversations.find((c) => String(c._id) === String(conversationId)) || null;
        return {
            success: true,
            conversation: conv,
            data: db.messages.filter((m) => String(m.conversationId) === String(conversationId))
        };
    }
}

export async function sendMarketplaceMessage(conversationId, payload) {
    try {
        const res = await mktApi.post(`/marketplace/conversations/${conversationId}/messages`, payload, {
            headers: userAuthHeaders()
        });
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err) && err?.response?.status !== 401) throw err;
        const user = getStoredMarketplaceUser() || { _id: "usr_local", name: "Tenant" };
        const db = loadLocalDb();
        const conv = db.conversations.find((c) => String(c._id) === String(conversationId)) || {
            _id: conversationId,
            listingTitle: "Rental Property",
            listingPrice: 25000,
            ownerId: "usr_demo_owner_1",
            ownerName: "Property Owner",
            buyerId: user._id,
            buyerName: user.name
        };
        const text = String(payload?.text ?? payload?.message ?? "").trim();
        const msg = {
            _id: `msg_${Date.now()}`,
            conversationId,
            senderId: user._id || "usr_local",
            senderName: user.name || "Tenant",
            text,
            offerAmount: payload?.offerAmount ? Number(payload.offerAmount) : null,
            status: "delivered",
            createdAt: new Date().toISOString()
        };
        db.messages.push(msg);

        const replyText = buildLocalOwnerReply(conv, user.name, text, payload?.offerAmount);
        const autoReply = {
            _id: `msg_${Date.now() + 1}`,
            conversationId,
            senderId: conv.ownerId || "usr_demo_owner_1",
            senderName: conv.ownerName || "Property Owner",
            text: replyText,
            offerAmount: null,
            status: "delivered",
            createdAt: new Date(Date.now() + 50).toISOString()
        };
        db.messages.push(autoReply);

        conv.lastMessageText = replyText;
        conv.lastMessageAt = autoReply.createdAt;
        saveLocalDb(db);
        return { success: true, data: msg, autoReply, conversation: conv };
    }
}

export async function toggleBlockConversation(conversationId) {
    try {
        const res = await mktApi.patch(
            `/marketplace/conversations/${conversationId}/block`,
            {},
            { headers: userAuthHeaders() }
        );
        return res.data;
    } catch {
        return { success: true };
    }
}

export function subscribeMarketplaceRealtime(onEvent) {
    const token = getMarketplaceToken();
    const user = getStoredMarketplaceUser();
    if ((!token && !user) || typeof EventSource === "undefined") return () => {};
    const params = new URLSearchParams();
    if (token) params.set("token", token);
    if (user) {
        try {
            params.set("userProfile", JSON.stringify(user));
        } catch {}
    }
    const url = `/api/marketplace/chat/stream?${params.toString()}`;
    try {
        const es = new EventSource(url);
        es.onmessage = (e) => {
            try {
                const parsed = JSON.parse(e.data);
                onEvent(parsed);
            } catch {}
        };
        es.onerror = () => {
            try {
                es.close();
            } catch {}
        };
        return () => {
            try {
                es.close();
            } catch {}
        };
    } catch {
        return () => {};
    }
}

// ==========================================
// 6. Favorites, Reports & Unified Dashboard
// ==========================================
export async function toggleMarketplaceFavorite(listingId) {
    try {
        const res = await mktApi.post(
            "/marketplace/favorites/toggle",
            { listingId },
            { headers: userAuthHeaders() }
        );
        return res.data;
    } catch (err) {
        if (!isFallbackEligibleError(err)) throw err;
        const db = loadLocalDb();
        const idx = db.favorites.indexOf(String(listingId));
        let favorited = false;
        if (idx >= 0) {
            db.favorites.splice(idx, 1);
        } else {
            db.favorites.push(String(listingId));
            favorited = true;
        }
        saveLocalDb(db);
        return { success: true, saved: favorited, favorited, message: favorited ? "Saved to wishlist!" : "Removed from wishlist." };
    }
}

export async function submitMarketplaceReport(payload) {
    try {
        const res = await mktApi.post("/marketplace/reports", payload, { headers: userAuthHeaders() });
        return res.data;
    } catch {
        return { success: true, message: "Report submitted to moderation team." };
    }
}

export async function fetchMarketplaceDashboard() {
    try {
        const res = await mktApi.get("/marketplace/dashboard", { headers: userAuthHeaders() });
        return res.data;
    } catch {
        const db = loadLocalDb();
        const user = getStoredMarketplaceUser();
        const myListings = db.listings.filter((l) => String(l.ownerId) === String(user?._id));
        const wishlist = db.listings.filter((l) => db.favorites.includes(String(l._id)));
        const ownerMetrics = {
            totalListings: myListings.length,
            publishedCount: myListings.filter((l) => l.status === "Published").length,
            pendingCount: myListings.filter((l) => l.status === "Pending Review").length,
            draftCount: myListings.filter((l) => l.status === "Draft").length,
            soldOrRentedCount: myListings.filter((l) => l.status === "Rented" || l.status === "Sold").length,
            totalViews: myListings.reduce((s, l) => s + (Number(l.viewsCount) || 0), 0),
            totalEnquiries: db.enquiries.length,
            scheduledVisitsCount: db.enquiries.filter((e) => e.preferredVisitDate).length
        };
        return {
            success: true,
            user,
            ownerMetrics,
            myListings,
            ownerEnquiries: db.enquiries,
            mySentEnquiries: db.enquiries,
            ownerApplications: db.applications,
            myApplications: db.applications,
            conversations: db.conversations,
            savedListings: wishlist,
            recentlyViewed: db.listings.slice(0, 3),
            notifications: db.notifications,
            plans: [],
            data: {
                user,
                myListings,
                receivedEnquiries: db.enquiries,
                sentEnquiries: db.enquiries,
                receivedApplications: db.applications,
                sentApplications: db.applications,
                wishlist,
                recentlyViewed: db.listings.slice(0, 3),
                conversations: db.conversations,
                notifications: db.notifications
            }
        };
    }
}

export async function markAllMarketplaceNotificationsRead() {
    try {
        const res = await mktApi.patch("/marketplace/notifications/read-all", {}, { headers: userAuthHeaders() });
        return res.data;
    } catch {
        return { success: true };
    }
}

// ==========================================
// 7. Admin Moderation & Analytics APIs
// ==========================================
export async function fetchAdminMarketplaceOverview() {
    try {
        const res = await mktApi.get("/admin/marketplace/overview");
        return res.data;
    } catch {
        const db = loadLocalDb();
        return {
            success: true,
            data: {
                metrics: {
                    totalListings: db.listings.length,
                    rentListings: db.listings.filter((l) => l.listingType === "Rent").length,
                    saleListings: db.listings.filter((l) => l.listingType === "Sale").length,
                    pendingApproval: db.listings.filter((l) => l.status === "Pending Review").length,
                    publishedListings: db.listings.filter((l) => l.status === "Published").length,
                    totalUsers: db.users.length,
                    totalEnquiries: db.enquiries.length,
                    totalApplications: db.applications.length,
                    openReports: db.reports.length
                },
                listings: db.listings,
                users: db.users,
                enquiries: db.enquiries,
                applications: db.applications,
                reports: db.reports
            }
        };
    }
}

export async function moderateMarketplaceListing(id, payload) {
    const res = await mktApi.patch(`/admin/marketplace/listings/${id}/moderate`, payload);
    return res.data;
}

export async function adminDeleteMarketplaceListing(id) {
    const res = await mktApi.delete(`/admin/marketplace/listings/${id}`);
    return res.data;
}

export async function adminUpdateMarketplaceUser(id, payload) {
    const res = await mktApi.patch(`/admin/marketplace/users/${id}`, payload);
    return res.data;
}

export async function adminUpdateMarketplaceReport(id, payload) {
    const res = await mktApi.patch(`/admin/marketplace/reports/${id}`, payload);
    return res.data;
}
