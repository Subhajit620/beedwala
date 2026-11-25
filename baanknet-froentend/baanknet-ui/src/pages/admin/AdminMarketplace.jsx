import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import {
    Building2,
    ShieldCheck,
    AlertTriangle,
    CheckCircle2,
    XCircle,
    Sparkles,
    Users,
    Flag,
    BarChart3,
    Search,
    RefreshCw,
    Trash2,
    ExternalLink,
    Ban,
    MapPin,
    MessageSquare,
    Key,
    FileCheck2,
    Calendar,
    Phone,
    Home,
    BedDouble,
    Briefcase,
    Eye,
    Plus
} from "lucide-react";
import {
    fetchAdminMarketplaceOverview,
    moderateMarketplaceListing,
    adminDeleteMarketplaceListing,
    adminUpdateMarketplaceUser,
    adminUpdateMarketplaceReport,
    formatInrPrice
} from "../../services/marketplaceService";

const RENTAL_CATEGORY_FILTERS = [
    {
        label: "All Categories",
        value: "All",
        icon: Building2
    },
    {
        label: "Flats & Houses",
        value: "Flats & Houses",
        icon: Home,
        match: /^(Flats & Houses|Flat|Flat \/ Apartment|Independent House|Villa)$/i
    },
    {
        label: "PG & Rooms",
        value: "PG & Rooms",
        icon: BedDouble,
        match: /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i
    },
    {
        label: "Offices & Shops",
        value: "Offices & Shops",
        icon: Briefcase,
        match: /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i
    }
];

function getFriendlyRentalCategory(subType = "", category = "") {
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
}

export default function AdminMarketplace() {
    const [activeTab, setActiveTab] = useState("listings");
    const [statusFilter, setStatusFilter] = useState("All");
    const [categoryFilter, setCategoryFilter] = useState("All");
    const [userRoleFilter, setUserRoleFilter] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState("");

    const [data, setData] = useState({
        stats: {
            totalListings: 0,
            publishedCount: 0,
            pendingCount: 0,
            rejectedCount: 0,
            flaggedListingsCount: 0,
            rentListingsCount: 0,
            saleListingsCount: 0,
            totalUsers: 0,
            totalEnquiries: 0,
            totalApplications: 0,
            openReportsCount: 0
        },
        listings: [],
        users: [],
        reports: [],
        enquiries: [],
        applications: []
    });

    const showToast = (msg) => {
        setNotice(msg);
        setTimeout(() => setNotice(""), 4000);
    };

    const loadOverview = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetchAdminMarketplaceOverview();
            const rentOnlyListings = (res.listings || []).filter((item) => item.listingType !== "Sale");
            setData({
                stats: res.stats || {},
                listings: rentOnlyListings,
                users: res.users || [],
                reports: res.reports || [],
                enquiries: res.enquiries || [],
                applications: res.applications || []
            });
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Failed to load rental admin data.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- fetch overview on mount
        loadOverview();
    }, [loadOverview]);

    const filteredListings = useMemo(() => {
        return data.listings.filter((item) => {
            if (statusFilter === "Flagged") {
                if (!Array.isArray(item.fraudFlags) || item.fraudFlags.length === 0) return false;
            } else if (statusFilter !== "All" && item.status !== statusFilter) {
                return false;
            }
            if (categoryFilter !== "All") {
                const friendly = getFriendlyRentalCategory(item.subType, item.category);
                if (friendly !== categoryFilter) return false;
            }
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const hay = `${item.title || ""} ${item.city || ""} ${item.locality || ""} ${item.ownerName || ""} ${
                    item.listingCode || ""
                } ${item.subType || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [data.listings, statusFilter, categoryFilter, searchQuery]);

    const filteredUsers = useMemo(() => {
        return data.users.filter((u) => {
            if (userRoleFilter !== "All" && u.role !== userRoleFilter) return false;
            if (searchQuery.trim() && activeTab === "users") {
                const q = searchQuery.toLowerCase();
                const hay = `${u.name || ""} ${u.email || ""} ${u.phone || ""} ${u.city || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [data.users, userRoleFilter, searchQuery, activeTab]);

    const citySummary = useMemo(() => {
        const counts = {};
        data.listings.forEach((l) => {
            const c = l.city || "Other";
            counts[c] = (counts[c] || 0) + 1;
        });
        return Object.entries(counts)
            .map(([city, count]) => ({ city, count }))
            .sort((a, b) => b.count - a.count);
    }, [data.listings]);

    const categorySummary = useMemo(() => {
        const counts = {
            "Flats & Houses": 0,
            "PG & Rooms": 0,
            "Offices & Shops": 0
        };
        data.listings.forEach((l) => {
            const friendly = getFriendlyRentalCategory(l.subType, l.category);
            counts[friendly] = (counts[friendly] || 0) + 1;
        });
        return Object.entries(counts).map(([category, count]) => ({ category, count }));
    }, [data.listings]);

    const pendingListings = useMemo(
        () => data.listings.filter((l) => l.status === "Pending Review"),
        [data.listings]
    );

    const handleModerateListing = async (listingId, payload, message) => {
        try {
            await moderateMarketplaceListing(listingId, payload);
            showToast(message || "Rental listing updated.");
            loadOverview();
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Moderation action failed.");
        }
    };

    const handleApproveAllPending = async () => {
        if (pendingListings.length === 0) return;
        try {
            for (const item of pendingListings) {
                await moderateMarketplaceListing(item._id, { status: "Published", isVerified: true });
            }
            showToast(`Approved & published ${pendingListings.length} pending rental listing(s)!`);
            loadOverview();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to approve all pending listings.");
        }
    };

    const handleDeleteListing = async (listingId) => {
        try {
            await adminDeleteMarketplaceListing(listingId);
            showToast("Rental listing permanently removed.");
            loadOverview();
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Failed to delete listing.");
        }
    };

    const handleUpdateUser = async (userId, payload, message) => {
        try {
            await adminUpdateMarketplaceUser(userId, payload);
            showToast(message || "User updated.");
            loadOverview();
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "User update failed.");
        }
    };

    const handleResolveReport = async (reportId, payload) => {
        try {
            await adminUpdateMarketplaceReport(reportId, payload);
            showToast("Report moderated and logged.");
            loadOverview();
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Could not update report.");
        }
    };

    const totalRentCount = data.listings.length;
    const publishedRentCount = data.listings.filter((l) => l.status === "Published").length;
    const pendingRentCount = pendingListings.length;
    const rentedCount = data.listings.filter((l) => l.status === "Rented").length;
    const flaggedCount = data.listings.filter(
        (l) => Array.isArray(l.fraudFlags) && l.fraudFlags.length > 0
    ).length;

    return (
        <div className="space-y-6 pb-8">
            {/* Top Enterprise Header */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-md p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-rose-600 text-white shadow-sm shrink-0">
                        <Key size={20} />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900">
                                Rental Property Marketplace — Admin Console
                            </h1>
                            <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-bold text-teal-700">
                                Monthly Rentals Only
                            </span>
                            {pendingRentCount > 0 && (
                                <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
                                    {pendingRentCount} Waiting for Approval
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-zinc-500 mt-1">
                            Moderate Flats &amp; Houses, PG &amp; Rooms, and Offices &amp; Shops posted for rent. Approve listings, verify landlords, track tenant applications, and handle safety reports.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {pendingRentCount > 0 && (
                        <button
                            type="button"
                            onClick={handleApproveAllPending}
                            className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 text-xs font-bold text-white shadow-2xs transition cursor-pointer"
                        >
                            <CheckCircle2 size={14} />
                            <span>Approve All Pending ({pendingRentCount})</span>
                        </button>
                    )}

                    <Link
                        to="/rent-property"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-700 transition shadow-2xs"
                    >
                        <span>Open Public Rent Page</span>
                        <ExternalLink size={13} className="text-zinc-400" />
                    </Link>

                    <Link
                        to="/marketplace/post"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 text-xs font-semibold text-white shadow-2xs transition"
                    >
                        <Plus size={14} />
                        <span>Post Rental Property</span>
                    </Link>

                    <button
                        type="button"
                        onClick={loadOverview}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 text-xs font-semibold text-zinc-700 transition cursor-pointer"
                    >
                        <RefreshCw size={13} className={loading ? "animate-spin text-red-600" : "text-zinc-500"} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {notice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center justify-between shadow-2xs">
                    <span className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                        <span>{notice}</span>
                    </span>
                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* 6 Interactive Pastel Glassmorphic KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                <button
                    type="button"
                    onClick={() => {
                        setActiveTab("listings");
                        setStatusFilter("All");
                    }}
                    className="text-left rounded-xl border border-zinc-200/80 bg-white/85 backdrop-blur-md p-4 hover:border-zinc-400 transition shadow-2xs cursor-pointer"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
                        <span>Total Rentals</span>
                        <Building2 size={15} className="text-zinc-400" />
                    </div>
                    <div className="text-2xl font-bold text-zinc-900 mt-1.5 tabular-nums">{totalRentCount}</div>
                    <p className="text-[11px] text-zinc-500 mt-1">{rentedCount} marked Rented</p>
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setActiveTab("listings");
                        setStatusFilter("Pending Review");
                    }}
                    className="text-left rounded-xl border border-amber-200/90 bg-gradient-to-br from-amber-50/70 via-white to-white p-4 hover:border-amber-400 transition shadow-2xs cursor-pointer"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                        <span>Pending Review</span>
                        <AlertTriangle size={15} className="text-amber-600" />
                    </div>
                    <div className="text-2xl font-bold text-amber-900 mt-1.5 tabular-nums">{pendingRentCount}</div>
                    <p className="text-[11px] font-medium text-amber-700 mt-1">Click to review queue →</p>
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setActiveTab("listings");
                        setStatusFilter("Published");
                    }}
                    className="text-left rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 via-white to-white p-4 hover:border-emerald-400 transition shadow-2xs cursor-pointer"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                        <span>Published Live</span>
                        <CheckCircle2 size={15} className="text-emerald-600" />
                    </div>
                    <div className="text-2xl font-bold text-emerald-900 mt-1.5 tabular-nums">{publishedRentCount}</div>
                    <p className="text-[11px] text-emerald-700 mt-1">Visible on Rent page</p>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("applications")}
                    className="text-left rounded-xl border border-teal-200/80 bg-gradient-to-br from-teal-50/60 via-white to-white p-4 hover:border-teal-400 transition shadow-2xs cursor-pointer"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-teal-800">
                        <span>Applications</span>
                        <FileCheck2 size={15} className="text-teal-600" />
                    </div>
                    <div className="text-2xl font-bold text-teal-900 mt-1.5 tabular-nums">
                        {data.applications.length}
                    </div>
                    <p className="text-[11px] text-teal-700 mt-1">{data.enquiries.length} direct enquiries</p>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("users")}
                    className="text-left rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/50 via-white to-white p-4 hover:border-indigo-400 transition shadow-2xs cursor-pointer"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-indigo-800">
                        <span>Users &amp; Owners</span>
                        <Users size={15} className="text-indigo-600" />
                    </div>
                    <div className="text-2xl font-bold text-indigo-900 mt-1.5 tabular-nums">{data.users.length}</div>
                    <p className="text-[11px] text-indigo-700 mt-1">Tenants, Owners &amp; Agents</p>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("reports")}
                    className="text-left rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50/60 via-white to-white p-4 hover:border-rose-400 transition shadow-2xs cursor-pointer"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-rose-800">
                        <span>Safety &amp; Alerts</span>
                        <Flag size={15} className="text-rose-600" />
                    </div>
                    <div className="text-2xl font-bold text-rose-900 mt-1.5 tabular-nums">
                        {(data.stats.openReportsCount || 0) + flaggedCount}
                    </div>
                    <p className="text-[11px] text-rose-700 mt-1">
                        {flaggedCount} flagged · {data.stats.openReportsCount || 0} reports
                    </p>
                </button>
            </div>

            {/* Clean Light Workspace Navigation Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-zinc-200 pb-2.5">
                {[
                    {
                        id: "listings",
                        label: "Rental Listings & Approvals",
                        count: filteredListings.length,
                        icon: Building2
                    },
                    {
                        id: "applications",
                        label: "Tenant Rental Applications",
                        count: data.applications.length,
                        icon: FileCheck2
                    },
                    {
                        id: "enquiries",
                        label: "Enquiries & Visit Requests",
                        count: data.enquiries.length,
                        icon: Calendar
                    },
                    {
                        id: "users",
                        label: "Landlords, Agents & Tenants",
                        count: data.users.length,
                        icon: Users
                    },
                    {
                        id: "reports",
                        label: "Safety Reports & Analytics",
                        count: data.reports.length,
                        icon: BarChart3
                    }
                ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                                active
                                    ? "bg-red-600 text-white shadow-xs"
                                    : "bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 border border-zinc-200/80"
                            }`}
                        >
                            <Icon size={15} />
                            <span>{tab.label}</span>
                            <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                                    active ? "bg-white text-red-700" : "bg-zinc-100 text-zinc-700"
                                }`}
                            >
                                {tab.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: RENTAL LISTINGS & APPROVALS */}
            {activeTab === "listings" && (
                <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs space-y-5">
                    {/* Category + Status + Search Filter Bar */}
                    <div className="space-y-3 border-b border-zinc-100 pb-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            {/* 3 Rental Category Pills */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                                    Category:
                                </span>
                                {RENTAL_CATEGORY_FILTERS.map((cat) => {
                                    const Icon = cat.icon;
                                    const active = categoryFilter === cat.value;
                                    return (
                                        <button
                                            key={cat.value}
                                            type="button"
                                            onClick={() => setCategoryFilter(cat.value)}
                                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                                                active
                                                    ? "bg-teal-600 text-white border-teal-600 shadow-2xs"
                                                    : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100"
                                            }`}
                                        >
                                            <Icon size={13} />
                                            <span>{cat.label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Search Input */}
                            <div className="relative w-full lg:w-80">
                                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search title, locality, city, owner, ID..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-900 focus:outline-none focus:bg-white focus:border-red-500"
                                />
                            </div>
                        </div>

                        {/* Status Filter Pills */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                                Status:
                            </span>
                            {[
                                "All",
                                "Pending Review",
                                "Published",
                                "Rented",
                                "Flagged",
                                "Rejected",
                                "Archived"
                            ].map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setStatusFilter(st)}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                                        statusFilter === st
                                            ? "bg-zinc-900 text-white border-zinc-900"
                                            : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
                                    }`}
                                >
                                    {st}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Listings Feed */}
                    {filteredListings.length === 0 ? (
                        <div className="text-center py-14 bg-zinc-50/70 rounded-2xl border border-dashed border-zinc-200">
                            <Building2 className="w-9 h-9 text-zinc-400 mx-auto mb-2" />
                            <p className="text-sm font-bold text-zinc-700">
                                No rental listings match the selected filters
                            </p>
                            <p className="text-xs text-zinc-500 mt-1">
                                Try switching Status or Category back to &ldquo;All&rdquo;.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setStatusFilter("All");
                                    setCategoryFilter("All");
                                    setSearchQuery("");
                                }}
                                className="mt-3 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                            >
                                Reset Filters
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3.5">
                            {filteredListings.map((item) => {
                                const friendlyCat = getFriendlyRentalCategory(item.subType, item.category);
                                const isCommercial = friendlyCat === "Offices & Shops";
                                return (
                                    <div
                                        key={item._id}
                                        className="p-4 rounded-2xl bg-white border border-zinc-200/90 hover:border-zinc-300 shadow-2xs transition flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                                    >
                                        <div className="flex items-start gap-4 min-w-0">
                                            <img
                                                src={
                                                    item.coverPhoto ||
                                                    item.photos?.[0] ||
                                                    "/properties/residential-flat.jpg"
                                                }
                                                alt={item.title}
                                                className="w-24 h-20 rounded-xl object-cover shrink-0 border border-zinc-200 bg-zinc-100"
                                            />
                                            <div className="space-y-1.5 min-w-0 flex-1">
                                                {/* Top Badges Row */}
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 border border-zinc-200 text-zinc-700 text-[10px] font-mono font-bold">
                                                        {item.listingCode || String(item._id).slice(-6)}
                                                    </span>
                                                    <span className="px-2.5 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-extrabold">
                                                        {friendlyCat}
                                                    </span>
                                                    <span
                                                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                                            item.status === "Published"
                                                                ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                                                                : item.status === "Pending Review"
                                                                ? "bg-amber-50 border border-amber-200 text-amber-800"
                                                                : item.status === "Rented"
                                                                ? "bg-purple-50 border border-purple-200 text-purple-700"
                                                                : "bg-rose-50 border border-rose-200 text-rose-700"
                                                        }`}
                                                    >
                                                        {item.status}
                                                    </span>
                                                    {item.isVerified && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                            <ShieldCheck className="w-3 h-3" /> Verified
                                                        </span>
                                                    )}
                                                    {item.isFeatured && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-bold">
                                                            <Sparkles className="w-3 h-3" /> Featured
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Property Title */}
                                                <Link
                                                    to={`/marketplace/${item.slug || item._id}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-sm sm:text-base font-bold text-zinc-900 hover:text-red-600 transition line-clamp-1 block"
                                                >
                                                    {item.title}
                                                </Link>

                                                {/* Specs & Rent Row */}
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
                                                    <span className="font-extrabold text-teal-700">
                                                        {formatInrPrice(item.monthlyRent || item.price, true)}
                                                    </span>
                                                    <span>
                                                        Deposit: {formatInrPrice(item.securityDeposit || 0, false)}
                                                    </span>
                                                    <span>•</span>
                                                    <span>
                                                        {!isCommercial && item.bhk > 0 ? `${item.bhk} BHK · ` : ""}
                                                        {item.builtUpArea} sq.ft · {item.furnishing || "Semi-Furnished"}
                                                    </span>
                                                    <span>•</span>
                                                    <span className="inline-flex items-center gap-1 text-zinc-500">
                                                        <MapPin className="w-3.5 h-3.5 text-red-500" />
                                                        {item.locality}, {item.city}
                                                    </span>
                                                </div>

                                                {/* Landlord & Engagement Stats */}
                                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                                                    <span>
                                                        Landlord:{" "}
                                                        <strong className="text-zinc-800">{item.ownerName}</strong> (
                                                        {item.postedByRole || "Owner"})
                                                        {item.ownerPhone ? ` · ${item.ownerPhone}` : ""}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1">
                                                        <Eye className="w-3 h-3 text-zinc-400" /> {item.viewsCount || 0}{" "}
                                                        views
                                                    </span>
                                                    <span className="inline-flex items-center gap-1">
                                                        <MessageSquare className="w-3 h-3 text-zinc-400" />{" "}
                                                        {item.enquiriesCount || 0} enquiries
                                                    </span>
                                                </div>

                                                {/* Fraud Flags Alert */}
                                                {Array.isArray(item.fraudFlags) && item.fraudFlags.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
                                                            <AlertTriangle className="w-3.5 h-3.5" />
                                                            Review Alert: {item.fraudFlags.join(", ")}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleModerateListing(
                                                                    item._id,
                                                                    { clearFraudFlags: true },
                                                                    "Alert flags cleared."
                                                                )
                                                            }
                                                            className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                                                        >
                                                            Clear Alert
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right Moderation Controls */}
                                        <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 xl:pt-0 border-t xl:border-t-0 border-zinc-100">
                                            {item.status !== "Published" && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleModerateListing(
                                                            item._id,
                                                            { status: "Published", isVerified: true },
                                                            "Rental listing approved & published live!"
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                                                >
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Publish
                                                </button>
                                            )}

                                            {item.status !== "Rejected" && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleModerateListing(
                                                            item._id,
                                                            {
                                                                status: "Rejected",
                                                                rejectionReason:
                                                                    "Incomplete rental verification details"
                                                            },
                                                            "Rental listing rejected."
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition cursor-pointer"
                                                >
                                                    <XCircle className="w-3.5 h-3.5" /> Reject
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleModerateListing(
                                                        item._id,
                                                        { isVerified: !item.isVerified },
                                                        item.isVerified
                                                            ? "Verified badge removed."
                                                            : "Rental marked Verified."
                                                    )
                                                }
                                                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                                    item.isVerified
                                                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                                        : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                                                }`}
                                            >
                                                <ShieldCheck className="w-3.5 h-3.5" />
                                                {item.isVerified ? "Verified" : "Verify"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleModerateListing(
                                                        item._id,
                                                        { isFeatured: !item.isFeatured },
                                                        item.isFeatured
                                                            ? "Removed from Featured."
                                                            : "Promoted to Featured!"
                                                    )
                                                }
                                                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                                    item.isFeatured
                                                        ? "bg-amber-50 border-amber-300 text-amber-800"
                                                        : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                                                }`}
                                            >
                                                <Sparkles className="w-3.5 h-3.5" />
                                                {item.isFeatured ? "Featured" : "Feature"}
                                            </button>

                                            {item.status !== "Rented" && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleModerateListing(
                                                            item._id,
                                                            { status: "Rented" },
                                                            "Listing marked as Rented."
                                                        )
                                                    }
                                                    className="px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-bold transition cursor-pointer"
                                                >
                                                    Mark Rented
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => handleDeleteListing(item._id)}
                                                className="p-2 rounded-xl bg-zinc-100 hover:bg-rose-600 text-zinc-500 hover:text-white transition cursor-pointer"
                                                title="Delete Rental Listing"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: TENANT RENTAL APPLICATIONS */}
            {activeTab === "applications" && (
                <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs space-y-4">
                    <div>
                        <h2 className="text-base font-bold text-zinc-900">
                            Submitted Tenant Rental Applications ({data.applications.length})
                        </h2>
                        <p className="text-xs text-zinc-500">
                            Formal rental applications submitted by logged-in tenants across rental properties.
                        </p>
                    </div>

                    {data.applications.length === 0 ? (
                        <div className="text-center py-12 bg-zinc-50 rounded-2xl border border-dashed border-zinc-200 text-xs text-zinc-500">
                            No tenant rental applications submitted yet.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {data.applications.map((app) => (
                                <div
                                    key={app._id}
                                    className="p-4 rounded-2xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-zinc-900">
                                                {app.applicantName}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-extrabold uppercase">
                                                {app.status}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[10px] font-bold">
                                                {app.employmentStatus} · {app.occupantsCount} Occupant(s)
                                            </span>
                                            {app.preferredMoveInDate && (
                                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                                    Move-In: {app.preferredMoveInDate}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-zinc-700">
                                            Property: <strong>{app.listingTitle}</strong> ({app.listingCity || "India"}) ·
                                            Monthly Rent:{" "}
                                            <strong className="text-teal-700">
                                                {formatInrPrice(app.monthlyRent, true)}
                                            </strong>
                                        </p>
                                        <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-2">
                                            <span className="inline-flex items-center gap-1">
                                                <Phone className="w-3 h-3 text-teal-600" /> {app.phone}
                                            </span>
                                            <span>·</span>
                                            <span>{app.email || "No email"}</span>
                                            <span>·</span>
                                            <span>Landlord: {app.ownerName}</span>
                                        </p>
                                        {app.message && (
                                            <p className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-200/80 rounded-xl px-3 py-2 mt-1.5">
                                                &ldquo;{app.message}&rdquo;
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right text-[11px] font-medium text-zinc-400 shrink-0">
                                        {new Date(app.createdAt).toLocaleString("en-IN")}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: TENANT ENQUIRIES & SCHEDULED VISITS */}
            {activeTab === "enquiries" && (
                <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs space-y-4">
                    <div>
                        <h2 className="text-base font-bold text-zinc-900">
                            Tenant Enquiries &amp; Scheduled Site Visits ({data.enquiries.length})
                        </h2>
                        <p className="text-xs text-zinc-500">
                            Direct owner contact enquiries and property visit requests scheduled by prospective tenants.
                        </p>
                    </div>

                    {data.enquiries.length === 0 ? (
                        <div className="text-center py-12 bg-zinc-50 rounded-2xl border border-dashed border-zinc-200 text-xs text-zinc-500">
                            No rental enquiries or visit requests recorded yet.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {data.enquiries.map((enq) => (
                                <div
                                    key={enq._id}
                                    className="p-4 rounded-2xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-zinc-900">{enq.name}</span>
                                            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-extrabold">
                                                {enq.status}
                                            </span>
                                            {enq.preferredVisitDate && (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                                    <Calendar className="w-3 h-3" /> Visit: {enq.preferredVisitDate}{" "}
                                                    {enq.preferredVisitTime || ""} ({enq.visitStatus || "Requested"})
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-zinc-700">
                                            Property: <strong>{enq.listingTitle}</strong> · Contact: {enq.phone} ·{" "}
                                            {enq.email || "No email"}
                                        </p>
                                        {enq.message && (
                                            <p className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-200/80 rounded-xl px-3 py-2 mt-1">
                                                &ldquo;{enq.message}&rdquo;
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right text-[11px] text-zinc-400 shrink-0">
                                        {new Date(enq.createdAt).toLocaleString("en-IN")}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 4: LANDLORDS, AGENTS & TENANTS */}
            {activeTab === "users" && (
                <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                                Role:
                            </span>
                            {["All", "Owner", "Tenant", "Agent"].map((role) => (
                                <button
                                    key={role}
                                    type="button"
                                    onClick={() => setUserRoleFilter(role)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                        userRoleFilter === role
                                            ? "bg-zinc-900 text-white border-zinc-900"
                                            : "bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100"
                                    }`}
                                >
                                    {role === "All" ? "All Accounts" : `${role}s`}
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full sm:w-72">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search user name, mobile, email..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:bg-white focus:border-red-500"
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        {filteredUsers.map((u) => (
                            <div
                                key={u._id}
                                className="p-4 rounded-2xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                                        {(u.name || "U").charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-zinc-900">{u.name}</span>
                                            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-extrabold uppercase">
                                                {u.role}
                                            </span>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                                    u.status === "suspended"
                                                        ? "bg-rose-50 border border-rose-200 text-rose-700"
                                                        : "bg-emerald-50 border border-emerald-200 text-emerald-700"
                                                }`}
                                            >
                                                {u.status || "active"}
                                            </span>
                                            {u.isIdentityVerified && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                    <ShieldCheck className="w-3 h-3" /> Verified ID
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-zinc-500 mt-0.5">
                                            {u.email || "No email"} · {u.phone ? `+91 ${u.phone}` : "No phone"} ·{" "}
                                            {u.city || "Kolkata"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleUpdateUser(
                                                u._id,
                                                { isIdentityVerified: !u.isIdentityVerified },
                                                "User verification status updated."
                                            )
                                        }
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                            u.isIdentityVerified
                                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                                : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                                        }`}
                                    >
                                        {u.isIdentityVerified ? "Identity Verified" : "Verify Identity"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleUpdateUser(
                                                u._id,
                                                {
                                                    status: u.status === "suspended" ? "active" : "suspended"
                                                },
                                                u.status === "suspended"
                                                    ? "Account reactivated."
                                                    : "Account suspended."
                                            )
                                        }
                                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                                            u.status === "suspended"
                                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                                : "bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700"
                                        }`}
                                    >
                                        <Ban className="w-3.5 h-3.5" />
                                        {u.status === "suspended" ? "Reactivate Account" : "Suspend Account"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* TAB 5: SAFETY REPORTS & CATEGORY ANALYTICS */}
            {activeTab === "reports" && (
                <div className="space-y-6">
                    {/* Reports Queue */}
                    <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs space-y-4">
                        <div>
                            <h2 className="text-base font-bold text-zinc-900">
                                Reported Rental Listings &amp; Chat Abuse Queue ({data.reports.length})
                            </h2>
                            <p className="text-xs text-zinc-500">
                                Investigate and resolve suspicious listings, broker impersonation, or spam chat reports.
                            </p>
                        </div>

                        {data.reports.length === 0 ? (
                            <div className="text-center py-10 bg-zinc-50 rounded-2xl border border-dashed border-zinc-200 text-xs text-zinc-500">
                                Zero open abuse or fraud reports.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {data.reports.map((rep) => (
                                    <div
                                        key={rep._id}
                                        className="p-4 rounded-2xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                                    >
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="px-2.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-extrabold uppercase">
                                                    {rep.targetType}: {rep.targetId}
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-[10px] font-bold uppercase">
                                                    Status: {rep.status}
                                                </span>
                                            </div>
                                            <p className="text-sm font-bold text-zinc-900 mt-1">{rep.reason}</p>
                                            {rep.details && (
                                                <p className="text-xs text-zinc-600 mt-0.5">{rep.details}</p>
                                            )}
                                            <p className="text-[11px] text-zinc-400 mt-1">
                                                Reported by {rep.reporterName} ·{" "}
                                                {new Date(rep.createdAt).toLocaleString("en-IN")}
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleResolveReport(rep._id, {
                                                        status: "resolved",
                                                        hideTargetMessage: rep.targetType === "message",
                                                        archiveTargetListing: rep.targetType === "listing",
                                                        adminNotes: "Actioned by Admin"
                                                    })
                                                }
                                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                                            >
                                                Resolve &amp; Enforce
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleResolveReport(rep._id, {
                                                        status: "dismissed",
                                                        adminNotes: "Reviewed and dismissed"
                                                    })
                                                }
                                                className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
                                            >
                                                Dismiss
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Category & City Breakdown */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs">
                            <h3 className="text-sm font-bold text-zinc-900 mb-3 flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-teal-600" /> Rental Inventory by Category
                            </h3>
                            <div className="space-y-3">
                                {categorySummary.map((cat) => {
                                    const pct =
                                        totalRentCount > 0 ? Math.round((cat.count / totalRentCount) * 100) : 0;
                                    return (
                                        <div key={cat.category} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs font-semibold">
                                                <span className="text-zinc-800">{cat.category}</span>
                                                <span className="text-teal-700 font-bold">
                                                    {cat.count} properties ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                                                <div
                                                    style={{ width: `${pct}%` }}
                                                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500"
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-zinc-200/80 bg-white/90 backdrop-blur-md p-5 shadow-2xs">
                            <h3 className="text-sm font-bold text-zinc-900 mb-3 flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-red-600" /> Top Rental Cities
                            </h3>
                            <div className="space-y-2.5">
                                {citySummary.map((c) => (
                                    <div
                                        key={c.city}
                                        className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80 text-xs"
                                    >
                                        <span className="font-bold text-zinc-800">{c.city}</span>
                                        <span className="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-bold">
                                            {c.count} rental(s)
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
