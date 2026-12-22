import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    MapPin,
    BedDouble,
    Ruler,
    Armchair,
    ShieldCheck,
    Heart,
    MessageSquare,
    FileCheck2,
    Calendar,
    ArrowRight,
    Sparkles,
    UserCheck,
    Building2,
    Scale,
    Share2
} from "lucide-react";
import { formatINR } from "../../utils/formatters";
import {
    getComparedMarketplaceItems,
    toggleCompareMarketplaceItem
} from "../../services/marketplaceService";

export default function MarketplaceCard({
    listing,
    property,
    viewMode = "grid",
    isSaved = false,
    index = 0,
    onToggleSave,
    onWishlistChange,
    onContactOwner,
    onChatOwner,
    onApplyRent
}) {
    const item = listing || property;
    const [imgError, setImgError] = useState(false);
    const [isCompared, setIsCompared] = useState(() =>
        item?._id
            ? getComparedMarketplaceItems().some((p) => String(p._id) === String(item._id))
            : false
    );

    useEffect(() => {
        if (!item?._id) return undefined;
        const sync = () => {
            setIsCompared(
                getComparedMarketplaceItems().some((p) => String(p._id) === String(item._id))
            );
        };
        window.addEventListener("bw:marketplace-compare-changed", sync);
        return () => window.removeEventListener("bw:marketplace-compare-changed", sync);
    }, [item?._id]);

    if (!item) return null;

    const href = `/marketplace/${item.slug || item._id}`;
    const coverSrc =
        !imgError && (item.coverPhoto || item.photos?.[0])
            ? item.coverPhoto || item.photos[0]
            : "/properties/residential-flat.jpg";

    const isRent = item.listingType === "Rent";
    const friendlyCategory = /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i.test(
        item.subType || ""
    )
        ? "Offices & Shops"
        : /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i.test(item.subType || "")
        ? "PG & Rooms"
        : "Flats & Houses";
    const isCommercialCard = friendlyCategory === "Offices & Shops";
    const isPgCard = friendlyCategory === "PG & Rooms";

    const priceLabel = isRent
        ? `${formatINR(item.monthlyRent || item.price)} / mo`
        : formatINR(item.askingPrice || item.price);

    const subPriceLabel = isRent
        ? item.securityDeposit
            ? `Deposit: ${formatINR(item.securityDeposit)}`
            : item.brokerageType || "Zero Brokerage"
        : item.pricePerSqFt
        ? `₹${Number(item.pricePerSqFt).toLocaleString("en-IN")}/sq.ft`
        : item.isNegotiable
        ? "Price Negotiable"
        : "Fixed Price";

    const postedDateLabel = item.createdAt
        ? new Date(item.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
        : "Recently";

    const handleApplyClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onApplyRent) onApplyRent(item);
        else onContactOwner?.(item, "apply");
    };

    const handleChatClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onChatOwner) onChatOwner(item);
        else onContactOwner?.(item, "chat");
    };

    const handleCompareClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleCompareMarketplaceItem(item);
    };

    const handleShareWhatsApp = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const url = `${window.location.origin}${href}`;
        const text = `Check out this property on Bidwallah Marketplace: *${item.title}* (${priceLabel}) in ${item.locality || ""}, ${item.city} — ${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    };

    const handleWishlistClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggleSave?.(item);
        onWishlistChange?.(item);
    };

    if (viewMode === "list") {
        return (
            <div className="mkt-card-spring group relative flex flex-col md:flex-row overflow-hidden rounded-3xl border border-slate-200/90 bg-white">
                {/* Left Image */}
                <div className="relative h-52 md:h-auto md:w-72 shrink-0 overflow-hidden bg-teal-50">
                    <Link to={href} className="block h-full w-full">
                        <img
                            src={coverSrc}
                            alt={item.title}
                            loading="lazy"
                            onError={() => setImgError(true)}
                            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                    </Link>
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-transparent to-slate-900/20 pointer-events-none" />

                    {/* Top Left Badges */}
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
                        <span
                            className={`rounded-xl px-2.5 py-1 text-[10px] font-black uppercase tracking-wider shadow-xs backdrop-blur-md ${
                                isRent
                                    ? "bg-teal-500/95 text-white"
                                    : "bg-white/95 text-teal-900 border border-teal-200"
                            }`}
                        >
                            For {item.listingType}
                        </span>
                        {item.isFeatured && (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950 shadow-xs">
                                <Sparkles size={10} /> Featured
                            </span>
                        )}
                    </div>

                    {/* Top Right Quick Actions: Compare, Share & Wishlist */}
                    <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handleCompareClick}
                            title={isCompared ? "Remove from Compare" : "Add to Compare"}
                            className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition cursor-pointer ${
                                isCompared
                                    ? "bg-[#0D9488] text-white shadow-md"
                                    : "bg-white/90 text-slate-700 hover:bg-white hover:text-[#0D9488]"
                            }`}
                        >
                            <Scale size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={handleWishlistClick}
                            aria-label="Save to Wishlist"
                            className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition cursor-pointer ${
                                isSaved
                                    ? "bg-rose-600 text-white shadow-md"
                                    : "bg-white/90 text-slate-700 hover:bg-white hover:text-rose-600"
                            }`}
                        >
                            <Heart size={15} className={isSaved ? "fill-white" : ""} />
                        </button>
                    </div>

                    {/* Bottom Verified + Role */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-950/85 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-white">
                            <UserCheck size={11} className="text-teal-400" />
                            <span>{item.postedByRole === "Agent" ? "Certified Agent" : "Direct Owner"}</span>
                        </span>
                        {item.isVerified && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/95 px-2 py-0.5 text-[10px] font-black text-white">
                                <ShieldCheck size={11} /> Verified
                            </span>
                        )}
                    </div>
                </div>

                {/* Middle Info */}
                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 min-w-0">
                    <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-teal-700 mb-1">
                            <span>{item.category}</span>
                            <span>•</span>
                            <span>{item.subType}</span>
                            {item.status === "Sold" || item.status === "Rented" ? (
                                <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700 uppercase">
                                    {item.status}
                                </span>
                            ) : null}
                        </div>

                        <Link to={href}>
                            <h3 className="text-base sm:text-lg font-extrabold text-[#14263D] group-hover:text-[#0D9488] transition line-clamp-1">
                                {item.title}
                            </h3>
                        </Link>

                        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-500">
                            <MapPin size={13} className="text-[#0D9488] shrink-0" />
                            <span className="truncate">
                                {item.locality ? `${item.locality}, ` : ""}
                                {item.city}, {item.state} {item.pincode ? `- ${item.pincode}` : ""}
                            </span>
                        </p>

                        {/* Specs strip */}
                        <div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-slate-700">
                            {item.bhk > 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                                    <BedDouble size={13} className="text-[#14263D]" />
                                    {item.bhk} BHK
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                                    <Building2 size={13} className="text-[#14263D]" />
                                    {item.subType}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                                <Ruler size={13} className="text-[#0D9488]" />
                                {item.builtUpArea} sq.ft
                            </span>
                            {item.furnishing && item.furnishing !== "N/A" && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                                    <Armchair size={13} className="text-amber-600" />
                                    {item.furnishing}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                            <span>
                                Posted by <strong className="text-slate-800">{item.ownerName}</strong> ({item.postedByRole})
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-slate-400">
                                <Calendar size={11} /> {postedDateLabel}
                            </span>
                        </span>
                        <button
                            type="button"
                            onClick={handleShareWhatsApp}
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-bold cursor-pointer"
                        >
                            <Share2 size={12} /> Share on WhatsApp
                        </button>
                    </div>
                </div>

                {/* Right Price & CTA Column */}
                <div className="flex flex-col justify-between items-stretch md:items-end p-4 sm:p-5 bg-gradient-to-b from-teal-50/40 via-white to-slate-50/70 border-t md:border-t-0 md:border-l border-slate-200/80 md:w-64 shrink-0 gap-3">
                    <div className="flex items-baseline justify-between md:block text-left md:text-right">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                {isRent ? "Monthly Rent" : "Asking Price"}
                            </span>
                            <div className="text-lg sm:text-xl font-black text-slate-900">{priceLabel}</div>
                        </div>
                        <span className="text-[11px] font-bold text-[#0D9488]">{subPriceLabel}</span>
                    </div>

                    <div className="flex flex-col gap-1.5 w-full">
                        <button
                            type="button"
                            onClick={handleApplyClick}
                            className="mkt-btn-shine w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-teal-500 px-3 py-2 text-xs font-black text-white shadow-sm cursor-pointer"
                        >
                            <FileCheck2 size={13} />
                            <span>Apply for Rent</span>
                        </button>
                        <div className="grid grid-cols-2 gap-1.5">
                            <button
                                type="button"
                                onClick={handleChatClick}
                                className="inline-flex items-center justify-center gap-1 rounded-xl bg-white hover:bg-teal-50 border border-slate-200 px-2.5 py-2 text-[11px] font-extrabold text-slate-700 hover:text-[#0D9488] transition cursor-pointer"
                            >
                                <MessageSquare size={12} className="text-[#0D9488]" />
                                <span>Chat</span>
                            </button>
                            <Link
                                to={href}
                                className="mkt-btn-shine inline-flex items-center justify-center gap-1 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-2 text-[11px] font-black text-teal-900 transition"
                            >
                                <span>View Details</span>
                                <ArrowRight size={12} />
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Standard OLX / Modern Real Estate Grid Card
    return (
        <div
            style={{ animationDelay: `${Math.min(index * 65, 390)}ms` }}
            className="mkt-card-spring mkt-card-cascade group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white"
        >
            {/* Image Stage */}
            <div className="relative h-52 w-full overflow-hidden bg-teal-50">
                <Link to={href} className="block h-full w-full">
                    <img
                        src={coverSrc}
                        alt={item.title}
                        loading="lazy"
                        onError={() => setImgError(true)}
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                    />
                </Link>
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-b from-slate-950/55 via-transparent to-transparent opacity-75 pointer-events-none" />

                {/* Top Left: Rent/Sale + Featured */}
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[10px] font-black uppercase tracking-wider shadow-xs backdrop-blur-md ${
                            isRent
                                ? "bg-teal-500/95 text-white"
                                : "bg-white/95 text-teal-900 border border-teal-200"
                        }`}
                    >
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-200 animate-pulse" />
                        <span>For {item.listingType}</span>
                    </span>
                    {item.isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950 shadow-xs">
                            <Sparkles size={10} /> Featured
                        </span>
                    )}
                </div>

                {/* Top Right: Compare, Share & Save to Wishlist */}
                <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleCompareClick}
                        title={isCompared ? "Remove from Compare" : "Compare Property"}
                        className={`flex h-8.5 w-8.5 items-center justify-center rounded-xl backdrop-blur-md transition-all duration-200 cursor-pointer hover:scale-110 active:scale-90 ${
                            isCompared
                                ? "bg-[#0D9488] text-white shadow-md"
                                : "bg-white/90 text-slate-700 hover:bg-white hover:text-[#0D9488]"
                        }`}
                    >
                        <Scale size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={handleShareWhatsApp}
                        title="Share on WhatsApp"
                        className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-white/90 text-slate-700 hover:bg-white hover:text-emerald-600 backdrop-blur-md transition-all duration-200 cursor-pointer hover:scale-110 active:scale-90"
                    >
                        <Share2 size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={handleWishlistClick}
                        aria-label="Save to Wishlist"
                        className={`flex h-8.5 w-8.5 items-center justify-center rounded-xl backdrop-blur-md transition-all duration-200 cursor-pointer hover:scale-110 active:scale-125 ${
                            isSaved
                                ? "bg-rose-600 text-white shadow-md"
                                : "bg-white/90 text-slate-700 hover:bg-white hover:text-rose-600"
                        }`}
                    >
                        <Heart size={15} className={isSaved ? "fill-white" : ""} />
                    </button>
                </div>

                {/* Hover Slide-Up Quick Move-In Insight Pill */}
                <div className="pointer-events-none absolute bottom-11 left-3 right-3 z-10 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 ease-out">
                    <div className="rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15 px-3 py-1.5 flex items-center justify-between text-[10px] font-bold text-teal-100 shadow-lg">
                        <span>Move-in: {item.availableFrom || "Immediate"}</span>
                        <span>•</span>
                        <span className="truncate max-w-[120px]">
                            {item.preferredTenant || "All Tenants"}
                        </span>
                        <span>•</span>
                        <span className="text-amber-300 font-black">
                            {item.brokerageType === "Zero Brokerage" ? "₹0 Brokerage" : `${item.minLeaseMonths || 11}m+ Lease`}
                        </span>
                    </div>
                </div>

                {/* Bottom Image Overlay: Owner/Agent Badge + Verified Badge */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-white/60 backdrop-blur-md px-2.5 py-1 text-[10px] font-extrabold text-slate-800 shadow-2xs">
                        <UserCheck size={11} className="text-[#0D9488]" />
                        <span>{item.postedByRole === "Agent" ? "Agent Listing" : "Direct Owner"}</span>
                    </span>

                    {item.isVerified && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/95 backdrop-blur-md px-2.5 py-1 text-[10px] font-black text-white shadow-xs">
                            <ShieldCheck size={11} />
                            <span>Verified</span>
                        </span>
                    )}
                </div>
            </div>

            {/* Card Body */}
            <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 bg-gradient-to-b from-white via-white to-teal-50/20">
                <div>
                    {/* Price Banner */}
                    <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <div className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                            {priceLabel}
                        </div>
                        <span className="rounded-lg bg-teal-50 border border-teal-200/70 px-2 py-0.5 text-[10px] font-bold text-[#0D9488] shrink-0">
                            {subPriceLabel}
                        </span>
                    </div>

                    {/* Title */}
                    <Link to={href}>
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-[#0D9488] transition line-clamp-2 min-h-[40px]">
                            {item.title}
                        </h3>
                    </Link>

                    {/* Location + Posted Date */}
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                        <p className="flex items-center gap-1.5 min-w-0">
                            <MapPin size={13} className="text-[#0D9488] shrink-0" />
                            <span className="truncate">
                                {item.locality ? `${item.locality}, ` : ""}
                                {item.city}
                            </span>
                        </p>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 shrink-0">
                            <Calendar size={11} />
                            {postedDateLabel}
                        </span>
                    </div>

                    {/* Specs Pills: BHK/Type, Size, Furnishing */}
                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-1.5 text-[11px] font-bold text-slate-700">
                        <div className="flex items-center gap-1 rounded-xl bg-teal-50/50 border border-teal-100/80 px-2 py-1.5 truncate">
                            {isCommercialCard ? (
                                <>
                                    <Building2 size={13} className="text-[#0D9488] shrink-0" />
                                    <span className="truncate">Office/Shop</span>
                                </>
                            ) : isPgCard ? (
                                <>
                                    <BedDouble size={13} className="text-[#0D9488] shrink-0" />
                                    <span className="truncate">PG / Room</span>
                                </>
                            ) : item.bhk > 0 ? (
                                <>
                                    <BedDouble size={13} className="text-[#0D9488] shrink-0" />
                                    <span className="truncate">{item.bhk} BHK</span>
                                </>
                            ) : (
                                <>
                                    <Building2 size={13} className="text-[#0D9488] shrink-0" />
                                    <span className="truncate">{friendlyCategory}</span>
                                </>
                            )}
                        </div>
                        <div className="flex items-center gap-1 rounded-xl bg-sky-50/50 border border-sky-100/80 px-2 py-1.5 truncate">
                            <Ruler size={13} className="text-sky-600 shrink-0" />
                            <span className="truncate">{item.builtUpArea} sqft</span>
                        </div>
                        <div className="flex items-center gap-1 rounded-xl bg-amber-50/60 border border-amber-100/80 px-2 py-1.5 truncate">
                            <Armchair size={13} className="text-amber-600 shrink-0" />
                            <span className="truncate">
                                {item.furnishing && item.furnishing !== "N/A"
                                    ? item.furnishing.replace("Semi-Furnished", "Semi")
                                    : item.ownershipType || "Ready"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Action Footer: Apply for Rent (Auth) + Chat with Owner (Auth) + View Details (Public) */}
                <div className="mt-4 pt-1 flex flex-col gap-1.5">
                    <button
                        type="button"
                        onClick={handleApplyClick}
                        className="mkt-btn-shine w-full flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#0D9488] to-teal-500 px-3 py-2.5 text-xs font-black text-white shadow-sm cursor-pointer active:scale-98"
                    >
                        <FileCheck2 size={13} />
                        <span>Apply for Rent</span>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                        <button
                            type="button"
                            onClick={handleChatClick}
                            className="flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-teal-50/60 border border-slate-200/90 px-2.5 py-2 text-[11px] font-extrabold text-slate-700 hover:text-[#0D9488] transition cursor-pointer active:scale-98"
                        >
                            <MessageSquare size={12} className="text-[#0D9488]" />
                            <span>Chat with Owner</span>
                        </button>

                        <Link
                            to={href}
                            className="mkt-btn-shine flex items-center justify-center gap-1 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200/90 px-2.5 py-2 text-[11px] font-black text-teal-900 shadow-2xs transition active:scale-98"
                        >
                            <span>View Details</span>
                            <ArrowRight size={12} />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
