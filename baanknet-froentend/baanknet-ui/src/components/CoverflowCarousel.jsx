import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
    ChevronLeft,
    ChevronRight,
    MapPin,
    Landmark,
    TrendingDown,
    ShieldCheck,
    ArrowRight,
    Ruler,
    Pause,
    Play
} from "lucide-react";

const DEFAULT_COVERFLOW_PROPERTIES = [
    {
        id: "cf-1",
        title: "3 BHK Residential Flat in Salt Lake",
        bank: "State Bank of India",
        price: "₹48,50,000",
        originalValuation: "₹72,00,000",
        discount: "32% Below Circle Rate",
        type: "Residential Flat",
        possession: "Physical Possession",
        location: "Salt Lake Sector II, Kolkata",
        area: "1,350 sq.ft",
        emdBidDate: "Auction: Nov 18, 2026",
        image: "/properties/residential-flat.jpg",
        badge: "HOT SARFAESI DEAL",
        badgeColor: "bg-amber-500 text-slate-950",
        bankLogoColor: "bg-blue-600 text-white",
        query: "Salt Lake"
    },
    {
        id: "cf-2",
        title: "2,400 sq.ft Commercial IT Office",
        bank: "Punjab National Bank",
        price: "₹85,50,000",
        originalValuation: "₹1,30,00,000",
        discount: "35% Below Valuation",
        type: "Commercial Office",
        possession: "Physical Possession",
        location: "Rajarhat IT Corridor, Kolkata",
        area: "2,400 sq.ft",
        emdBidDate: "Auction: Nov 22, 2026",
        image: "/properties/commercial-office.jpg",
        badge: "PRIME COMMERCIAL",
        badgeColor: "bg-blue-500 text-white",
        bankLogoColor: "bg-amber-600 text-white",
        query: "Office"
    },
    {
        id: "cf-3",
        title: "6,500 sq.ft Industrial Warehouse",
        bank: "Bank of Baroda",
        price: "₹1,45,00,000",
        originalValuation: "₹2,05,00,000",
        discount: "28% Below Market",
        type: "Industrial Unit",
        possession: "Physical Possession",
        location: "Howrah Industrial Belt",
        area: "6,500 sq.ft",
        emdBidDate: "Auction: Nov 25, 2026",
        image: "/properties/industrial-warehouse.jpg",
        badge: "FACTORY / SHED",
        badgeColor: "bg-purple-600 text-white",
        bankLogoColor: "bg-orange-600 text-white",
        query: "Industrial"
    },
    {
        id: "cf-4",
        title: "4 BHK Independent House & Portico",
        bank: "Canara Bank",
        price: "₹1,95,00,000",
        originalValuation: "₹2,80,00,000",
        discount: "30% Instant Equity",
        type: "Independent House",
        possession: "Physical Possession",
        location: "EM Bypass Southern Corridor",
        area: "3,800 sq.ft",
        emdBidDate: "Auction: Dec 02, 2026",
        image: "/properties/independent-house.jpg",
        badge: "PRIME BUNGALOW",
        badgeColor: "bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950",
        bankLogoColor: "bg-sky-600 text-white",
        query: "House"
    },
    {
        id: "cf-5",
        title: "3,200 sq.ft Freehold Land Plot",
        bank: "Indian Bank",
        price: "₹36,00,000",
        originalValuation: "₹60,00,000",
        discount: "40% Below Circle Rate",
        type: "Freehold Land",
        possession: "Clean Title Deed",
        location: "New Town Action Area III",
        area: "3,200 sq.ft",
        emdBidDate: "Auction: Dec 05, 2026",
        image: "/properties/land-plot.jpg",
        badge: "HIGH GROWTH PLOT",
        badgeColor: "bg-emerald-600 text-white",
        bankLogoColor: "bg-indigo-600 text-white",
        query: "Land"
    },
    {
        id: "cf-6",
        title: "1,100 sq.ft Ground Floor Showroom",
        bank: "Union Bank of India",
        price: "₹62,00,000",
        originalValuation: "₹85,00,000",
        discount: "25% Below Market",
        type: "Retail Showroom",
        possession: "Symbolic Possession",
        location: "Park Street Extension, Kolkata",
        area: "1,100 sq.ft",
        emdBidDate: "Auction: Dec 08, 2026",
        image: "/properties/retail-showroom.jpg",
        badge: "RETAIL FOOTFALL",
        badgeColor: "bg-rose-600 text-white",
        bankLogoColor: "bg-red-600 text-white",
        query: "Retail"
    }
];

export default function CoverflowCarousel({ items: customItems = [], autoPlayInterval = 4200 }) {
    const navigate = useNavigate();
    const [activeIndex, setActiveIndex] = useState(0);
    const [isHovered, setIsHovered] = useState(false);
    const [isAutoPlayActive, setIsAutoPlayActive] = useState(true);
    const [stageWidth, setStageWidth] = useState(520);

    const items = customItems.length >= 6
        ? customItems.slice(0, 6)
        : [...customItems, ...DEFAULT_COVERFLOW_PROPERTIES.slice(customItems.length, 6)];
    const total = items.length;

    // Drag / Touch state with drag resistance tracking
    const [startX, setStartX] = useState(null);
    const [dragDistance, setDragDistance] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const hasDraggedRef = useRef(false);
    const containerRef = useRef(null);

    // Track real container width so 3D coverflow geometry adapts across mobile, tablet & split-desktop columns
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        const updateWidth = () => {
            if (el.clientWidth > 0) {
                setStageWidth(el.clientWidth);
            }
        };
        updateWidth();

        if (typeof ResizeObserver !== "undefined") {
            const observer = new ResizeObserver((entries) => {
                for (const entry of entries) {
                    const width = entry.contentRect?.width || el.clientWidth;
                    if (width > 0) setStageWidth(width);
                }
            });
            observer.observe(el);
            return () => observer.disconnect();
        }

        window.addEventListener("resize", updateWidth);
        return () => window.removeEventListener("resize", updateWidth);
    }, []);

    const nextSlide = useCallback(() => {
        setActiveIndex((prev) => (prev + 1) % total);
    }, [total]);

    const prevSlide = useCallback(() => {
        setActiveIndex((prev) => (prev === 0 ? total - 1 : prev - 1));
    }, [total]);

    // Auto-flow timer with hover pause
    useEffect(() => {
        if (!isAutoPlayActive || isHovered || isDragging) return;
        const timer = setInterval(() => {
            nextSlide();
        }, autoPlayInterval);
        return () => clearInterval(timer);
    }, [isAutoPlayActive, isHovered, isDragging, autoPlayInterval, nextSlide]);

    // Touch event handlers
    const handleTouchStart = (e) => {
        setStartX(e.touches[0].clientX);
        setDragDistance(0);
        setIsDragging(true);
        hasDraggedRef.current = false;
    };

    const handleTouchMove = (e) => {
        if (startX === null) return;
        const currentX = e.touches[0].clientX;
        const diff = currentX - startX;
        setDragDistance(diff);
        if (Math.abs(diff) > 8) {
            hasDraggedRef.current = true;
        }
    };

    const handleTouchEnd = () => {
        const swipeThreshold = stageWidth < 380 ? 30 : 40;
        if (dragDistance > swipeThreshold) {
            prevSlide();
        } else if (dragDistance < -swipeThreshold) {
            nextSlide();
        }
        setStartX(null);
        setDragDistance(0);
        setIsDragging(false);
        setTimeout(() => {
            hasDraggedRef.current = false;
        }, 80);
    };

    // Mouse drag handlers
    const handleMouseDown = (e) => {
        setStartX(e.clientX);
        setDragDistance(0);
        setIsDragging(true);
        hasDraggedRef.current = false;
    };

    const handleMouseMove = (e) => {
        if (!isDragging || startX === null) return;
        const diff = e.clientX - startX;
        setDragDistance(diff);
        if (Math.abs(diff) > 8) {
            hasDraggedRef.current = true;
        }
    };

    const handleMouseUp = () => {
        if (isDragging) {
            if (dragDistance > 40) {
                prevSlide();
            } else if (dragDistance < -40) {
                nextSlide();
            }
        }
        setStartX(null);
        setDragDistance(0);
        setIsDragging(false);
        setTimeout(() => {
            hasDraggedRef.current = false;
        }, 80);
    };

    // Keyboard navigation listener (Left / Right arrow keys)
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "ArrowLeft") {
                prevSlide();
            } else if (e.key === "ArrowRight") {
                nextSlide();
            }
        };

        const container = containerRef.current;
        if (container) {
            container.addEventListener("keydown", handleKeyDown);
            return () => container.removeEventListener("keydown", handleKeyDown);
        }
    }, [prevSlide, nextSlide]);

    // Responsive 3D geometry parameters based on live container width
    const isCompact = stageWidth < 380;
    const isMedium = stageWidth >= 380 && stageWidth < 520;
    const spreadPrimary = isCompact ? 34 : isMedium ? 42 : 48;
    const spreadSecondary = isCompact ? 18 : isMedium ? 22 : 26;
    const baseZ = isCompact ? 35 : isMedium ? 60 : 85;
    const stepZ = isCompact ? 95 : isMedium ? 115 : 135;
    const maxRotateY = isCompact ? 38 : isMedium ? 44 : 50;
    const stepRotateY = isCompact ? 28 : isMedium ? 32 : 35;
    const perspectivePx = isCompact ? 900 : isMedium ? 1050 : 1200;

    // Normalized drag shift between -0.6 and +0.6 for responsive real-time follower motion
    const dragDivisor = isCompact ? 180 : 240;
    const dragShift = isDragging ? Math.max(-0.6, Math.min(0.6, dragDistance / dragDivisor)) : 0;

    return (
        <div
            ref={containerRef}
            tabIndex={0}
            className="relative w-full max-w-full select-none outline-none focus:ring-1 focus:ring-amber-400/50 rounded-3xl touch-pan-y"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => {
                setIsHovered(false);
                handleMouseUp();
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
        >
            {/* Top Atmospheric Ambient Glow Behind Carousel */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] xs:w-[340px] sm:w-[480px] h-[260px] xs:h-[340px] sm:h-[440px] bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.18)_0%,rgba(251,191,36,0.10)_40%,transparent_75%)] rounded-full blur-[60px] sm:blur-[80px] pointer-events-none -z-10" />

            {/* Dual-Layer Ground Contact & Ambient Floor Cast Shadow */}
            <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 w-40 xs:w-48 sm:w-64 h-4 sm:h-5 bg-slate-950/20 blur-lg rounded-full pointer-events-none z-0" />
            <div className="absolute bottom-0 sm:bottom-1 left-1/2 -translate-x-1/2 w-52 xs:w-64 sm:w-88 h-7 sm:h-9 bg-gradient-to-r from-transparent via-amber-500/22 to-transparent blur-2xl rounded-full pointer-events-none z-0" />

            {/* 3D Coverflow Stage */}
            <div
                className="relative h-[350px] xs:h-[395px] sm:h-[450px] md:h-[470px] lg:h-[435px] xl:h-[475px] 2xl:h-[495px] w-full flex items-center justify-center overflow-x-clip sm:overflow-visible coverflow-stage"
                style={{
                    perspective: `${perspectivePx}px`
                }}
            >
                {/* Smooth Horizontal Stage Edge Fade Vignettes */}
                <div className="absolute inset-y-0 -left-1 w-4 xs:w-7 sm:w-12 bg-gradient-to-r from-slate-50/85 via-slate-50/35 to-transparent pointer-events-none z-30" />
                <div className="absolute inset-y-0 -right-1 w-4 xs:w-7 sm:w-12 bg-gradient-to-l from-slate-50/85 via-slate-50/35 to-transparent pointer-events-none z-30" />

                {items.map((item, index) => {
                    // Compute symmetrical circular distance (-N/2 to N/2)
                    let rawOffset = index - activeIndex;
                    while (rawOffset > total / 2) rawOffset -= total;
                    while (rawOffset < -total / 2) rawOffset += total;

                    const effectiveOffset = rawOffset + dragShift;
                    const absOffset = Math.abs(effectiveOffset);
                    const isCenter = Math.abs(rawOffset) === 0;
                    const sign = effectiveOffset >= 0 ? 1 : -1;

                    // Calculate continuous 3D transformation values adapted to viewport width
                    let translateXPercent = 0;
                    if (absOffset <= 1) {
                        translateXPercent = effectiveOffset * spreadPrimary;
                    } else {
                        translateXPercent = sign * (spreadPrimary + (absOffset - 1) * spreadSecondary);
                    }

                    const translateZPx = Math.round(baseZ - absOffset * stepZ);
                    const rotateYDeg = Math.round(-sign * Math.min(maxRotateY, absOffset * stepRotateY));
                    const scale = +(Math.max(0.62, 1 - absOffset * 0.15)).toFixed(3);
                    const opacity = absOffset <= 2.2 ? +(Math.max(0, 1 - absOffset * 0.35)).toFixed(2) : 0;
                    const brightness = Math.max(50, Math.round(100 - absOffset * 22));
                    const zIndex = Math.round(30 - absOffset * 10);

                    // Smooth, continuous multi-layer shadow calculated dynamically based on 3D distance
                    const shadowY = Math.round(Math.max(6, 22 - absOffset * 9));
                    const shadowBlur = Math.round(Math.max(14, 44 - absOffset * 16));
                    const darkOpacity = +(Math.max(0.10, 0.30 - absOffset * 0.10)).toFixed(3);
                    const amberOpacity = +(Math.max(0, 0.22 - absOffset * 0.15)).toFixed(3);
                    const dynamicBoxShadow = `0 ${shadowY}px ${shadowBlur}px -8px rgba(15, 23, 42, ${darkOpacity}), 0 ${Math.round(shadowY * 0.7)}px ${Math.round(shadowBlur * 0.65)}px -6px rgba(245, 158, 11, ${amberOpacity})`;

                    return (
                        <div
                            key={item.id}
                            onClick={(e) => {
                                if (hasDraggedRef.current) {
                                    e.preventDefault();
                                    return;
                                }
                                if (isCenter) {
                                    if (item.href) {
                                        navigate(item.href);
                                    } else {
                                        navigate(`/search?q=${encodeURIComponent(item.query || item.title)}`);
                                    }
                                } else {
                                    setActiveIndex(index);
                                }
                            }}
                            className={`absolute top-1.5 sm:top-2 w-[215px] xs:w-[250px] sm:w-[285px] md:w-[305px] lg:w-[275px] xl:w-[310px] 2xl:w-[330px] h-[315px] xs:h-[355px] sm:h-[405px] md:h-[420px] lg:h-[390px] xl:h-[425px] 2xl:h-[440px] rounded-2xl sm:rounded-3xl overflow-hidden cursor-pointer select-none preserve-3d group ${
                                isDragging ? "coverflow-card-dragging" : "coverflow-card"
                            } ${
                                isCenter
                                    ? "ring-2 ring-amber-400/90"
                                    : "hover:ring-1 hover:ring-amber-300/60"
                            }`}
                            style={{
                                transform: `translate3d(${translateXPercent}%, 0px, ${translateZPx}px) rotateY(${rotateYDeg}deg) scale(${scale})`,
                                zIndex,
                                opacity,
                                filter: `brightness(${brightness}%)`,
                                boxShadow: dynamicBoxShadow,
                                pointerEvents: absOffset <= 2.2 ? "auto" : "none"
                            }}
                        >
                            {/* Card Background Image */}
                            <img
                                src={item.image}
                                alt={item.title}
                                draggable={false}
                                onError={(e) => {
                                    if (!e.currentTarget.src.endsWith("/properties/residential-flat.jpg")) {
                                        e.currentTarget.src = "/properties/residential-flat.jpg";
                                    }
                                }}
                                className="absolute inset-0 h-full w-full object-cover object-center pointer-events-none transition-transform duration-700 group-hover:scale-105"
                                loading={index <= 2 ? "eager" : "lazy"}
                            />

                            {/* Deep Luxury Gradient Overlays */}
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-slate-950/20 pointer-events-none" />
                            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-transparent to-transparent opacity-80 pointer-events-none" />

                            {/* Top Badges Row */}
                            <div className="absolute top-2.5 inset-x-2.5 xs:top-3 xs:inset-x-3 sm:top-3.5 sm:inset-x-3.5 flex items-start justify-between gap-1 xs:gap-1.5 sm:gap-2 z-20">
                                {/* Bank Tag */}
                                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl bg-slate-950/90 border border-slate-700/80 backdrop-blur-md px-1.5 xs:px-2 sm:px-2.5 py-0.5 sm:py-1 text-[9px] xs:text-[10px] sm:text-[11px] font-black text-amber-400 shadow-lg min-w-0">
                                    <Landmark size={11} className="text-amber-400 shrink-0" />
                                    <span className="truncate max-w-[82px] xs:max-w-[105px] sm:max-w-[125px]">{item.bank}</span>
                                </div>

                                {/* Discount / Value Tag */}
                                <div className="inline-flex items-center gap-0.5 xs:gap-1 rounded-lg sm:rounded-xl bg-emerald-500/90 backdrop-blur-md px-1.5 xs:px-2 sm:px-2.5 py-0.5 sm:py-1 text-[8px] xs:text-[9px] sm:text-[10px] font-black text-white shadow-lg shrink-0">
                                    <TrendingDown size={10} className="shrink-0" />
                                    <span className="truncate max-w-[88px] xs:max-w-[110px] sm:max-w-none">{item.discount}</span>
                                </div>
                            </div>

                            {/* Center Beacon (Only when active) */}
                            {isCenter && (
                                <div className="absolute top-10 xs:top-11 sm:top-13 right-2.5 xs:right-3 sm:right-3.5 z-20 animate-fade-in">
                                    <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-slate-950/80 border border-amber-500/40 backdrop-blur-md px-2 sm:px-2.5 py-0.5 text-[8px] xs:text-[9px] sm:text-[10px] font-bold text-amber-300 shadow-md">
                                        <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 animate-pulse" />
                                        <span>SARFAESI Verified</span>
                                    </div>
                                </div>
                            )}

                            {/* Bottom Card Content Box */}
                            <div className="absolute bottom-0 inset-x-0 p-3 xs:p-3.5 sm:p-4.5 xl:p-5 z-20 space-y-1 xs:space-y-1.5 sm:space-y-2">
                                {/* Property Category & Possession Type */}
                                <div className="flex items-center justify-between gap-1.5 text-[9px] xs:text-[10px] sm:text-[11px] text-amber-300 font-bold">
                                    <span className="rounded-md bg-amber-500/15 border border-amber-400/30 px-1.5 sm:px-2 py-0.5 text-[8px] xs:text-[9px] sm:text-[10px] text-amber-300 truncate">
                                        {item.type}
                                    </span>
                                    <span className="flex items-center gap-1 text-[8px] xs:text-[9px] sm:text-[10px] text-slate-300 font-semibold truncate">
                                        <ShieldCheck size={10} className="text-emerald-400 shrink-0" />
                                        <span className="truncate">{item.possession}</span>
                                    </span>
                                </div>

                                {/* Property Title */}
                                <h3 className="text-xs xs:text-[13px] sm:text-base font-black text-white leading-tight line-clamp-1 group-hover:text-amber-300 transition-colors">
                                    {item.title}
                                </h3>

                                {/* Location */}
                                <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] xs:text-[11px] sm:text-xs text-slate-300 font-medium">
                                    <MapPin size={11} className="text-amber-400 shrink-0" />
                                    <span className="truncate">{item.location}</span>
                                </div>

                                {/* Price & Area Card Footer */}
                                <div className="pt-1 xs:pt-1.5 sm:pt-2 mt-0.5 sm:mt-1 border-t border-slate-700/80 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="text-[8px] xs:text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                            Reserve Price
                                        </div>
                                        <div className="text-xs xs:text-sm sm:text-lg font-black text-emerald-400 truncate">
                                            {item.price}
                                        </div>
                                    </div>

                                    <div className="text-right shrink-0">
                                        <div className="text-[8px] xs:text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
                                            <Ruler size={9} className="text-amber-400" />
                                            <span>Area</span>
                                        </div>
                                        <div className="text-[11px] xs:text-xs sm:text-sm font-bold text-slate-200">
                                            {item.area}
                                        </div>
                                    </div>
                                </div>

                                {/* Center Click-to-Inspect CTA */}
                                {isCenter && (
                                    <div className="pt-0.5 sm:pt-1 animate-scale-up">
                                        <div className="w-full py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-slate-950 font-black text-[10px] xs:text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/25 transition-all">
                                            <span className="truncate">View Factsheet & Notice</span>
                                            <ArrowRight size={12} className="shrink-0" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}

                {/* Left Navigation Chevron Button */}
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        prevSlide();
                    }}
                    className="absolute left-0.5 xs:left-1.5 sm:left-2 top-1/2 -translate-y-1/2 z-40 h-8 w-8 xs:h-9 xs:w-9 sm:h-11 sm:w-11 rounded-full bg-slate-950/85 hover:bg-slate-950 text-amber-400 hover:text-white border border-amber-500/40 hover:border-amber-400 flex items-center justify-center shadow-xl hover:shadow-amber-500/20 backdrop-blur-md transition-all duration-200 hover:scale-110 active:scale-90 cursor-pointer touch-manipulation"
                    aria-label="Previous Coverflow Slide"
                >
                    <ChevronLeft className="w-4 h-4 xs:w-5 xs:h-5 sm:w-[22px] sm:h-[22px]" />
                </button>

                {/* Right Navigation Chevron Button */}
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        nextSlide();
                    }}
                    className="absolute right-0.5 xs:right-1.5 sm:right-2 top-1/2 -translate-y-1/2 z-40 h-8 w-8 xs:h-9 xs:w-9 sm:h-11 sm:w-11 rounded-full bg-slate-950/85 hover:bg-slate-950 text-amber-400 hover:text-white border border-amber-500/40 hover:border-amber-400 flex items-center justify-center shadow-xl hover:shadow-amber-500/20 backdrop-blur-md transition-all duration-200 hover:scale-110 active:scale-90 cursor-pointer touch-manipulation"
                    aria-label="Next Coverflow Slide"
                >
                    <ChevronRight className="w-4 h-4 xs:w-5 xs:h-5 sm:w-[22px] sm:h-[22px]" />
                </button>
            </div>

            {/* Bottom Controls: Pill Indicators, Counter, & Auto-Play Toggle */}
            <div className="mt-2 sm:mt-3 flex items-center justify-between gap-2 px-2 xs:px-4 sm:px-6">
                {/* Auto Play Indicator */}
                <button
                    type="button"
                    onClick={() => setIsAutoPlayActive(!isAutoPlayActive)}
                    className="inline-flex items-center gap-1 xs:gap-1.5 text-[10px] xs:text-[11px] font-bold text-slate-500 hover:text-amber-700 transition cursor-pointer shrink-0"
                    title={isAutoPlayActive ? "Pause Auto Flow" : "Start Auto Flow"}
                >
                    {isAutoPlayActive ? (
                        <>
                            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Auto Flow</span>
                            <Pause size={11} className="text-slate-400" />
                        </>
                    ) : (
                        <>
                            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-slate-300" />
                            <span>Paused</span>
                            <Play size={11} className="text-slate-400" />
                        </>
                    )}
                </button>

                {/* Coverflow Dots / Pill Navigation */}
                <div className="flex items-center gap-1 xs:gap-1.5">
                    {items.map((_, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveIndex(idx)}
                            className={`h-1.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer ${
                                activeIndex === idx
                                    ? "w-5 xs:w-6 sm:w-7 bg-gradient-to-r from-amber-500 to-amber-600 shadow-sm shadow-amber-500/40"
                                    : "w-1.5 sm:w-2 bg-slate-300 hover:bg-slate-400"
                            }`}
                            aria-label={`Jump to slide ${idx + 1}`}
                        />
                    ))}
                </div>

                {/* Slide Counter */}
                <div className="text-[10px] xs:text-[11px] font-bold text-slate-500 shrink-0">
                    <span className="text-slate-900 font-black">{activeIndex + 1}</span> of {total}
                </div>
            </div>
        </div>
    );
}
