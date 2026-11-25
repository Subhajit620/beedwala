import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import {
    reverseGeocodeCoordinates,
    detectApproximateLocationByIp,
    findStateForCity
} from "../utils/indiaLocations";

const AppContext = createContext();

export function AppProvider({ children }) {
    // 1. Saved Watchlist State (persisted in localStorage)
    const [savedProperties, setSavedProperties] = useState(() => {
        try {
            const local = localStorage.getItem("bidwallah_saved_properties") || localStorage.getItem("baanknet_saved_properties");
            return local ? JSON.parse(local) : [];
        } catch (e) {
            console.error("Error reading saved properties from localStorage:", e);
            return [];
        }
    });

    const [isWatchlistOpen, setIsWatchlistOpen] = useState(false);

    useEffect(() => {
        try {
            localStorage.setItem("bidwallah_saved_properties", JSON.stringify(savedProperties));
        } catch (e) {
            console.error("Error saving properties to localStorage:", e);
        }
    }, [savedProperties]);

    // 2. Visitor Lead Sign-In State (persisted in localStorage)
    const [visitorUser, setVisitorUser] = useState(() => {
        try {
            const raw = localStorage.getItem("bidwallah_visitor_user");
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    const [isVisitorLoginOpen, setIsVisitorLoginOpen] = useState(false);
    const [visitorLoginMandatory, setVisitorLoginMandatory] = useState(false);
    const [visitorCountdown, setVisitorCountdown] = useState(60);
    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

    // 1-minute (60-second) website timer: when visitor is not signed in, count down 60s and then pop up the mandatory login gate
    useEffect(() => {
        if (visitorUser || isLocationModalOpen) return;

        const interval = setInterval(() => {
            if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
                return;
            }
            setVisitorCountdown((prev) => {
                if (prev <= 1) {
                    clearInterval(interval);
                    setIsVisitorLoginOpen(true);
                    setVisitorLoginMandatory(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [visitorUser, isLocationModalOpen]);

    // 3. Global Toast Notifications
    const [toasts, setToasts] = useState([]);
    const toastSeqRef = useRef(0);

    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const addToast = useCallback((message, type = "info") => {
        toastSeqRef.current += 1;
        const id = `toast_${toastSeqRef.current}`;
        setToasts((prev) => [...prev, { id, message, type }]);

        setTimeout(() => {
            removeToast(id);
        }, 4000);
    }, [removeToast]);

    const loginVisitor = useCallback((userData) => {
        try {
            localStorage.setItem("bidwallah_visitor_user", JSON.stringify(userData));
        } catch (e) {
            console.error("Error saving visitor user:", e);
        }
        setVisitorUser(userData);
        setIsVisitorLoginOpen(false);
        setVisitorLoginMandatory(false);
        addToast(`Welcome, ${userData.name}! All properties are now unlocked.`, "success");
    }, [addToast]);

    const logoutVisitor = useCallback(() => {
        try {
            localStorage.removeItem("bidwallah_visitor_user");
        } catch (e) {
            console.error("Error removing visitor user:", e);
        }
        setVisitorUser(null);
        setVisitorCountdown(60);
        setIsVisitorLoginOpen(false);
        setVisitorLoginMandatory(false);
        addToast("Signed out. Sign in again to view properties.", "info");
    }, [addToast]);

    const openVisitorLogin = useCallback((mandatory = false) => {
        if (mandatory) setVisitorLoginMandatory(true);
        setIsVisitorLoginOpen(true);
    }, []);

    const getPropKey = (p) => p?.sourcePropertyId || p?.propertyUniqueId || p?._id;

    const isSaved = (propertyId) => {
        return savedProperties.some((p) => getPropKey(p) === propertyId);
    };

    const toggleSaveProperty = (property) => {
        const id = getPropKey(property);
        if (isSaved(id)) {
            setSavedProperties((prev) => prev.filter((p) => getPropKey(p) !== id));
            addToast(`Removed from saved properties`, "info");
        } else {
            setSavedProperties((prev) => [property, ...prev]);
            addToast(`Added to saved properties`, "success");
        }
    };

    const clearWatchlist = () => {
        setSavedProperties([]);
        addToast("Watchlist cleared", "info");
    };

    // 4. Comparison System (up to 4 properties)
    const [comparedProperties, setComparedProperties] = useState([]);
    const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

    const isCompared = (propertyId) => {
        return comparedProperties.some((p) => getPropKey(p) === propertyId);
    };

    const toggleCompareProperty = (property) => {
        const id = getPropKey(property);
        if (isCompared(id)) {
            setComparedProperties((prev) => prev.filter((p) => getPropKey(p) !== id));
            addToast(`Removed from comparison`, "info");
        } else {
            if (comparedProperties.length >= 4) {
                addToast("You can compare up to 4 properties at a time", "warning");
                return;
            }
            setComparedProperties((prev) => [...prev, property]);
            addToast(`Added to comparison tray (${comparedProperties.length + 1}/4)`, "success");
        }
    };

    const clearCompare = () => {
        setComparedProperties([]);
        addToast("Comparison cleared", "info");
    };

    // 5. User Geolocation State (persisted in localStorage & auto-prompted on first open)
    const [userLocation, setUserLocation] = useState(() => {
        try {
            const raw = localStorage.getItem("bidwallah_user_location");
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });
    const [locationStatus, setLocationStatus] = useState(() => {
        try {
            return localStorage.getItem("bidwallah_user_location") ? "granted" : "idle";
        } catch {
            return "idle";
        }
    });
    const [locationErrorMessage, setLocationErrorMessage] = useState("");
    const geoRequestedRef = useRef(false);

    const requestUserLocation = useCallback(
        async (silent = false) => {
            setLocationErrorMessage("");
            if (typeof window === "undefined" || !("geolocation" in navigator)) {
                setLocationStatus("unsupported");
                if (!silent) {
                    setLocationErrorMessage("Geolocation is not supported by your browser. Please select your city below.");
                    addToast("Geolocation is not supported by your browser.", "warning");
                }
                return;
            }

            setLocationStatus("detecting");

            const getPos = (opts) =>
                new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, opts));

            let pos = null;
            let lastErr = null;
            try {
                // 1st attempt: precise GPS
                pos = await getPos({ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
            } catch (err1) {
                lastErr = err1;
                if (err1?.code !== 1) {
                    try {
                        // 2nd attempt: faster Wi-Fi / network location (works indoors & on desktops without GPS)
                        pos = await getPos({ enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 });
                    } catch (err2) {
                        lastErr = err2;
                    }
                }
            }

            if (pos && pos.coords) {
                const { latitude, longitude } = pos.coords;
                const resolved = await reverseGeocodeCoordinates(latitude, longitude);
                const locObj = {
                    city: resolved.city,
                    state: resolved.state,
                    locality: resolved.locality || "",
                    latitude,
                    longitude,
                    source: "gps",
                    detectedAt: new Date().toISOString()
                };
                setUserLocation(locObj);
                setLocationStatus("granted");
                setLocationErrorMessage("");
                setIsLocationModalOpen(false);
                try {
                    localStorage.setItem("bidwallah_user_location", JSON.stringify(locObj));
                    sessionStorage.setItem("bidwallah_location_prompted", "true");
                } catch {}
                addToast(
                    `📍 Live GPS Location: ${locObj.locality ? `${locObj.locality}, ` : ""}${locObj.city}${
                        locObj.state ? `, ${locObj.state}` : ""
                    }`,
                    "success"
                );
                return;
            }

            if (lastErr?.code === 1) {
                setLocationStatus("denied");
                if (!silent) {
                    setLocationErrorMessage(
                        "Browser Location Permission is blocked. Click the lock/tune icon next to the URL bar in your browser, set Location to 'Allow', and try again — or use Smart Network Detect / select your city below."
                    );
                    addToast("Location permission is blocked in browser settings.", "warning");
                }
                return;
            }

            // Code 2 or 3: Browser allowed permission, but OS/Desktop GPS hardware could not get a satellite fix -> Automatically resolve via network location!
            const ipLoc = await detectApproximateLocationByIp();
            if (ipLoc) {
                const locObj = {
                    city: ipLoc.city,
                    state: ipLoc.state,
                    locality: "",
                    latitude: ipLoc.latitude,
                    longitude: ipLoc.longitude,
                    source: "gps",
                    detectedAt: new Date().toISOString()
                };
                setUserLocation(locObj);
                setLocationStatus("granted");
                setLocationErrorMessage("");
                setIsLocationModalOpen(false);
                try {
                    localStorage.setItem("bidwallah_user_location", JSON.stringify(locObj));
                    sessionStorage.setItem("bidwallah_location_prompted", "true");
                } catch {}
                addToast(`📍 Location detected: ${locObj.city}, ${locObj.state}`, "success");
                return;
            }
            setLocationStatus("error");
            if (!silent) {
                setLocationErrorMessage("Could not read GPS signal from your device. Please select your city below.");
            }
        },
        [addToast]
    );

    const detectLocationViaNetwork = useCallback(async () => {
        setLocationStatus("detecting");
        setLocationErrorMessage("");
        const ipLoc = await detectApproximateLocationByIp();
        if (ipLoc) {
            const locObj = {
                city: ipLoc.city,
                state: ipLoc.state,
                locality: "",
                latitude: ipLoc.latitude,
                longitude: ipLoc.longitude,
                source: "network",
                detectedAt: new Date().toISOString()
            };
            setUserLocation(locObj);
            setLocationStatus("granted");
            setIsLocationModalOpen(false);
            try {
                localStorage.setItem("bidwallah_user_location", JSON.stringify(locObj));
                sessionStorage.setItem("bidwallah_location_prompted", "true");
            } catch {}
            addToast(`📍 Location detected: ${locObj.city}, ${locObj.state}`, "success");
        } else {
            setLocationStatus("error");
            setLocationErrorMessage("Unable to auto-detect network location. Please click your city below.");
        }
    }, [addToast]);

    const setManualUserLocation = useCallback(
        (city, state = "") => {
            if (!city) {
                setUserLocation(null);
                setLocationStatus("idle");
                try {
                    localStorage.removeItem("bidwallah_user_location");
                } catch {}
                return;
            }
            const resolvedState = state || findStateForCity(city);
            const locObj = {
                city,
                state: resolvedState,
                locality: "",
                manual: true,
                source: "manual",
                detectedAt: new Date().toISOString()
            };
            setUserLocation(locObj);
            setLocationStatus("granted");
            setIsLocationModalOpen(false);
            try {
                localStorage.setItem("bidwallah_user_location", JSON.stringify(locObj));
                sessionStorage.setItem("bidwallah_location_prompted", "true");
            } catch {}
            addToast(`📍 Showing property recommendations for ${city}${resolvedState ? `, ${resolvedState}` : ""}`, "success");
        },
        [addToast]
    );

    // Whenever the page loads/reloads on any public route, directly trigger the native browser location permission prompt
    useEffect(() => {
        if (geoRequestedRef.current) return;
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) return;
        geoRequestedRef.current = true;

        const timer = setTimeout(() => {
            requestUserLocation(true);
        }, 100);
        return () => clearTimeout(timer);
    }, [requestUserLocation]);

    return (
        <AppContext.Provider
            value={{
                // Visitor Auth & Lead Gate
                visitorUser,
                isVisitorLoginOpen,
                setIsVisitorLoginOpen,
                visitorLoginMandatory,
                setVisitorLoginMandatory,
                visitorCountdown,
                loginVisitor,
                logoutVisitor,
                openVisitorLogin,

                // Watchlist
                savedProperties,
                isSaved,
                toggleSaveProperty,
                clearWatchlist,
                isWatchlistOpen,
                setIsWatchlistOpen,

                // Compare
                comparedProperties,
                isCompared,
                toggleCompareProperty,
                clearCompare,
                isCompareModalOpen,
                setIsCompareModalOpen,

                // Toast
                toasts,
                addToast,
                removeToast,

                // User Geolocation & Nearby Recommendations
                userLocation,
                locationStatus,
                locationErrorMessage,
                isLocationModalOpen,
                setIsLocationModalOpen,
                requestUserLocation,
                detectLocationViaNetwork,
                setManualUserLocation
            }}
        >
            {children}
        </AppContext.Provider>
    );
}

export function useApp() {
    const context = useContext(AppContext);
    if (!context) {
        throw new Error("useApp must be used within an AppProvider");
    }
    return context;
}
