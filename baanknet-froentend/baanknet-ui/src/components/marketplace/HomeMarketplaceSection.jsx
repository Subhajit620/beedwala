import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    Search,
    Key,
    Home,
    PlusCircle,
    MapPin,
    ArrowRight,
    Building2,
    BedDouble,
    Briefcase,
    MessageSquare,
    CalendarCheck
} from "lucide-react";
import {
    fetchMarketplaceSummary,
    toggleMarketplaceFavorite,
    getMarketplaceToken,
    getStoredMarketplaceUser
} from "../../services/marketplaceService";
import MarketplaceCard from "./MarketplaceCard";
import { useApp } from "../../context/AppContext";
import { formatINR } from "../../utils/formatters";

const RENT_CATEGORIES = [
    {
        id: "flats-houses",
        label: "Flats & Houses",
        subType: "Flats & Houses",
        tagline: "1/2/3 BHK Apartments, Independent Houses & Villas",
        badge: "Family & Working Professionals",
        icon: Home,
        accentBg: "from-teal-50/80 via-white to-emerald-50/40",
        accentBorder: "border-teal-200/90",
        iconBg: "bg-[#0D9488] text-white",
        match: /^(Flat|Flat \/ Apartment|Independent House|Villa)$/i
    },
    {
        id: "pg-rooms",
        label: "PG & Rooms",
        subType: "PG & Rooms",
        tagline: "Boys/Girls PG, Hostels, Single Rooms & Shared Rooms",
        badge: "Students & Solo Tenants",
        icon: BedDouble,
        accentBg: "from-sky-50/80 via-white to-cyan-50/40",
        accentBorder: "border-sky-200/90",
        iconBg: "bg-sky-600 text-white",
        match: /^(PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i
    },
    {
        id: "offices-shops",
        label: "Offices & Shops",
        subType: "Offices & Shops",
        tagline: "IT Offices, Retail Shops, Showrooms & Warehouses",
        badge: "Business & Commercial Lease",
        icon: Briefcase,
        accentBg: "from-amber-50/80 via-white to-orange-50/40",
        accentBorder: "border-amber-200/90",
        iconBg: "bg-amber-500 text-slate-950",
        match: /^(Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i
    }
];

export default function HomeMarketplaceSection() {
    const navigate = useNavigate();
    const { addToast } = useApp();
    const [summary, setSummary] = useState(null);
    const [activeCategorySubType, setActiveCategorySubType] = useState("Flats & Houses");
    const [searchCity, setSearchCity] = useState("");
    const [searchKeyword, setSearchKeyword] = useState("");
    const [savedIds, setSavedIds] = useState([]);

    useEffect(() => {
        let mounted = true;
        fetchMarketplaceSummary()
            .then((res) => {
                if (mounted && res?.success) setSummary(res);
            })
            .catch(() => {});
        return () => {
            mounted = false;
        };
    }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        params.set("listingType", "Rent");
        if (activeCategorySubType) params.set("subType", activeCategorySubType);
        if (searchCity.trim()) params.set("city", searchCity.trim());
        if (searchKeyword.trim()) params.set("q", searchKeyword.trim());
        const qs = params.toString();
        navigate(qs ? `/rent-property?${qs}` : "/rent-property");
    };

    const handleToggleSave = async (listing) => {
        if (!getMarketplaceToken() && !getStoredMarketplaceUser()) {
            navigate(`/marketplace/${listing.slug || listing._id}`);
            return;
        }
        try {
            const res = await toggleMarketplaceFavorite(listing._id);
            if (res.saved) {
                setSavedIds((prev) => [...prev, listing._id]);
            } else {
                setSavedIds((prev) => prev.filter((id) => id !== listing._id));
            }
            addToast(res.message || "Wishlist updated!", "success");
        } catch {
            addToast("Sign in to save properties to your wishlist.", "info");
        }
    };

    const handleContactOwner = (listing, action = "chat") => {
        navigate(`/marketplace/${listing.slug || listing._id}?action=${action}`);
    };

    const allRentListings = summary?.rentListings || [];

    const categorizedGroups = RENT_CATEGORIES.map((cat) => {
        const items = allRentListings.filter((item) => cat.match.test(String(item.subType || "")));
        const minRent = items.length
            ? Math.min(...items.map((i) => Number(i.monthlyRent || i.price || 0)).filter((n) => n > 0))
            : 0;
        return {
            ...cat,
            items,
            minRent
        };
    });

    const selectedGroup =
        categorizedGroups.find((g) => g.subType === activeCategorySubType) || categorizedGroups[0];

    return (
        <section className="py-12 sm:py-16 bg-gradient-to-b from-[#F0FDFA]/60 via-[#F8FAFC] to-white border-b border-teal-100/80 relative overflow-hidden">
            {/* Soft Ambient Pastel Orbs */}
            <div className="pointer-events-none absolute -top-24 right-8 h-80 w-80 rounded-full bg-teal-200/35 blur-3xl animate-orb-drift" />
            <div className="pointer-events-none absolute -bottom-24 left-1/4 h-80 w-80 rounded-full bg-sky-200/35 blur-3xl animate-float-reverse" />

            <div className="relative mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 space-y-10">
                {/* 1. Categorized Header + Quick Search Bar */}
                <div className="rounded-3xl border border-teal-200/80 bg-white/95 backdrop-blur-md p-6 sm:p-8 shadow-sm">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="max-w-2xl">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#0D9488] mb-2">
                                <Key size={12} />
                                <span>Explore by Rental Category</span>
                            </span>
                            <h2 className="text-2xl xs:text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                                Choose What You Want to <span className="mkt-gradient-text">Rent</span>
                            </h2>
                            <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                                Browse rental properties neatly organized into 3 simple categories — <strong>Flats &amp; Houses</strong>, <strong>PG &amp; Rooms</strong>, and <strong>Offices &amp; Shops</strong>.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <Link
                                to="/marketplace/post"
                                className="mkt-btn-shine inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0D9488] to-teal-500 px-4 py-3 text-xs font-black text-white shadow-sm"
                            >
                                <PlusCircle size={15} />
                                <span>Post Rental Property (FREE)</span>
                            </Link>
                            <Link
                                to="/fresh-properties"
                                className="inline-flex items-center gap-2 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 px-4 py-3 text-xs font-black text-amber-900 transition"
                            >
                                <Building2 size={15} className="text-amber-600" />
                                <span>Want to Buy Instead?</span>
                            </Link>
                        </div>
                    </div>

                    {/* 3 Interactive Rental Category Cards */}
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                        {categorizedGroups.map((cat) => {
                            const Icon = cat.icon;
                            const isSelected = activeCategorySubType === cat.subType;
                            return (
                                <div
                                    key={cat.id}
                                    onClick={() => setActiveCategorySubType(cat.subType)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            setActiveCategorySubType(cat.subType);
                                        }
                                    }}
                                    className={`group rounded-2xl border p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                                        isSelected
                                            ? "border-[#0D9488] bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/60 ring-2 ring-[#0D9488]/25 shadow-md"
                                            : `${cat.accentBorder} bg-gradient-to-br ${cat.accentBg} hover:border-[#0D9488] hover:shadow-sm`
                                    }`}
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <div className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-xs ${cat.iconBg}`}>
                                                <Icon size={20} />
                                            </div>
                                            <span className="rounded-full bg-white/90 border border-slate-200 px-2.5 py-1 text-[10px] font-black text-slate-700">
                                                {cat.items.length} {cat.items.length === 1 ? "Listing" : "Listings"}
                                            </span>
                                        </div>

                                        <span className="text-[10px] font-black uppercase tracking-wider text-[#0D9488]">
                                            {cat.badge}
                                        </span>
                                        <h3 className="text-lg font-black text-slate-900 mt-0.5">
                                            {cat.label}
                                        </h3>
                                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                            {cat.tagline}
                                        </p>
                                    </div>

                                    <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2">
                                        <span className="text-xs font-extrabold text-slate-800">
                                            {cat.minRent > 0
                                                ? `Starts ${formatINR(cat.minRent)}/mo`
                                                : "Verified Owner Listings"}
                                        </span>
                                        <Link
                                            to={`/rent-property?subType=${encodeURIComponent(cat.subType)}`}
                                            onClick={(e) => e.stopPropagation()}
                                            className="inline-flex items-center gap-1 text-xs font-black text-[#0D9488] hover:underline"
                                        >
                                            <span>Open Category</span>
                                            <ArrowRight size={13} />
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Quick Category Search Strip */}
                    <form onSubmit={handleSearch} className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-4 flex items-center rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 focus-within:border-[#0D9488] focus-within:bg-white">
                            <MapPin size={15} className="text-[#0D9488] mr-2 shrink-0" />
                            <input
                                type="text"
                                value={searchCity}
                                onChange={(e) => setSearchCity(e.target.value)}
                                placeholder="City or Locality (e.g. Salt Lake, New Town)"
                                className="w-full bg-transparent text-xs font-semibold text-slate-900 outline-none"
                            />
                        </div>
                        <div className="sm:col-span-5 flex items-center rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 focus-within:border-[#0D9488] focus-within:bg-white">
                            <Search size={15} className="text-slate-400 mr-2 shrink-0" />
                            <input
                                type="text"
                                value={searchKeyword}
                                onChange={(e) => setSearchKeyword(e.target.value)}
                                placeholder={`Search in ${activeCategorySubType || "all categories"}...`}
                                className="w-full bg-transparent text-xs font-semibold text-slate-900 outline-none"
                            />
                        </div>
                        <div className="sm:col-span-3">
                            <button
                                type="submit"
                                className="mkt-btn-shine w-full h-full flex items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 py-2.5 px-4 text-xs font-black text-white shadow-xs cursor-pointer"
                            >
                                <Search size={14} />
                                <span>Search {activeCategorySubType}</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* 2. Selected Category Listings Preview */}
                {selectedGroup && (
                    <div className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#0D9488]">
                                    Category Preview • {selectedGroup.badge}
                                </span>
                                <h3 className="text-lg sm:text-xl font-black text-slate-900">
                                    {selectedGroup.label} ({selectedGroup.items.length})
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {selectedGroup.tagline}
                                </p>
                            </div>
                            <Link
                                to={`/rent-property?subType=${encodeURIComponent(selectedGroup.subType)}`}
                                className="mkt-btn-shine inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-[#0D9488] px-4 py-2.5 text-xs font-black text-white shadow-xs"
                            >
                                <span>View All {selectedGroup.label}</span>
                                <ArrowRight size={14} />
                            </Link>
                        </div>

                        {selectedGroup.items.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {selectedGroup.items.slice(0, 3).map((item) => (
                                    <MarketplaceCard
                                        key={item._id}
                                        listing={item}
                                        isSaved={savedIds.includes(item._id)}
                                        onToggleSave={handleToggleSave}
                                        onContactOwner={handleContactOwner}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-6 text-center">
                                <p className="text-xs font-bold text-slate-600">
                                    No {selectedGroup.label} listings in quick preview right now.
                                </p>
                                <Link
                                    to={`/rent-property?subType=${encodeURIComponent(selectedGroup.subType)}`}
                                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-black text-white"
                                >
                                    <span>Open {selectedGroup.label} Directory</span>
                                    <ArrowRight size={13} />
                                </Link>
                            </div>
                        )}
                    </div>
                )}

                {/* 3. Browse by Location & How It Works */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    <div className="mkt-card-spring lg:col-span-5 rounded-3xl border border-teal-200/70 bg-gradient-to-br from-white via-teal-50/30 to-sky-50/30 p-6 flex flex-col justify-between">
                        <div>
                            <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                                <MapPin size={17} className="text-[#0D9488]" />
                                <span>Browse Rentals by Location</span>
                            </h4>
                            <p className="text-xs text-slate-500 mt-1">
                                Quick locality filter across top rental hubs.
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                {[
                                    "Kolkata",
                                    "Salt Lake",
                                    "New Town",
                                    "Rajarhat",
                                    "Howrah",
                                    "Ballygunge",
                                    "Park Street"
                                ].map((loc) => (
                                    <Link
                                        key={loc}
                                        to={`/rent-property?q=${encodeURIComponent(loc)}`}
                                        className="rounded-xl bg-white hover:bg-[#0D9488] hover:text-white border border-slate-200/90 hover:border-[#0D9488] px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5"
                                    >
                                        {loc}
                                    </Link>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-teal-100/80 flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-600">
                                Have a flat, house, PG, or office to rent?
                            </span>
                            <Link
                                to="/marketplace/post"
                                className="mkt-btn-shine inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-teal-500 px-4 py-2 text-xs font-black text-white shadow-sm"
                            >
                                <PlusCircle size={13} />
                                <span>Post Property Free</span>
                            </Link>
                        </div>
                    </div>

                    <div className="mkt-card-spring lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white p-6">
                        <h4 className="text-base font-black text-slate-900 mb-4">
                            How Bidwallah Rental Marketplace Works
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="rounded-2xl bg-gradient-to-b from-teal-50/60 to-white p-4 border border-teal-100">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-[#0D9488] mb-3 shadow-2xs">
                                    <Search size={17} />
                                </div>
                                <div className="text-xs font-black text-slate-900">1. Pick a Category</div>
                                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                    Choose Flats &amp; Houses, PG &amp; Rooms, or Offices &amp; Shops and filter by budget.
                                </p>
                            </div>

                            <div className="rounded-2xl bg-gradient-to-b from-sky-50/60 to-white p-4 border border-sky-100">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 mb-3 shadow-2xs">
                                    <MessageSquare size={17} />
                                </div>
                                <div className="text-xs font-black text-slate-900">2. Live Owner Chat</div>
                                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                    Message landlords directly in real time, make rent offers, and ask questions.
                                </p>
                            </div>

                            <div className="rounded-2xl bg-gradient-to-b from-amber-50/70 to-white p-4 border border-amber-100">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 mb-3 shadow-2xs">
                                    <CalendarCheck size={17} />
                                </div>
                                <div className="text-xs font-black text-slate-900">3. Visit &amp; Move In</div>
                                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                    Schedule an in-person property visit and submit your rental application online.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
