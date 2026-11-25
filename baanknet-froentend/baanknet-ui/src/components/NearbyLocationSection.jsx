import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
    MapPin,
    Navigation,
    Sparkles,
    ArrowRight,
    RefreshCw,
    CheckCircle2
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchNearbyProperties } from "../services/propertyService";
import PropertyCard from "./PropertyCard";

export default function NearbyLocationSection({ compact = false, onApplyCityFilter = null }) {
    const {
        userLocation,
        locationStatus,
        requestUserLocation,
        setManualUserLocation,
        setIsLocationModalOpen
    } = useApp();

    const [nearbyProperties, setNearbyProperties] = useState([]);
    const [totalInArea, setTotalInArea] = useState(0);
    const [loading, setLoading] = useState(false);
    const [activeCategory, setActiveCategory] = useState("all");

    useEffect(() => {
        if (!userLocation?.city && !userLocation?.state) return;
        let active = true;
        // oxlint-disable-next-line react/set-state-in-effect -- fetch nearby recommendations whenever userLocation updates
        setLoading(true);

        fetchNearbyProperties({
            city: userLocation.city,
            state: userLocation.state,
            locality: userLocation.locality,
            lat: userLocation.latitude,
            lng: userLocation.longitude,
            limit: compact ? 3 : 12
        })
            .then((res) => {
                if (active && res?.success) {
                    setNearbyProperties(res.data || []);
                    setTotalInArea(res.totalInArea || (res.data || []).length);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [userLocation, compact]);

    const filteredNearby = useMemo(() => {
        if (activeCategory === "all") return nearbyProperties.slice(0, 6);
        return nearbyProperties
            .filter((p) => {
                const t = `${p.propertyType || ""} ${p.propertySubType || ""} ${p.propertyTitle || ""}`.toLowerCase();
                if (activeCategory === "residential") return /residential|flat|house|apartment|villa|bungalow/.test(t);
                if (activeCategory === "commercial") return /commercial|office|shop|showroom|industrial|godown/.test(t);
                if (activeCategory === "plot") return /plot|land/.test(t);
                return true;
            })
            .slice(0, 6);
    }, [nearbyProperties, activeCategory]);

    const handleCityPick = (city) => {
        setManualUserLocation(city);
        if (onApplyCityFilter) {
            onApplyCityFilter(city);
        }
    };

    return (
        <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-6 pb-2">
            <div className="rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-white to-slate-50 p-4 sm:p-6 shadow-xs">
                {/* Top Location Detection Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-amber-400 shadow-xs">
                            {locationStatus === "detecting" ? (
                                <RefreshCw size={20} className="animate-spin text-amber-400" />
                            ) : (
                                <Navigation size={20} className="text-amber-400" />
                            )}
                        </div>

                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 border border-amber-300/80 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900">
                                    <Sparkles size={11} className="text-amber-600" />
                                    <span>Auto-Personalized For Your Location</span>
                                </span>

                                {userLocation && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                        <CheckCircle2 size={11} />
                                        <span>
                                            {userLocation.source === "gps"
                                                ? "Live GPS Location"
                                                : userLocation.source === "ip"
                                                ? "Auto Network Location"
                                                : "Selected City"}
                                        </span>
                                    </span>
                                )}
                            </div>

                            {userLocation ? (
                                <h2 className="mt-1 text-base sm:text-xl font-black text-slate-900">
                                    Recommended Properties Near{" "}
                                    <span className="text-amber-600">
                                        {userLocation.locality ? `${userLocation.locality}, ` : ""}
                                        {userLocation.city}
                                        {userLocation.state ? `, ${userLocation.state}` : ""}
                                    </span>
                                    {totalInArea > 0 && (
                                        <span className="ml-2 text-xs font-bold text-slate-500">
                                            ({totalInArea.toLocaleString("en-IN")} matches)
                                        </span>
                                    )}
                                </h2>
                            ) : (
                                <h2 className="mt-1 text-base sm:text-xl font-black text-slate-900">
                                    {locationStatus === "detecting"
                                        ? "Automatically detecting your location for nearby properties..."
                                        : "Allow Location Access to See Properties Near You"}
                                </h2>
                            )}

                            <p className="text-xs text-slate-500 mt-0.5">
                                {userLocation
                                    ? `Automatically prioritized bank auction notices in ${userLocation.city}${
                                          userLocation.state ? ` & ${userLocation.state}` : ""
                                      }.`
                                    : "Click 'Auto-Detect GPS' or choose your city in 1 click to personalize your recommendations."}
                            </p>
                        </div>
                    </div>

                    {/* Right Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => requestUserLocation(false)}
                            disabled={locationStatus === "detecting"}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 px-3.5 py-2.5 text-xs font-black text-amber-400 shadow-xs transition cursor-pointer disabled:opacity-50"
                        >
                            <Navigation size={13} />
                            <span>
                                {locationStatus === "detecting"
                                    ? "Detecting..."
                                    : userLocation?.source === "gps"
                                    ? "Refresh GPS"
                                    : "Auto-Detect GPS"}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setIsLocationModalOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition cursor-pointer"
                        >
                            <MapPin size={13} className="text-amber-600" />
                            <span>{userLocation?.city ? `Change City (${userLocation.city})` : "Choose City / State"}</span>
                        </button>

                        {userLocation?.city && (
                            <Link
                                to={
                                    totalInArea > 0
                                        ? `/properties?city=${encodeURIComponent(userLocation.city)}`
                                        : userLocation.state
                                        ? `/properties?state=${encodeURIComponent(userLocation.state)}`
                                        : "/properties"
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2.5 text-xs font-black text-slate-950 shadow-2xs transition"
                            >
                                <span>
                                    View All in {totalInArea > 0 ? userLocation.city : userLocation.state || "Your Area"}
                                </span>
                                <ArrowRight size={13} />
                            </Link>
                        )}
                    </div>
                </div>

                {/* Nearby Recommended Property Cards Grid (Shown on Homepage when location is detected) */}
                {!compact && userLocation && (
                    <div className="mt-5 pt-4 border-t border-amber-200/60 space-y-4">
                        {/* Category Filter Tabs inside Nearby Section */}
                        {nearbyProperties.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {[
                                        { id: "all", label: "All Nearby" },
                                        { id: "residential", label: "Flats & Houses" },
                                        { id: "commercial", label: "Commercial & Offices" },
                                        { id: "plot", label: "Land & Plots" }
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setActiveCategory(tab.id)}
                                            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                activeCategory === tab.id
                                                    ? "bg-slate-950 text-amber-400 shadow-2xs"
                                                    : "bg-white/90 border border-slate-200 text-slate-600 hover:border-amber-300 hover:text-amber-900"
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <span className="text-[11px] font-bold text-slate-500">
                                    Showing top {filteredNearby.length} properties near{" "}
                                    <strong className="text-slate-800">{userLocation.city}</strong>
                                </span>
                            </div>
                        )}

                        {loading ? (
                            <div className="py-6 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
                                <RefreshCw size={15} className="animate-spin text-amber-600" />
                                <span>Finding verified properties near {userLocation.city}...</span>
                            </div>
                        ) : filteredNearby.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {filteredNearby.map((property) => (
                                    <PropertyCard
                                        key={property.sourcePropertyId || property._id}
                                        property={property}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                <p className="text-xs font-semibold text-slate-600">
                                    No active auction notices matched this filter in{" "}
                                    <strong className="text-slate-900">{userLocation.city}</strong>. Switch to another city or view all-India hubs:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {["Kolkata", "Mumbai", "New Delhi", "Bengaluru", "Pune", "Chennai"].map((c) => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => handleCityPick(c)}
                                            className="rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 text-xs font-bold text-amber-900 cursor-pointer"
                                        >
                                            {c}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
