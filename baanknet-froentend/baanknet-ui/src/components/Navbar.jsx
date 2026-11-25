import React, { useState, useEffect, useRef } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
    Menu,
    X,
    Bookmark,
    Scale,
    Search,
    ArrowRight,
    Shield,
    ChevronDown,
    User, LogOut, Lock
} from "lucide-react";
import { VerifiedSealIcon, PropertyFinderIcon } from "./BrandIcons";
import { useApp } from "../context/AppContext";
import { fetchProperties } from "../services/propertyService";
import logoImg from "../assets/logo.jpg";

export default function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const handleOpenBuyerGuide = () => {
        setMobileMenuOpen(false);
        if (location.pathname === "/") {
            window.dispatchEvent(new CustomEvent("bw:open-welcome-modal"));
        } else {
            navigate("/?guide=1");
        }
    };
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
    const searchRef = useRef(null);
    // Results are only shown for queries of 2+ characters (derived — no state reset needed)
    const searchQueryReady = searchQuery.trim().length >= 2;

    const {
        savedProperties,
        setIsWatchlistOpen,
        comparedProperties,
        setIsCompareModalOpen,
        visitorUser,
        openVisitorLogin,
        logoutVisitor,
        visitorCountdown
    } = useApp();

    const navItems = [
        { name: "Home", path: "/" },
        { name: "Buy Property", children: [
            { name: "Auction Property", path: "/properties" },
            { name: "Fresh Property", path: "/fresh-properties" }
        ] },
        { name: "Rent Property", disabled: true, children: [
            { name: "Find Rent Property", path: "/rent-property", disabled: true },
            { name: "Post Rent Property", path: "/marketplace/post", disabled: true },
            { name: "My Rentals", path: "/marketplace/dashboard", disabled: true }
        ] },
        { name: "About", path: "/about" },
        { name: "Contact", path: "/contact" }
    ];

    // Live search debouncing
    useEffect(() => {
        if (!searchQueryReady || !visitorUser) return;

        const timeout = setTimeout(async () => {
            try {
                const res = await fetchProperties({
                    search: searchQuery.trim(),
                    limit: 4
                });
                if (res.success && Array.isArray(res.data)) {
                    setSearchResults(res.data);
                    setSearchDropdownOpen(true);
                }
            } catch (err) {
                console.error("Navbar search error:", err);
            }
        }, 220);

        return () => clearTimeout(timeout);
    }, [searchQuery, searchQueryReady, visitorUser]);

    // Close search dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchRef.current && !searchRef.current.contains(e.target)) {
                setSearchDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Automatically close mobile menu on route change
    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- close mobile drawer when route changes
        setMobileMenuOpen(false);
    }, [location.pathname, location.search]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            setSearchDropdownOpen(false);
            setMobileMenuOpen(false);
            navigate(`/properties?q=${encodeURIComponent(searchQuery.trim())}`);
        }
    };

    const handleSelectResult = (propertyId) => {
        setSearchDropdownOpen(false);
        setSearchQuery("");
        setMobileMenuOpen(false);
        navigate(`/properties/${propertyId}`);
    };

    return (
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-2xl border-b border-slate-200 shadow-xs transition duration-200">
            {/* Top Micro Gold Accent Line */}
            <div className="h-[2.5px] w-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600"></div>

            <div className="mx-auto max-w-7xl px-3 sm:px-5 lg:px-6 xl:px-8">
                <div className="flex h-15 sm:h-18 lg:h-20 items-center justify-between gap-2 sm:gap-3 xl:gap-4">
                    {/* Brand / Logo */}
                    <Link to="/" className="flex items-center gap-2 group py-1 shrink-0">
                        <img
                            src={logoImg}
                            alt="Baanknet Logo"
                            className="h-8 xs:h-9 sm:h-10 xl:h-11 w-auto object-contain transition duration-300 group-hover:scale-105"
                        />
                    </Link>

                    {/* Quick Search Option in Navbar (Tablet & Desktop) */}
                    <div
                        ref={searchRef}
                        className="hidden sm:flex relative flex-1 min-w-[140px] max-w-[220px] md:max-w-xs lg:max-w-[190px] xl:max-w-xs 2xl:max-w-sm mx-1 xl:mx-2"
                    >
                        <form onSubmit={handleSearchSubmit} className="w-full relative flex items-center">
                            <Search
                                size={14}
                                className="absolute left-3 text-slate-400 pointer-events-none"
                            />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onFocus={() => {
                                    if (searchResults.length > 0) setSearchDropdownOpen(true);
                                }}
                                placeholder="Search city, bank, ID..."
                                className="w-full h-9 sm:h-10 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-xs font-semibold text-slate-900 placeholder-slate-400 outline-none focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15 transition shadow-2xs"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery("");
                                        setSearchResults([]);
                                    }}
                                    className="absolute right-2.5 text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </form>

                        {/* Live Search Results Dropdown */}
                        {searchDropdownOpen && searchQueryReady && searchResults.length > 0 && (
                            <div className="absolute top-12 left-0 w-72 sm:w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl z-50 animate-scale-up space-y-1">
                                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                                    <span>Matching Properties</span>
                                    <span>{searchResults.length} results</span>
                                </div>

                                {searchResults.map((prop) => {
                                    const id = prop.sourcePropertyId || prop.propertyUniqueId || prop._id;
                                    return (
                                        <div
                                            key={id}
                                            onClick={() => handleSelectResult(id)}
                                            className="flex items-center justify-between rounded-xl px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer transition group"
                                        >
                                            <div className="overflow-hidden pr-2">
                                                <div className="font-bold text-slate-900 truncate group-hover:text-amber-600 transition">
                                                    {prop.propertyHeading || prop.propertyTitle || "Bank Auction Notice"}
                                                </div>
                                                <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                                    <span className="text-slate-600 font-semibold">{prop.bankName}</span>
                                                    <span>•</span>
                                                    <span>{prop.cityName || prop.city || prop.stateName || "India"}</span>
                                                </div>
                                            </div>

                                            <div className="text-right shrink-0">
                                                <div className="font-black text-emerald-600">
                                                    ₹{(prop.propertyPrice || 0).toLocaleString("en-IN")}
                                                </div>
                                                <span className="text-[10px] font-bold text-amber-600 group-hover:underline flex items-center justify-end gap-0.5">
                                                    <span>View</span>
                                                    <ArrowRight size={10} />
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}

                                <div className="pt-2 border-t border-slate-100 px-1">
                                    <button
                                        type="button"
                                        onClick={handleSearchSubmit}
                                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-950 py-2 text-xs font-bold text-amber-400 hover:bg-slate-900 transition"
                                    >
                                        <span>View all matching properties</span>
                                        <ArrowRight size={12} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Desktop Navigation Links */}
                    <nav className="hidden lg:flex items-center gap-3 xl:gap-5 2xl:gap-6 shrink-0">
                        {navItems.map((item) => {
                            if (item.disabled) {
                                return (
                                    <span
                                        key={item.name}
                                        aria-disabled="true"
                                        title="Rent Property is currently disabled"
                                        className="flex items-center gap-1 py-1.5 px-1 text-[11px] xl:text-xs font-bold uppercase tracking-wider whitespace-nowrap text-slate-400 opacity-50 cursor-not-allowed select-none pointer-events-none"
                                    >
                                        <span>{item.name}</span>
                                        <ChevronDown size={13} />
                                    </span>
                                );
                            }
                            if (item.children) {
                                const isChildActive = item.children.some((c) =>
                                    location.pathname.startsWith(c.path)
                                );
                                return (
                                    <details
                                        key={item.name}
                                        className="relative group"
                                        onBlur={(event) => {
                                            if (!event.currentTarget.contains(event.relatedTarget)) {
                                                event.currentTarget.open = false;
                                            }
                                        }}
                                        onKeyDown={(event) => {
                                            if (event.key === "Escape") {
                                                event.currentTarget.open = false;
                                                event.currentTarget.querySelector("summary").focus();
                                            }
                                        }}
                                    >
                                        <summary
                                            className={`flex cursor-pointer list-none items-center gap-1 py-1.5 px-1 text-[11px] xl:text-xs font-bold uppercase tracking-wider whitespace-nowrap transition [&::-webkit-details-marker]:hidden ${
                                                isChildActive
                                                    ? "text-amber-600 font-black"
                                                    : "text-slate-600 hover:text-amber-600"
                                            }`}
                                        >
                                            <span>{item.name}</span>
                                            <ChevronDown size={13} className="transition-transform group-open:rotate-180" />
                                        </summary>
                                        <div className="absolute left-0 top-full mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50">
                                            {item.children.map((child) => (
                                                <NavLink
                                                    key={child.path}
                                                    to={child.path}
                                                    onClick={(event) => {
                                                        event.currentTarget.closest("details").open = false;
                                                    }}
                                                    className={({ isActive }) =>
                                                        `block rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                                                            isActive
                                                                ? "bg-amber-50 text-amber-700 font-black"
                                                                : "text-slate-600 hover:bg-slate-50 hover:text-amber-600"
                                                        }`
                                                    }
                                                >
                                                    {child.name}
                                                </NavLink>
                                            ))}
                                        </div>
                                    </details>
                                );
                            }
                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    end={item.path === "/"}
                                    className={({ isActive }) =>
                                        `text-[11px] xl:text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-200 relative py-1.5 px-1 ${
                                            isActive
                                                ? "text-amber-600 font-black after:absolute after:bottom-0 after:left-0 after:w-full after:h-0.5 after:bg-amber-500 after:rounded-full"
                                                : "text-slate-600 hover:text-amber-600"
                                        }`
                                    }
                                >
                                    {item.name}
                                </NavLink>
                            );
                        })}
                    </nav>

                    {/* Right Utility Actions (Tablet & Desktop) */}
                    <div className="hidden sm:flex items-center gap-1.5 xl:gap-2 shrink-0">
                        {/* Compare Icon Trigger */}
                        {comparedProperties.length > 0 && (
                            <button
                                onClick={() => setIsCompareModalOpen(true)}
                                className="relative flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 transition shadow-xs cursor-pointer active:scale-95"
                                title="Compare selected properties"
                            >
                                <Scale size={15} className="text-amber-700" />
                                <span className="hidden xl:inline">Compare</span>
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-600 text-[10px] font-black text-white">
                                    {comparedProperties.length}
                                </span>
                            </button>
                        )}

                        {/* Watchlist Icon Trigger */}
                        <button
                            onClick={() => setIsWatchlistOpen(true)}
                            className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-600 shadow-xs transition duration-200 cursor-pointer active:scale-95"
                            title="Saved Watchlist"
                        >
                            <Bookmark size={16} className={savedProperties.length > 0 ? "fill-amber-500 text-amber-500" : ""} />
                            {savedProperties.length > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-amber-600 text-[9px] font-black text-white shadow-xs">
                                    {savedProperties.length}
                                </span>
                            )}
                        </button>

                        {/* Admin Link */}
                        <Link
                            to="/admin"
                            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-600 shadow-xs transition duration-200"
                            title="Administrator Portal"
                        >
                            <Shield size={16} className="text-slate-600 hover:text-amber-600" />
                        </Link>

                        {/* Buyer Quick Guide Popup Trigger */}
                        <button
                            type="button"
                            onClick={handleOpenBuyerGuide}
                            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 h-9 sm:h-10 px-2.5 xl:px-3 text-xs font-bold text-amber-900 transition shadow-xs cursor-pointer active:scale-95"
                            title="Open Smart Property Finder & Buyer Guide"
                        >
                            <PropertyFinderIcon size={14} className="text-amber-700 shrink-0" />
                            <span className="hidden 2xl:inline whitespace-nowrap">Quick Guide</span>
                        </button>

                        {visitorUser ? (
                            <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 h-9 sm:h-10 px-2.5 text-xs font-bold text-emerald-900">
                                <User size={14} className="text-emerald-600 shrink-0" />
                                <span className="max-w-[75px] xl:max-w-[105px] truncate">{visitorUser.name}</span>
                                <button
                                    type="button"
                                    onClick={logoutVisitor}
                                    title="Sign out"
                                    className="rounded-md p-1 text-slate-400 hover:bg-emerald-100 hover:text-rose-600 transition cursor-pointer"
                                >
                                    <LogOut size={13} />
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => openVisitorLogin(false)}
                                className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 h-9 sm:h-10 px-3 text-xs font-black text-slate-950 shadow-xs transition cursor-pointer active:scale-95 whitespace-nowrap"
                            >
                                <Lock size={13} />
                                <span>Sign In{visitorCountdown > 0 ? ` (${visitorCountdown}s)` : ""}</span>
                            </button>
                        )}

                        {/* Post Rental Property Button (Disabled) */}
                        <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            title="List for Rent is currently disabled"
                            className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-slate-300 h-9 sm:h-10 px-2.5 xl:px-3.5 text-xs font-extrabold text-slate-500 shadow-xs whitespace-nowrap opacity-60 cursor-not-allowed select-none pointer-events-none"
                        >
                            <span>+ List for Rent</span>
                            <span className="rounded bg-slate-200 px-1.5 py-0.2 text-[9px] font-black uppercase text-slate-500">
                                FREE
                            </span>
                        </button>

                        {/* Explore CTA Button (2xl Desktop) */}
                        <Link
                            to="/properties"
                            className="hidden 2xl:inline-flex items-center gap-1.5 rounded-xl bg-slate-950 h-10 px-3.5 text-xs font-bold text-amber-400 hover:bg-slate-900 transition shadow-xs border border-slate-800 active:scale-95 whitespace-nowrap"
                        >
                            <VerifiedSealIcon size={14} className="text-amber-400" />
                            <span>Explore</span>
                        </Link>
                    </div>

                    {/* Mobile & Tablet Hamburger & Compact Actions (< 1024px) */}
                    <div className="flex items-center gap-1.5 lg:hidden shrink-0">
                        {/* Mobile Compare Badge */}
                        {comparedProperties.length > 0 && (
                            <button
                                onClick={() => setIsCompareModalOpen(true)}
                                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-800 sm:hidden"
                                title="Compare"
                            >
                                <Scale size={15} />
                                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-600 text-[9px] font-black text-white">
                                    {comparedProperties.length}
                                </span>
                            </button>
                        )}

                        {/* Mobile Watchlist */}
                        <button
                            onClick={() => setIsWatchlistOpen(true)}
                            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 sm:hidden"
                            title="Watchlist"
                        >
                            <Bookmark size={16} className={savedProperties.length > 0 ? "fill-amber-500 text-amber-500" : ""} />
                            {savedProperties.length > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-600 text-[9px] font-black text-white">
                                    {savedProperties.length}
                                </span>
                            )}
                        </button>

                        {/* Mobile Post Rent Quick Pill (Disabled) */}
                        <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className="inline-flex md:hidden items-center gap-1 rounded-xl bg-slate-300 px-2.5 h-9 text-[11px] font-extrabold text-slate-500 opacity-60 cursor-not-allowed select-none pointer-events-none"
                        >
                            <span>+ Rent</span>
                        </button>

                        {/* Mobile & Tablet Menu Toggle */}
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                            aria-label="Toggle menu"
                        >
                            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile & Tablet Drawer Menu with Quick Search */}
            {mobileMenuOpen && (
                <div className="border-t border-slate-200 bg-white/98 backdrop-blur-xl px-3.5 sm:px-6 py-4 lg:hidden space-y-4 animate-slide-up max-h-[calc(100vh-4rem)] overflow-y-auto shadow-2xl">
                    {/* Mobile Quick Search Form */}
                    <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                        <Search size={16} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Quick search properties, banks, cities..."
                            className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-xs font-semibold text-slate-900 outline-none focus:border-amber-500 focus:bg-white"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery("");
                                    setSearchResults([]);
                                }}
                                className="absolute right-3 text-slate-400 hover:text-slate-700 p-1"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </form>

                    {/* Quick Separated Domain Cards in Mobile Drawer: Buy Property vs Rent Property */}
                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 space-y-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                                Buy Property
                            </span>
                            <Link
                                to="/fresh-properties"
                                onClick={() => setMobileMenuOpen(false)}
                                className="block rounded-xl bg-white border border-amber-200 px-2.5 py-2 text-xs font-extrabold text-slate-900 hover:bg-amber-100"
                            >
                                Fresh Property →
                            </Link>
                            <Link
                                to="/properties"
                                onClick={() => setMobileMenuOpen(false)}
                                className="block rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-extrabold text-amber-400"
                            >
                                Auction Property →
                            </Link>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-slate-100/70 p-3 space-y-1.5 opacity-60 select-none pointer-events-none">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                Rent Property
                            </span>
                            <span
                                aria-disabled="true"
                                className="block rounded-xl bg-slate-300 px-2.5 py-2 text-xs font-extrabold text-slate-500 cursor-not-allowed"
                            >
                                Browse Rentals →
                            </span>
                            <span
                                aria-disabled="true"
                                className="block rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-xs font-extrabold text-slate-400 cursor-not-allowed"
                            >
                                + List for Rent →
                            </span>
                        </div>
                    </div>

                    <nav className="flex flex-col gap-1">
                        {navItems.map((item) =>
                            item.disabled ? (
                                <div
                                    key={item.name}
                                    aria-disabled="true"
                                    className="rounded-xl bg-slate-100/80 border border-slate-200/70 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between opacity-50 cursor-not-allowed select-none pointer-events-none"
                                >
                                    <span>{item.name}</span>
                                    <ChevronDown size={16} className="text-slate-400" />
                                </div>
                            ) : item.children ? (
                            <details key={item.name} className="rounded-xl bg-slate-50/70 border border-slate-200/70">
                                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-800 [&::-webkit-details-marker]:hidden">
                                    <span>{item.name}</span>
                                    <ChevronDown size={16} className="text-slate-500" />
                                </summary>
                                <div className="mx-3 mb-2.5 space-y-1 border-l-2 border-amber-300 pl-2.5">
                                    {item.children.map((child) => (
                                        <NavLink
                                            key={child.path}
                                            to={child.path}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className={({ isActive }) =>
                                                `block rounded-xl px-3.5 py-2 text-xs font-bold ${
                                                    isActive
                                                        ? "bg-amber-50 text-amber-700 font-black"
                                                        : "text-slate-700 hover:bg-white"
                                                }`
                                            }
                                        >
                                            {child.name}
                                        </NavLink>
                                    ))}
                                </div>
                            </details>
                        ) : (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === "/"}
                                onClick={() => setMobileMenuOpen(false)}
                                className={({ isActive }) =>
                                    `rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                                        isActive
                                            ? "bg-amber-50 text-amber-700 font-black border border-amber-200"
                                            : "text-slate-700 hover:bg-slate-50"
                                    }`
                                }
                            >
                                {item.name}
                            </NavLink>
                        ))}

                        <Link
                            to="/admin"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        >
                            <Shield size={14} className="text-amber-600" />
                            <span>Admin Portal Console</span>
                        </Link>
                    </nav>

                    {/* Mobile User Account, Quick Guide & Primary CTAs */}
                    <div className="pt-3 border-t border-slate-200/80 flex flex-col gap-2">
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={handleOpenBuyerGuide}
                                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-900 cursor-pointer"
                            >
                                <PropertyFinderIcon size={14} className="text-amber-700" />
                                <span>Quick Guide</span>
                            </button>

                            {visitorUser ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        logoutVisitor();
                                        setMobileMenuOpen(false);
                                    }}
                                    className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 cursor-pointer"
                                >
                                    <LogOut size={13} />
                                    <span className="truncate">Sign Out ({visitorUser.name.split(" ")[0]})</span>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        openVisitorLogin(false);
                                    }}
                                    className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
                                >
                                    <Lock size={13} />
                                    <span>Sign In{visitorCountdown > 0 ? ` (${visitorCountdown}s)` : ""}</span>
                                </button>
                            )}
                        </div>

                        {comparedProperties.length > 0 && (
                            <button
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    setIsCompareModalOpen(true);
                                }}
                                className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 py-2.5 text-xs font-bold text-amber-900 border border-amber-200"
                            >
                                <Scale size={15} />
                                <span>Compare Properties ({comparedProperties.length})</span>
                            </button>
                        )}

                        <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className="rounded-xl bg-slate-100 border border-slate-200 py-2.5 text-center text-xs font-bold text-slate-400 opacity-60 cursor-not-allowed select-none pointer-events-none"
                        >
                            My Rental &amp; Live Chat Dashboard
                        </button>
                    </div>
                </div>
            )}
        </header>
    );
}
