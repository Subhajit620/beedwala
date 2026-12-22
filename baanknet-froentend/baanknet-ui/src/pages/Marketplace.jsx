import React, { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
    Search,
    SlidersHorizontal,
    LayoutGrid,
    List,
    Map as MapIcon,
    PlusCircle,
    ShieldCheck,
    RotateCcw,
    Key,
    Home,
    UserCheck,
    MapPin,
    ChevronLeft,
    ChevronRight,
    BedDouble,
    Briefcase,
    MessageSquare,
    Sparkles,
    X
} from "lucide-react";
import {
    fetchMarketplaceListings,
    toggleMarketplaceFavorite,
    getMarketplaceToken,
    getStoredMarketplaceUser,
    getRentalCategoryFromListing
} from "../services/marketplaceService";
import MarketplaceCard from "../components/marketplace/MarketplaceCard";
import MarketplaceAuthModal from "../components/marketplace/MarketplaceAuthModal";
import MarketplaceCompareTray from "../components/marketplace/MarketplaceCompareTray";
import RentalCategoryChatModal from "../components/marketplace/RentalCategoryChatModal";
import { useApp } from "../context/AppContext";
import { formatINR } from "../utils/formatters";
import { ALL_INDIAN_STATES, getCitiesForState } from "../utils/indiaLocations";

const RENTAL_SUB_CATEGORIES = [
    {
        label: "Flats & Houses",
        value: "Flats & Houses",
        shortTag: "Family & Professionals",
        desc: "1/2/3/4 BHK Apartments, Independent Houses & Villas",
        icon: Home,
        match: /^(Flats & Houses|Flat|Flat \/ Apartment|Independent House|Villa)$/i
    },
    {
        label: "PG & Rooms",
        value: "PG & Rooms",
        shortTag: "Students & Solo Stay",
        desc: "PG Hostels, Single Rooms & Shared Accommodation",
        icon: BedDouble,
        match: /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i
    },
    {
        label: "Offices & Shops",
        value: "Offices & Shops",
        shortTag: "Business & Retail",
        desc: "Commercial Offices, Retail Shops & Showrooms",
        icon: Briefcase,
        match: /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i
    }
];

const QUICK_RENT_BUDGETS = [
    { label: "All Budgets", min: "", max: "" },
    { label: "Under ₹12,000/mo", min: "", max: "12000" },
    { label: "₹12k – ₹25k/mo", min: "12000", max: "25000" },
    { label: "₹25k – ₹50k/mo", min: "25000", max: "50000" },
    { label: "₹50,000+/mo", min: "50000", max: "" }
];

const AMENITY_FILTER_OPTIONS = [
    "Lift / Elevator",
    "Covered Car Parking",
    "24/7 Power Backup",
    "Air Conditioning",
    "Modular Kitchen",
    "24/7 Security"
];

const HERO_ROTATING_WORDS = [
    "Flats & Houses",
    "PGs & Solo Rooms",
    "Offices & Retail Shops"
];

const HERO_LIVE_TICKER = [
    "✨ 100% Verified Monthly Rentals — Grouped by Flats, PGs & Commercial Spaces",
    "💬 Instant 1-on-1 Live Category Chat Desk with Verified Property Owners",
    "⚡ Zero-Brokerage Direct Owner Options Available Across All 3 Categories"
];

export default function Marketplace({ forcedMode = "" }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { addToast } = useApp();

    const [listings, setListings] = useState([]);
    const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState("grid"); // "grid" | "list" | "map"
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const [authModalOpen, setAuthModalOpen] = useState(false);
    const [pendingCardAction, setPendingCardAction] = useState(null);
    const [savedIds, setSavedIds] = useState([]);
    const [mktUser, setMktUser] = useState(() => getStoredMarketplaceUser());
    const [chatModalState, setChatModalState] = useState({
        open: false,
        listing: null,
        categoryListings: []
    });
    const [heroWordIdx, setHeroWordIdx] = useState(0);
    const [tickerIdx, setTickerIdx] = useState(0);

    useEffect(() => {
        const wordTimer = setInterval(() => {
            setHeroWordIdx((prev) => (prev + 1) % HERO_ROTATING_WORDS.length);
        }, 3200);
        const tickerTimer = setInterval(() => {
            setTickerIdx((prev) => (prev + 1) % HERO_LIVE_TICKER.length);
        }, 4200);
        return () => {
            clearInterval(wordTimer);
            clearInterval(tickerTimer);
        };
    }, []);

    // Filter state strictly locked to "Rent"
    const [filters, setFilters] = useState(() => ({
        listingType: "Rent",
        subType: searchParams.get("subType") || "",
        q: searchParams.get("q") || "",
        state: searchParams.get("state") || "",
        city: searchParams.get("city") || "",
        minPrice: searchParams.get("minPrice") || "",
        maxPrice: searchParams.get("maxPrice") || "",
        bhk: searchParams.get("bhk") || "",
        furnishing: searchParams.get("furnishing") || "",
        postedByRole: searchParams.get("postedByRole") || "",
        verifiedOnly: searchParams.get("verifiedOnly") === "true",
        amenities: searchParams.get("amenities") ? searchParams.get("amenities").split(",").filter(Boolean) : [],
        sort: searchParams.get("sort") || "newest",
        page: Number(searchParams.get("page")) || 1
    }));

    useEffect(() => {
        const onAuthChange = () => setMktUser(getStoredMarketplaceUser());
        window.addEventListener("bw:marketplace-auth-changed", onAuthChange);
        return () => window.removeEventListener("bw:marketplace-auth-changed", onAuthChange);
    }, []);

    useEffect(() => {
        document.title = "Rent Property — Flats, Houses, PG & Offices for Rent | Bidwallah";
    }, []);

    // Sync incoming URL query changes (always keeping listingType: "Rent")
    useEffect(() => {
        const urlSubType = searchParams.get("subType") || "";
        const urlQ = searchParams.get("q") || "";
        const urlCity = searchParams.get("city") || "";
        // oxlint-disable-next-line react/set-state-in-effect -- sync search filter state when URL query params change
        setFilters((prev) => ({
            ...prev,
            listingType: "Rent",
            subType: urlSubType,
            bhk: urlSubType === "Offices & Shops" ? "" : prev.bhk,
            q: urlQ,
            city: urlCity,
            page: 1
        }));
    }, [searchParams, forcedMode]);

    const loadListings = useCallback(async () => {
        try {
            setLoading(true);
            const queryObj = {
                ...filters,
                listingType: "Rent",
                verifiedOnly: filters.verifiedOnly ? "true" : "",
                amenities: filters.amenities.join(","),
                limit: 12
            };
            Object.keys(queryObj).forEach((k) => {
                if (queryObj[k] === "" || queryObj[k] === false) delete queryObj[k];
            });

            const res = await fetchMarketplaceListings(queryObj);
            if (res?.success) {
                const rentOnly = (res.data || []).filter((item) => item.listingType !== "Sale");
                setListings(rentOnly);
                setPagination(res.pagination || { total: rentOnly.length, page: 1, limit: 12, totalPages: 1 });
            }
        } catch {
            addToast("Unable to load rental properties right now.", "error");
        } finally {
            setLoading(false);
        }
    }, [filters, addToast]);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- fetch filtered listings when filters change
        loadListings();
    }, [loadListings]);

    const updateFilter = (key, val) => {
        setFilters((prev) => {
            const next = { ...prev, [key]: val, page: key === "page" ? val : 1 };
            // Logically clear BHK filter if user switches to Commercial Offices & Shops
            if (key === "subType" && val === "Offices & Shops") {
                next.bhk = "";
            }
            return next;
        });
    };

    const toggleAmenity = (amenity) => {
        setFilters((prev) => {
            const exists = prev.amenities.includes(amenity);
            const next = exists ? prev.amenities.filter((a) => a !== amenity) : [...prev.amenities, amenity];
            return { ...prev, amenities: next, page: 1 };
        });
    };

    const resetFilters = () => {
        setSearchParams({});
        setFilters({
            listingType: "Rent",
            subType: "",
            q: "",
            state: "",
            city: "",
            minPrice: "",
            maxPrice: "",
            bhk: "",
            furnishing: "",
            postedByRole: "",
            verifiedOnly: false,
            amenities: [],
            sort: "newest",
            page: 1
        });
    };

    const handleToggleSave = async (listing) => {
        if (!getMarketplaceToken()) {
            setPendingCardAction({ listing, action: "save" });
            setAuthModalOpen(true);
            return;
        }
        try {
            const res = await toggleMarketplaceFavorite(listing._id);
            if (res.saved) {
                setSavedIds((prev) => [...prev, listing._id]);
            } else {
                setSavedIds((prev) => prev.filter((id) => id !== listing._id));
            }
            addToast(res.message, "success");
        } catch {
            setPendingCardAction({ listing, action: "save" });
            setAuthModalOpen(true);
        }
    };

    const openCategoryChatDesk = (targetListing, customCategoryListings = null) => {
        if (!targetListing) return;
        const resolvedCat = getRentalCategoryFromListing(
            targetListing.subType,
            targetListing.category,
            targetListing.title
        );
        const catObj = RENTAL_SUB_CATEGORIES.find((c) => c.value === resolvedCat);
        const sameCategoryListings =
            Array.isArray(customCategoryListings) && customCategoryListings.length > 0
                ? customCategoryListings
                : catObj
                ? listings.filter((item) => catObj.match.test(String(item.subType || "")))
                : [targetListing];

        if (!getMarketplaceToken()) {
            setPendingCardAction({
                listing: targetListing,
                action: "chat",
                categoryListings: sameCategoryListings
            });
            setAuthModalOpen(true);
            return;
        }

        setChatModalState({
            open: true,
            listing: targetListing,
            categoryListings: sameCategoryListings
        });
    };

    const handleContactOwner = (listing, action = "apply") => {
        if (action === "chat") {
            openCategoryChatDesk(listing);
            return;
        }
        if (!getMarketplaceToken()) {
            setPendingCardAction({ listing, action });
            setAuthModalOpen(true);
            return;
        }
        navigate(`/marketplace/${listing.slug || listing._id}?action=${action}`);
    };

    const applyBudgetPreset = (minP, maxP) => {
        setFilters((prev) => ({
            ...prev,
            minPrice: minP ? String(minP) : "",
            maxPrice: maxP ? String(maxP) : "",
            page: 1
        }));
    };

    const hasActiveExtraFilters = Boolean(
        filters.q ||
            filters.state ||
            filters.city ||
            filters.minPrice ||
            filters.maxPrice ||
            filters.bhk ||
            filters.furnishing ||
            filters.postedByRole ||
            filters.verifiedOnly ||
            filters.amenities.length > 0
    );

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#F8FAFC] via-teal-50/15 to-[#F8FAFC] text-slate-900 pb-16">
            {/* Top Rental Marketplace Hero */}
            <div className="mkt-aurora-bg text-slate-900 border-b border-teal-200/70 relative overflow-hidden">
                <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-teal-300/25 blur-3xl animate-orb-drift" />
                <div className="pointer-events-none absolute -bottom-20 left-1/4 h-64 w-64 rounded-full bg-amber-300/20 blur-3xl animate-float-slow" />

                <div className="relative z-10 mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-7 sm:py-9">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-2.5">
                                <div className="inline-flex items-center gap-2 rounded-full bg-white/95 border border-teal-200 px-3.5 py-1 text-xs font-black text-[#0D9488] shadow-2xs">
                                    <Key size={13} className="text-[#0D9488]" />
                                    <span>Rent Property Marketplace • Monthly Rentals Only</span>
                                </div>
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#14263D] px-3 py-1 text-[11px] font-bold text-amber-300 shadow-xs">
                                    <Sparkles size={11} className="text-amber-400 animate-spin" style={{ animationDuration: "6s" }} />
                                    <span key={tickerIdx} className="animate-ticker-fade">
                                        {HERO_LIVE_TICKER[tickerIdx]}
                                    </span>
                                </div>
                            </div>
                            <h1 className="text-2xl xs:text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
                                Find{" "}
                                <span
                                    key={filters.subType || heroWordIdx}
                                    className="animate-rotate-word mkt-gradient-text"
                                >
                                    {filters.subType || HERO_ROTATING_WORDS[heroWordIdx]}
                                </span>{" "}
                                for Rent
                            </h1>
                            <p className="mt-1 text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
                                Browse verified rental homes, PGs, and commercial spaces by category. Apply for rent, chat directly with landlords, or post your rental property for free.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <Link
                                to="/marketplace/post"
                                className="mkt-btn-shine inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0D9488] to-teal-500 px-5 py-3 text-xs sm:text-sm font-black text-white shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5"
                            >
                                <PlusCircle size={16} />
                                <span>Post Property for Rent</span>
                            </Link>

                            <Link
                                to="/marketplace/dashboard"
                                className="mkt-btn-shine inline-flex items-center gap-2 rounded-2xl bg-white/95 hover:bg-teal-50 border border-teal-200 px-4 py-3 text-xs sm:text-sm font-extrabold text-[#14263D] shadow-2xs transition-all hover:-translate-y-0.5"
                            >
                                <UserCheck size={16} className="text-[#0D9488]" />
                                <span>
                                    {mktUser
                                        ? `${mktUser.name.split(" ")[0]}'s Rental Hub`
                                        : "Tenant & Owner Dashboard"}
                                </span>
                            </Link>
                        </div>
                    </div>

                    {/* Step 1: 3 Easy Rental Category Cards with 3D Spring & Live Counts */}
                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <button
                            type="button"
                            onClick={() => updateFilter("subType", "")}
                            className={`mkt-category-card rounded-2xl p-4 text-left border cursor-pointer flex items-start gap-3 ${
                                !filters.subType
                                    ? "bg-gradient-to-br from-[#0D9488] to-teal-600 text-white border-[#0D9488] shadow-lg shadow-teal-500/20"
                                    : "bg-white/95 text-slate-800 border-slate-200 hover:border-teal-300"
                            }`}
                        >
                            <div
                                className={`mkt-cat-icon h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                                    !filters.subType ? "bg-white/20 text-white" : "bg-teal-50 text-[#0D9488]"
                                }`}
                            >
                                <LayoutGrid size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className={`text-[10px] font-black uppercase tracking-wider block ${
                                            !filters.subType ? "text-teal-100" : "text-[#0D9488]"
                                        }`}
                                    >
                                        All Categories
                                    </span>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                            !filters.subType
                                                ? "bg-white/20 text-white"
                                                : "bg-teal-50 text-[#0D9488]"
                                        }`}
                                    >
                                        {listings.length}
                                    </span>
                                </div>
                                <span className="block text-sm font-black mt-0.5">All Rental Properties</span>
                                <span
                                    className={`block text-[11px] mt-0.5 ${
                                        !filters.subType ? "text-teal-50" : "text-slate-500"
                                    }`}
                                >
                                    Grouped by Flats, PGs &amp; Offices
                                </span>
                            </div>
                        </button>

                        {RENTAL_SUB_CATEGORIES.map((cat) => {
                            const Icon = cat.icon;
                            const active = filters.subType === cat.value;
                            const catCount = listings.filter((item) =>
                                cat.match.test(String(item.subType || ""))
                            ).length;
                            return (
                                <button
                                    key={cat.value}
                                    type="button"
                                    onClick={() => updateFilter("subType", active ? "" : cat.value)}
                                    className={`mkt-category-card rounded-2xl p-4 text-left border cursor-pointer flex items-start gap-3 ${
                                        active
                                            ? "bg-gradient-to-br from-[#0D9488] to-teal-600 text-white border-[#0D9488] shadow-lg shadow-teal-500/20"
                                            : "bg-white/95 text-slate-800 border-slate-200 hover:border-teal-300"
                                    }`}
                                >
                                    <div
                                        className={`mkt-cat-icon h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                                            active ? "bg-white/20 text-white" : "bg-teal-50 text-[#0D9488]"
                                        }`}
                                    >
                                        <Icon size={18} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                            <span
                                                className={`text-[10px] font-black uppercase tracking-wider block ${
                                                    active ? "text-teal-100" : "text-[#0D9488]"
                                                }`}
                                            >
                                                {cat.shortTag}
                                            </span>
                                            {catCount > 0 && (
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                                        active
                                                            ? "bg-white/20 text-white"
                                                            : "bg-teal-50 text-[#0D9488]"
                                                    }`}
                                                >
                                                    {catCount}
                                                </span>
                                            )}
                                        </div>
                                        <span className="block text-sm font-black mt-0.5">{cat.label}</span>
                                        <span
                                            className={`block text-[11px] mt-0.5 line-clamp-1 ${
                                                active ? "text-teal-50" : "text-slate-500"
                                            }`}
                                        >
                                            {cat.desc}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Animated Category-Specific Quick Filter Bar (Appears when a Category is Selected) */}
                    {filters.subType && (
                        <div className="mt-3 animate-slide-up rounded-2xl bg-white/95 border border-teal-200 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-black uppercase tracking-wider text-[#0D9488] mr-1">
                                    {filters.subType} Quick Tune:
                                </span>
                                {filters.subType === "Flats & Houses" &&
                                    ["1", "2", "3"].map((bhkVal) => (
                                        <button
                                            key={bhkVal}
                                            type="button"
                                            onClick={() =>
                                                updateFilter("bhk", filters.bhk === bhkVal ? "" : bhkVal)
                                            }
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                                filters.bhk === bhkVal
                                                    ? "bg-[#14263D] text-amber-400 border-[#14263D]"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                            }`}
                                        >
                                            {bhkVal} BHK Flat/House
                                        </button>
                                    ))}
                                {filters.subType === "PG & Rooms" && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => applyBudgetPreset("", "12000")}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                                filters.maxPrice === "12000"
                                                    ? "bg-[#14263D] text-amber-400 border-[#14263D]"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                            }`}
                                        >
                                            Student Budget (&lt; ₹12k/mo)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleAmenity("24/7 Power Backup")}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                                filters.amenities.includes("24/7 Power Backup")
                                                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                            }`}
                                        >
                                            24/7 Power Backup
                                        </button>
                                    </>
                                )}
                                {filters.subType === "Offices & Shops" && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => toggleAmenity("24/7 Power Backup")}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                                filters.amenities.includes("24/7 Power Backup")
                                                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                            }`}
                                        >
                                            Commercial Power Backup
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleAmenity("Covered Car Parking")}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                                filters.amenities.includes("Covered Car Parking")
                                                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                            }`}
                                        >
                                            Client &amp; Staff Parking
                                        </button>
                                    </>
                                )}
                            </div>
                            {listings.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => openCategoryChatDesk(listings[0], listings)}
                                    className="mkt-btn-shine inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#14263D] to-[#0D9488] px-3 py-1.5 text-[11px] font-black text-white shadow-xs cursor-pointer"
                                >
                                    <MessageSquare size={12} className="text-amber-300" />
                                    <span>Open {filters.subType} Chat Desk</span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* Step 2: Clean Search & Monthly Rent Filter Bar */}
                    <div className="mt-4 mkt-glass-surface rounded-2xl p-3 shadow-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-5 relative">
                                <Search
                                    size={16}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    type="text"
                                    value={filters.q}
                                    onChange={(e) => updateFilter("q", e.target.value)}
                                    placeholder="Search by locality, landmark, or project (e.g. Salt Lake, Andheri, Whitefield)..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-8 py-2.5 text-xs sm:text-sm font-medium text-slate-900 outline-none focus:border-[#0D9488] focus:bg-white"
                                />
                                {filters.q && (
                                    <button
                                        type="button"
                                        onClick={() => updateFilter("q", "")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <select
                                    value={filters.state}
                                    onChange={(e) => {
                                        const nextState = e.target.value;
                                        setFilters((prev) => ({
                                            ...prev,
                                            state: nextState,
                                            city: "",
                                            page: 1
                                        }));
                                    }}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-[#0D9488]"
                                >
                                    <option value="">All States</option>
                                    {ALL_INDIAN_STATES.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-2">
                                <select
                                    value={filters.city}
                                    onChange={(e) => updateFilter("city", e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-[#0D9488]"
                                >
                                    <option value="">All Cities</option>
                                    {getCitiesForState(filters.state).map((cityName) => (
                                        <option key={cityName} value={cityName}>
                                            {cityName}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-3 flex gap-2">
                                <button
                                    type="button"
                                    onClick={loadListings}
                                    className="mkt-btn-shine flex-1 rounded-xl bg-gradient-to-r from-[#0D9488] to-teal-500 px-4 py-2.5 text-xs sm:text-sm font-black text-white shadow-xs transition cursor-pointer"
                                >
                                    Search Rentals
                                </button>
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    title="Reset all filters"
                                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 transition cursor-pointer"
                                >
                                    <RotateCcw size={14} />
                                    <span className="hidden xl:inline">Reset</span>
                                </button>
                            </div>
                        </div>

                        {/* Quick Monthly Rent Pills */}
                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">
                                    Monthly Rent:
                                </span>
                                {QUICK_RENT_BUDGETS.map((b) => {
                                    const isActive =
                                        String(filters.minPrice) === b.min && String(filters.maxPrice) === b.max;
                                    return (
                                        <button
                                            key={b.label}
                                            type="button"
                                            onClick={() => applyBudgetPreset(b.min, b.max)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                                isActive
                                                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                                                    : "bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-300"
                                            }`}
                                        >
                                            {b.label}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateFilter(
                                            "furnishing",
                                            filters.furnishing === "Furnished" ? "" : "Furnished"
                                        )
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                        filters.furnishing === "Furnished"
                                            ? "bg-teal-600 text-white border-teal-600"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-300"
                                    }`}
                                >
                                    Fully Furnished
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateFilter(
                                            "postedByRole",
                                            filters.postedByRole === "Owner" ? "" : "Owner"
                                        )
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                        filters.postedByRole === "Owner"
                                            ? "bg-emerald-600 text-white border-emerald-600"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300"
                                    }`}
                                >
                                    Direct Owner (₹0 Brokerage)
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content Grid */}
            <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-6">
                <div className="flex flex-col lg:flex-row gap-6 items-start">
                    {/* Mobile Filter Drawer Button */}
                    <div className="w-full flex items-center justify-between lg:hidden bg-white p-3 rounded-2xl border border-slate-200">
                        <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#14263D] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                            <SlidersHorizontal size={14} className="text-amber-400" />
                            <span>{mobileFiltersOpen ? "Hide Filters" : "Filter Rentals"}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                            {["grid", "list", "map"].map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => setViewMode(m)}
                                    className={`p-2 rounded-lg border text-xs font-bold cursor-pointer ${
                                        viewMode === m
                                            ? "bg-[#0D9488] text-white border-[#0D9488]"
                                            : "bg-slate-50 text-slate-600 border-slate-200"
                                    }`}
                                >
                                    {m === "grid" ? (
                                        <LayoutGrid size={14} />
                                    ) : m === "list" ? (
                                        <List size={14} />
                                    ) : (
                                        <MapIcon size={14} />
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Left Filter Sidebar */}
                    <aside
                        className={`w-full lg:w-72 shrink-0 rounded-3xl border border-teal-200/70 bg-white p-5 shadow-xs space-y-5 ${
                            mobileFiltersOpen ? "block" : "hidden lg:block"
                        }`}
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <SlidersHorizontal size={15} className="text-[#0D9488]" />
                                <h2 className="text-sm font-black text-[#14263D]">Rental Filters</h2>
                            </div>
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                            >
                                Clear All
                            </button>
                        </div>

                        {/* 1. Rental Property Type */}
                        <div>
                            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                                1. Property Category
                            </label>
                            <div className="space-y-1.5">
                                <button
                                    type="button"
                                    onClick={() => updateFilter("subType", "")}
                                    className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold border transition cursor-pointer ${
                                        !filters.subType
                                            ? "bg-teal-50 border-[#0D9488] text-[#0D9488]"
                                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                                    }`}
                                >
                                    <span>All Rental Categories</span>
                                </button>
                                {RENTAL_SUB_CATEGORIES.map((st) => {
                                    const active = filters.subType === st.value;
                                    return (
                                        <button
                                            key={st.value}
                                            type="button"
                                            onClick={() => updateFilter("subType", active ? "" : st.value)}
                                            className={`w-full text-left rounded-xl px-3 py-2 border transition cursor-pointer ${
                                                active
                                                    ? "bg-teal-50 border-[#0D9488] text-[#0D9488]"
                                                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                                            }`}
                                        >
                                            <div className="text-xs font-black">{st.label}</div>
                                            <div className="text-[10px] text-slate-500">{st.desc}</div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 2. Monthly Rent Range */}
                        <div>
                            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                                2. Monthly Rent (₹ / month)
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="number"
                                    value={filters.minPrice}
                                    onChange={(e) => updateFilter("minPrice", e.target.value)}
                                    placeholder="Min ₹"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                />
                                <input
                                    type="number"
                                    value={filters.maxPrice}
                                    onChange={(e) => updateFilter("maxPrice", e.target.value)}
                                    placeholder="Max ₹"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                />
                            </div>
                        </div>

                        {/* 3. BHK Configuration — Hidden for Commercial Offices & Shops */}
                        {filters.subType !== "Offices & Shops" && (
                            <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                                    3. Bedrooms (BHK)
                                </label>
                                <div className="grid grid-cols-5 gap-1.5">
                                    {[
                                        { label: "Any", val: "" },
                                        { label: "1", val: "1" },
                                        { label: "2", val: "2" },
                                        { label: "3", val: "3" },
                                        { label: "4+", val: "4" }
                                    ].map((b) => (
                                        <button
                                            key={b.label}
                                            type="button"
                                            onClick={() => updateFilter("bhk", b.val)}
                                            className={`rounded-xl py-2 text-xs font-black border transition cursor-pointer ${
                                                String(filters.bhk) === b.val
                                                    ? "bg-[#14263D] text-amber-400 border-[#14263D]"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                            }`}
                                        >
                                            {b.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 4. Furnishing Status */}
                        <div>
                            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                                Furnishing Status
                            </label>
                            <select
                                value={filters.furnishing}
                                onChange={(e) => updateFilter("furnishing", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                            >
                                <option value="">All Furnishing Types</option>
                                <option value="Furnished">Fully Furnished</option>
                                <option value="Semi-Furnished">Semi-Furnished</option>
                                <option value="Unfurnished">Unfurnished</option>
                            </select>
                        </div>

                        {/* 5. Posted By (Direct Owner vs Agent) */}
                        <div>
                            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                                Listed By
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {[
                                    { label: "All", val: "" },
                                    { label: "Owner", val: "Owner" },
                                    { label: "Agent", val: "Agent" }
                                ].map((r) => (
                                    <button
                                        key={r.label}
                                        type="button"
                                        onClick={() => updateFilter("postedByRole", r.val)}
                                        className={`rounded-xl py-2 text-xs font-bold border transition cursor-pointer ${
                                            filters.postedByRole === r.val
                                                ? "bg-[#0D9488] text-white border-[#0D9488]"
                                                : "bg-slate-50 text-slate-700 border-slate-200"
                                        }`}
                                    >
                                        {r.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 6. Essential Amenities */}
                        <div>
                            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                                Amenities
                            </label>
                            <div className="space-y-1.5">
                                {AMENITY_FILTER_OPTIONS.map((am) => (
                                    <label
                                        key={am}
                                        className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={filters.amenities.includes(am)}
                                            onChange={() => toggleAmenity(am)}
                                            className="h-3.5 w-3.5 rounded accent-[#0D9488]"
                                        />
                                        <span>{am}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Verified Only Toggle */}
                        <label className="flex items-center justify-between rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3 cursor-pointer">
                            <span className="flex items-center gap-1.5 text-xs font-black text-emerald-900">
                                <ShieldCheck size={15} className="text-emerald-600" />
                                <span>Verified Rentals Only</span>
                            </span>
                            <input
                                type="checkbox"
                                checked={filters.verifiedOnly}
                                onChange={(e) => updateFilter("verifiedOnly", e.target.checked)}
                                className="h-4 w-4 accent-emerald-600"
                            />
                        </label>
                    </aside>

                    {/* Right Listings Area */}
                    <div className="flex-1 min-w-0 space-y-5">
                        {/* Sorting & View Switcher Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/70 bg-white px-4 py-3 shadow-2xs">
                            <div className="text-xs sm:text-sm font-bold text-slate-700 flex flex-wrap items-center gap-2">
                                <span>
                                    Showing <strong className="font-black text-[#14263D]">{listings.length}</strong>{" "}
                                    {filters.subType ? filters.subType : "Rental Properties"}
                                    {filters.city ? ` in ${filters.city}` : ""}
                                </span>
                                {listings.length > 0 && filters.subType && (
                                    <button
                                        type="button"
                                        onClick={() => openCategoryChatDesk(listings[0], listings)}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 border border-teal-200 px-2.5 py-1 text-[11px] font-black text-[#0D9488] hover:bg-teal-100 cursor-pointer"
                                    >
                                        <MessageSquare size={12} />
                                        <span>Message {filters.subType} Owners</span>
                                    </button>
                                )}
                                {(filters.subType || hasActiveExtraFilters) && (
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                                    >
                                        <X size={12} /> Show All Rentals
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-2.5">
                                <select
                                    value={filters.sort}
                                    onChange={(e) => updateFilter("sort", e.target.value)}
                                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-[#0D9488]"
                                >
                                    <option value="newest">Sort: Most Recent</option>
                                    <option value="price_asc">Rent: Low to High</option>
                                    <option value="price_desc">Rent: High to Low</option>
                                    <option value="relevant">Most Relevant / Verified</option>
                                </select>

                                <div className="hidden lg:flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                                    {[
                                        { id: "grid", label: "Grid", icon: LayoutGrid },
                                        { id: "list", label: "List", icon: List },
                                        { id: "map", label: "Map", icon: MapIcon }
                                    ].map((item) => {
                                        const Icon = item.icon;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setViewMode(item.id)}
                                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                    viewMode === item.id
                                                        ? "bg-[#14263D] text-amber-400 shadow-xs"
                                                        : "text-slate-600 hover:text-slate-900"
                                                }`}
                                            >
                                                <Icon size={13} />
                                                <span>{item.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Listings Display */}
                        {loading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                {[1, 2, 3, 4, 5, 6].map((n) => (
                                    <div
                                        key={n}
                                        className="h-96 rounded-3xl border border-slate-200 bg-white p-4 animate-pulse flex flex-col justify-between"
                                    >
                                        <div className="h-44 rounded-2xl bg-slate-200" />
                                        <div className="space-y-2">
                                            <div className="h-5 w-2/3 rounded bg-slate-200" />
                                            <div className="h-4 w-full rounded bg-slate-200" />
                                            <div className="h-4 w-1/2 rounded bg-slate-200" />
                                        </div>
                                        <div className="h-9 rounded-xl bg-slate-200" />
                                    </div>
                                ))}
                            </div>
                        ) : listings.length === 0 ? (
                            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-[#0D9488] mb-3">
                                    <Search size={24} />
                                </div>
                                <h3 className="text-lg font-black text-[#14263D]">
                                    No Matching Rental Properties Found
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mt-1">
                                    Try clearing your rent budget or BHK filter, or switch to All Rental Categories.
                                </p>
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-5 py-2.5 text-xs font-black text-white cursor-pointer"
                                >
                                    <RotateCcw size={13} /> Reset Rental Filters
                                </button>
                            </div>
                        ) : viewMode === "map" ? (
                            <div className="space-y-5">
                                <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                                    <div className="bg-[#14263D] px-5 py-3 text-white flex items-center justify-between text-xs font-bold">
                                        <span className="flex items-center gap-2">
                                            <MapPin size={14} className="text-amber-400" />
                                            <span>
                                                Interactive Rental Map — Showing {listings.length} Properties for Rent
                                            </span>
                                        </span>
                                        <span className="text-amber-300">Click any property card below to inspect</span>
                                    </div>
                                    <div className="grid grid-cols-1 lg:grid-cols-12">
                                        <div className="lg:col-span-7 h-[380px] sm:h-[460px] bg-slate-100">
                                            <iframe
                                                title="Bidwallah Rental Property Map"
                                                width="100%"
                                                height="100%"
                                                style={{ border: 0 }}
                                                loading="lazy"
                                                src={`https://www.openstreetmap.org/export/embed.html?bbox=88.25%2C22.45%2C88.50%2C22.68&layer=mapnik&marker=${
                                                    listings[0]?.latitude || 22.5726
                                                }%2C${listings[0]?.longitude || 88.3639}`}
                                            />
                                        </div>
                                        <div className="lg:col-span-5 max-h-[460px] overflow-y-auto divide-y divide-slate-100 p-3 space-y-2.5">
                                            {listings.map((item) => (
                                                <Link
                                                    key={item._id}
                                                    to={`/marketplace/${item.slug || item._id}`}
                                                    className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-slate-50 transition border border-transparent hover:border-slate-200"
                                                >
                                                    <img
                                                        src={item.coverPhoto || "/properties/residential-flat.jpg"}
                                                        alt={item.title}
                                                        className="h-16 w-20 rounded-xl object-cover shrink-0"
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <span className="text-[10px] font-black uppercase text-[#0D9488]">
                                                            {formatINR(item.monthlyRent || item.price)}/mo •{" "}
                                                            {item.subType}
                                                        </span>
                                                        <h4 className="text-xs font-extrabold text-[#14263D] truncate">
                                                            {item.title}
                                                        </h4>
                                                        <p className="text-[11px] text-slate-500 truncate">
                                                            {item.locality}, {item.city}
                                                        </p>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : !filters.subType && !hasActiveExtraFilters ? (
                            /* Default Categorized View: 1. Flats & Houses, 2. PG & Rooms, 3. Offices & Shops */
                            <div className="space-y-8">
                                {RENTAL_SUB_CATEGORIES.map((cat) => {
                                    const Icon = cat.icon;
                                    const catListings = listings.filter((item) =>
                                        cat.match.test(String(item.subType || ""))
                                    );
                                    if (catListings.length === 0) return null;
                                    return (
                                        <div
                                            key={cat.value}
                                            className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50/35 via-white to-emerald-50/20 p-5 sm:p-6 shadow-xs space-y-5"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-100 pb-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-11 w-11 rounded-2xl bg-teal-50 border border-teal-200 text-[#0D9488] flex items-center justify-center shrink-0">
                                                        <Icon size={20} />
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-black uppercase tracking-wider text-[#0D9488]">
                                                            {cat.shortTag} • {cat.desc}
                                                        </span>
                                                        <h3 className="text-lg sm:text-xl font-black text-slate-900">
                                                            {cat.label} ({catListings.length})
                                                        </h3>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openCategoryChatDesk(catListings[0], catListings)}
                                                        className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-teal-50 border border-teal-200 px-3.5 py-2 text-xs font-black text-[#14263D] shadow-2xs transition cursor-pointer"
                                                    >
                                                        <MessageSquare size={14} className="text-[#0D9488]" />
                                                        <span>Chat with {cat.label} Owners</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => updateFilter("subType", cat.value)}
                                                        className="mkt-btn-shine inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
                                                    >
                                                        <span>View All {cat.label}</span>
                                                        <ChevronRight size={14} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div
                                                className={
                                                    viewMode === "list"
                                                        ? "space-y-4"
                                                        : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
                                                }
                                            >
                                                {catListings.map((item, idx) => (
                                                    <MarketplaceCard
                                                        key={item._id}
                                                        listing={item}
                                                        index={idx}
                                                        viewMode={viewMode}
                                                        isSaved={savedIds.includes(item._id)}
                                                        onToggleSave={handleToggleSave}
                                                        onContactOwner={handleContactOwner}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div
                                className={
                                    viewMode === "list"
                                        ? "space-y-4"
                                        : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
                                }
                            >
                                {listings.map((item, idx) => (
                                    <MarketplaceCard
                                        key={item._id}
                                        listing={item}
                                        index={idx}
                                        viewMode={viewMode}
                                        isSaved={savedIds.includes(item._id)}
                                        onToggleSave={handleToggleSave}
                                        onContactOwner={handleContactOwner}
                                    />
                                ))}
                            </div>
                        )}

                        {/* Pagination */}
                        {pagination.totalPages > 1 && (
                            <div className="pt-6 flex items-center justify-center gap-2">
                                <button
                                    type="button"
                                    disabled={pagination.page <= 1}
                                    onClick={() => updateFilter("page", pagination.page - 1)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                                >
                                    <ChevronLeft size={14} /> Prev
                                </button>
                                <span className="text-xs font-bold text-slate-600 px-3">
                                    Page {pagination.page} of {pagination.totalPages}
                                </span>
                                <button
                                    type="button"
                                    disabled={pagination.page >= pagination.totalPages}
                                    onClick={() => updateFilter("page", pagination.page + 1)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                                >
                                    Next <ChevronRight size={14} />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <MarketplaceAuthModal
                isOpen={authModalOpen}
                onClose={() => {
                    setAuthModalOpen(false);
                    setPendingCardAction(null);
                }}
                onSuccess={async (u) => {
                    setMktUser(u);
                    if (pendingCardAction?.listing) {
                        const { listing, action, categoryListings } = pendingCardAction;
                        setPendingCardAction(null);
                        if (action === "save") {
                            try {
                                const res = await toggleMarketplaceFavorite(listing._id);
                                if (res.saved) {
                                    setSavedIds((prev) => [...prev, listing._id]);
                                }
                                addToast(res.message || "Saved to your wishlist!", "success");
                            } catch {}
                        } else if (action === "chat") {
                            setChatModalState({
                                open: true,
                                listing,
                                categoryListings: categoryListings || [listing]
                            });
                        } else {
                            navigate(`/marketplace/${listing.slug || listing._id}?action=${action || "apply"}`);
                        }
                    }
                }}
            />

            <RentalCategoryChatModal
                isOpen={chatModalState.open}
                onClose={() => setChatModalState((prev) => ({ ...prev, open: false }))}
                listing={chatModalState.listing}
                categoryListings={chatModalState.categoryListings}
                onSelectListing={(nextListing) =>
                    setChatModalState((prev) => ({ ...prev, listing: nextListing }))
                }
            />

            <MarketplaceCompareTray />
        </div>
    );
}
