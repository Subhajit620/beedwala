import React, { useState } from "react";
import {
    Navigation,
    MapPin,
    Sparkles,
    X,
    CheckCircle2,
    RefreshCw,
    Search
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
    ALL_INDIAN_STATES,
    MAJOR_INDIAN_CITIES,
    getCitiesForState
} from "../utils/indiaLocations";

export default function LocationPermissionModal() {
    const {
        userLocation,
        locationStatus,
        locationErrorMessage,
        isLocationModalOpen,
        setIsLocationModalOpen,
        requestUserLocation,
        detectLocationViaNetwork,
        setManualUserLocation
    } = useApp();

    const [selectedState, setSelectedState] = useState(userLocation?.state || "");
    const [cityFilter, setCityFilter] = useState("");

    if (!isLocationModalOpen) return null;

    const handleClose = () => {
        try {
            sessionStorage.setItem("bidwallah_location_prompted", "true");
        } catch {}
        setIsLocationModalOpen(false);
    };

    const citiesToShow = (selectedState ? getCitiesForState(selectedState) : MAJOR_INDIAN_CITIES).filter(
        (c) => !cityFilter.trim() || c.toLowerCase().includes(cityFilter.trim().toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4 animate-fade-in">
            <div className="relative w-full max-w-lg rounded-3xl border border-amber-200/90 bg-white shadow-2xl overflow-hidden animate-scale-up">
                {/* Top Accent Header */}
                <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-5 py-4 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-sm">
                            {locationStatus === "detecting" ? (
                                <RefreshCw size={18} className="animate-spin" />
                            ) : (
                                <Navigation size={18} />
                            )}
                        </div>
                        <div>
                            <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-400">
                                <Sparkles size={11} />
                                <span>Smart Location Discovery</span>
                            </div>
                            <h3 className="text-sm sm:text-base font-black text-white">
                                Find Verified Properties Near You
                            </h3>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                        aria-label="Close location modal"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-4">
                    {/* Current / Auto-Detected Status Banner */}
                    {userLocation && (
                        <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs">
                            <div className="flex items-center gap-2 text-emerald-900 font-bold">
                                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                                <span>
                                    Current Location:{" "}
                                    <strong className="font-black">
                                        {userLocation.locality ? `${userLocation.locality}, ` : ""}
                                        {userLocation.city}
                                        {userLocation.state ? `, ${userLocation.state}` : ""}
                                    </strong>{" "}
                                    <span className="text-[10px] text-emerald-700 font-semibold">
                                        ({userLocation.source === "gps" ? "Exact GPS" : userLocation.source === "ip" ? "Auto Network" : "Selected"})
                                    </span>
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleClose}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-black text-white shrink-0 cursor-pointer"
                            >
                                Keep This
                            </button>
                        </div>
                    )}

                    {/* Primary 1-Click Auto Detect GPS Button */}
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                        <p className="text-xs text-slate-700 leading-relaxed font-medium">
                            Turn on <strong className="text-slate-950">Live Location Permission</strong> so{" "}
                            <strong className="text-slate-950">Bidwallah</strong> can automatically detect your exact city &amp; recommend verified bank auction &amp; direct properties near you.
                        </p>

                        {locationErrorMessage && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-2">
                                <p className="font-semibold leading-relaxed">{locationErrorMessage}</p>
                                <button
                                    type="button"
                                    onClick={detectLocationViaNetwork}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 px-3 py-1.5 text-[11px] font-black text-amber-400 cursor-pointer"
                                >
                                    <Navigation size={12} />
                                    <span>Auto-Detect City via Network (No Browser GPS Needed)</span>
                                </button>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <button
                                type="button"
                                onClick={() => requestUserLocation(false)}
                                disabled={locationStatus === "detecting"}
                                className="sm:col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 py-3 px-4 text-xs sm:text-sm font-black text-white shadow-md shadow-amber-500/20 transition cursor-pointer disabled:opacity-60"
                            >
                                {locationStatus === "detecting" ? (
                                    <>
                                        <RefreshCw size={16} className="animate-spin" />
                                        <span>Detecting Live GPS...</span>
                                    </>
                                ) : (
                                    <>
                                        <Navigation size={16} />
                                        <span>Allow Live Location (GPS)</span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={handleClose}
                                className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 py-3 px-3 text-xs font-bold text-slate-600 transition cursor-pointer"
                            >
                                Not Now
                            </button>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className="relative flex items-center py-0.5">
                        <div className="flex-grow border-t border-slate-200" />
                        <span className="mx-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            Or Select Your State &amp; City in 1 Click
                        </span>
                        <div className="flex-grow border-t border-slate-200" />
                    </div>

                    {/* State Dropdown + City Search */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <select
                            value={selectedState}
                            onChange={(e) => setSelectedState(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-amber-500 focus:bg-white cursor-pointer"
                        >
                            <option value="">All 36 States &amp; UTs (Popular Cities)</option>
                            {ALL_INDIAN_STATES.map((st) => (
                                <option key={st} value={st}>
                                    {st}
                                </option>
                            ))}
                        </select>

                        <div className="relative flex items-center">
                            <Search size={13} className="absolute left-3 text-slate-400 pointer-events-none" />
                            <input
                                type="text"
                                value={cityFilter}
                                onChange={(e) => setCityFilter(e.target.value)}
                                placeholder="Filter city name..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-amber-500 focus:bg-white"
                            />
                        </div>
                    </div>

                    {/* Quick City Grid */}
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-1">
                        {citiesToShow.slice(0, 24).map((city) => {
                            const isSelected = userLocation?.city?.toLowerCase() === city.toLowerCase();
                            return (
                                <button
                                    key={city}
                                    type="button"
                                    onClick={() => setManualUserLocation(city, selectedState)}
                                    className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition cursor-pointer truncate ${
                                        isSelected
                                            ? "border-slate-950 bg-slate-950 text-amber-400 shadow-2xs"
                                            : "border-slate-200/80 bg-slate-50/80 text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                                    }`}
                                >
                                    <MapPin size={11} className={isSelected ? "text-amber-400 shrink-0" : "text-amber-600 shrink-0"} />
                                    <span className="truncate">{city}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
