import React, { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams, Link, useNavigate } from "react-router-dom";
import {
    MapPin,
    BedDouble,
    Bath,
    Ruler,
    Armchair,
    ShieldCheck,
    Phone,
    MessageSquare,
    Calendar,
    Heart,
    Share2,
    Flag,
    ArrowLeft,
    CheckCircle2,
    Sparkles,
    Compass,
    Car,
    Layers,
    Clock,
    UserCheck,
    Send,
    X,
    FileCheck,
    FileCheck2,
    Users,
    Briefcase,
    Scale,
    Printer,
    Copy,
    Train,
    GraduationCap,
    Stethoscope,
    ShoppingBag,
    TrendingUp
} from "lucide-react";
import {
    fetchMarketplaceListingById,
    submitMarketplaceEnquiry,
    submitRentalApplication,
    startMarketplaceConversation,
    fetchMarketplaceMessages,
    sendMarketplaceMessage,
    toggleMarketplaceFavorite,
    submitMarketplaceReport,
    getMarketplaceToken,
    getStoredMarketplaceUser,
    getComparedMarketplaceItems,
    toggleCompareMarketplaceItem,
    getRentalCategoryFromListing,
    RENTAL_CATEGORY_CHAT_PRESETS
} from "../services/marketplaceService";
import MarketplaceCard from "../components/marketplace/MarketplaceCard";
import MarketplaceAuthModal from "../components/marketplace/MarketplaceAuthModal";
import MarketplaceFinancialCalculator from "../components/marketplace/MarketplaceFinancialCalculator";
import MarketplaceCompareTray from "../components/marketplace/MarketplaceCompareTray";
import { useApp } from "../context/AppContext";
import { formatINR } from "../utils/formatters";

export default function MarketplaceDetail() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { addToast, visitorUser } = useApp();

    const [listing, setListing] = useState(null);
    const [similar, setSimilar] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activePhotoIdx, setActivePhotoIdx] = useState(0);
    const [isSaved, setIsSaved] = useState(false);
    const [unlockedOwner, setUnlockedOwner] = useState(null);

    // Modals: Apply for Rent, Enquiry/Visit, Quick Chat, Report, Auth
    const [applyModalOpen, setApplyModalOpen] = useState(false);
    const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
    const [enquiryMode, setEnquiryMode] = useState("contact"); // "contact" | "visit"
    const [chatModalOpen, setChatModalOpen] = useState(false);
    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [authModalOpen, setAuthModalOpen] = useState(false);
    const [pendingProtectedAction, setPendingProtectedAction] = useState(null);

    const [applyForm, setApplyForm] = useState({
        applicantName: "",
        phone: "",
        email: "",
        preferredMoveInDate: "",
        occupantsCount: 2,
        employmentStatus: "Salaried Professional",
        message: "",
        preferredVisitDate: ""
    });
    const [submittingApplication, setSubmittingApplication] = useState(false);

    const [enqForm, setEnqForm] = useState({
        name: "",
        phone: "",
        email: "",
        message: "",
        preferredContactMethod: "Phone",
        preferredVisitDate: "",
        preferredVisitTime: "11:00 AM"
    });
    const [submittingEnq, setSubmittingEnq] = useState(false);

    const [chatText, setChatText] = useState("");
    const [chatOffer, setChatOffer] = useState("");
    const [sendingChat, setSendingChat] = useState(false);
    const [modalConversation, setModalConversation] = useState(null);
    const [modalMessages, setModalMessages] = useState([]);
    const [loadingModalChat, setLoadingModalChat] = useState(false);

    const [reportReason, setReportReason] = useState("Wrong Price / Details");
    const [reportDetails, setReportDetails] = useState("");

    const loadDetail = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetchMarketplaceListingById(id);
            if (res?.success && res.data) {
                setListing(res.data);
                setSimilar(res.similar || []);
                setActivePhotoIdx(0);
                if (res.data.ownerPhone) {
                    setUnlockedOwner({
                        name: res.data.ownerName,
                        phone: res.data.ownerPhone,
                        postedByRole: res.data.postedByRole,
                        agencyName: res.data.agencyName
                    });
                }
                document.title = `${res.data.title} | Bidwallah Marketplace`;
            }
        } catch {
            addToast("Unable to load property details.", "error");
        } finally {
            setLoading(false);
        }
    }, [id, addToast]);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- load listing detail on id change
        loadDetail();
    }, [loadDetail]);

    // Pre-fill enquiry & rental application forms from signed-in user
    useEffect(() => {
        const mktUser = getStoredMarketplaceUser() || visitorUser;
        if (mktUser) {
            // oxlint-disable-next-line react/set-state-in-effect -- pre-populate enquiry contact info from user session
            setEnqForm((prev) => ({
                ...prev,
                name: prev.name || mktUser.name || "",
                phone: prev.phone || mktUser.phone || "",
                email: prev.email || mktUser.email || ""
            }));
            setApplyForm((prev) => ({
                ...prev,
                applicantName: prev.applicantName || mktUser.name || "",
                phone: prev.phone || mktUser.phone || "",
                email: prev.email || mktUser.email || ""
            }));
        }
    }, [visitorUser]);

    const loadModalChatThread = useCallback(async (targetListing) => {
        if (!targetListing?._id) return;
        try {
            setLoadingModalChat(true);
            const res = await startMarketplaceConversation({
                listingId: targetListing._id
            });
            if (res?.data) {
                setModalConversation(res.data);
                if (Array.isArray(res.messages)) {
                    setModalMessages(res.messages);
                } else {
                    const msgRes = await fetchMarketplaceMessages(res.data._id);
                    setModalMessages(msgRes?.data || []);
                }
            }
        } catch {} finally {
            setLoadingModalChat(false);
        }
    }, []);

    const triggerProtectedAction = useCallback(
        (actionType) => {
            if (!getMarketplaceToken() && !getStoredMarketplaceUser()) {
                setPendingProtectedAction(actionType);
                setAuthModalOpen(true);
                return false;
            }
            if (actionType === "apply") {
                setApplyModalOpen(true);
            } else if (actionType === "contact") {
                setEnquiryMode("contact");
                setEnquiryModalOpen(true);
            } else if (actionType === "visit") {
                setEnquiryMode("visit");
                setEnquiryModalOpen(true);
            } else if (actionType === "chat") {
                setChatText((prev) =>
                    prev ||
                    `Hi ${listing?.ownerName || "Owner"}, I am interested in renting "${listing?.title || "this property"}". Is it still available?`
                );
                setChatModalOpen(true);
                if (listing) {
                    loadModalChatThread(listing);
                }
            }
            return true;
        },
        [listing, loadModalChatThread]
    );

    // Open modal automatically if ?action=apply, ?action=chat, ?action=contact, or ?action=visit
    useEffect(() => {
        if (!listing) return;
        const action = searchParams.get("action");
        if (action && ["apply", "chat", "contact", "visit"].includes(action)) {
            // oxlint-disable-next-line react/set-state-in-effect -- open requested action modal or auth prompt from URL query parameter
            triggerProtectedAction(action);
        }
    }, [listing, searchParams, triggerProtectedAction]);

    const handleToggleSave = async () => {
        if (!getMarketplaceToken() && !getStoredMarketplaceUser()) {
            setPendingProtectedAction("save");
            setAuthModalOpen(true);
            return;
        }
        if (!listing) return;
        try {
            const res = await toggleMarketplaceFavorite(listing._id);
            setIsSaved(Boolean(res.saved));
            addToast(res.message, "success");
        } catch {
            addToast("Could not update wishlist.", "error");
        }
    };

    const handleSubmitApplication = async (e) => {
        e.preventDefault();
        if (!listing) return;
        try {
            setSubmittingApplication(true);
            const res = await submitRentalApplication({
                listingId: listing._id,
                ...applyForm
            });
            if (res?.ownerContact) {
                setUnlockedOwner(res.ownerContact);
            }
            addToast(res.message || "Rental application submitted! Track status in your dashboard.", "success");
            setApplyModalOpen(false);
        } catch (err) {
            if (err.response?.status === 401) {
                setApplyModalOpen(false);
                setPendingProtectedAction("apply");
                setAuthModalOpen(true);
            } else {
                addToast(err.response?.data?.message || "Failed to submit rental application.", "error");
            }
        } finally {
            setSubmittingApplication(false);
        }
    };

    const handleSubmitEnquiry = async (e) => {
        e.preventDefault();
        if (!listing) return;
        try {
            setSubmittingEnq(true);
            const res = await submitMarketplaceEnquiry({
                listingId: listing._id,
                ...enqForm
            });
            if (res?.ownerContact) {
                setUnlockedOwner(res.ownerContact);
            }
            addToast(res.message || "Enquiry sent to property owner!", "success");
            setEnquiryModalOpen(false);
        } catch (err) {
            if (err.response?.status === 401) {
                setEnquiryModalOpen(false);
                setPendingProtectedAction(enquiryMode);
                setAuthModalOpen(true);
            } else {
                addToast(err.response?.data?.message || "Failed to submit enquiry.", "error");
            }
        } finally {
            setSubmittingEnq(false);
        }
    };

    const handleOpenChat = () => {
        triggerProtectedAction("chat");
    };

    const handleStartChatSubmit = async (e) => {
        e.preventDefault();
        if (!listing || !chatText.trim()) return;
        try {
            setSendingChat(true);
            const cleanText = chatText.trim();
            const offerVal = chatOffer && Number(chatOffer) > 0 ? Number(chatOffer) : null;

            if (modalConversation?._id) {
                const res = await sendMarketplaceMessage(modalConversation._id, {
                    text: cleanText,
                    offerAmount: offerVal
                });
                if (res?.data) {
                    setModalMessages((prev) => {
                        const next = [...prev, res.data];
                        if (res.autoReply) next.push(res.autoReply);
                        return next;
                    });
                }
                if (res?.conversation) {
                    setModalConversation(res.conversation);
                }
            } else {
                const res = await startMarketplaceConversation({
                    listingId: listing._id,
                    initialMessage: cleanText,
                    offerAmount: offerVal
                });
                if (res?.data) {
                    setModalConversation(res.data);
                }
                if (Array.isArray(res?.messages)) {
                    setModalMessages(res.messages);
                } else {
                    const nextMsgs = [];
                    if (res?.message) nextMsgs.push(res.message);
                    if (res?.autoReply) nextMsgs.push(res.autoReply);
                    if (nextMsgs.length > 0) setModalMessages((prev) => [...prev, ...nextMsgs]);
                }
            }
            setChatText("");
            setChatOffer("");
            addToast("Message delivered!", "success");
        } catch (err) {
            if (err.response?.status === 401) {
                setChatModalOpen(false);
                setPendingProtectedAction("chat");
                setAuthModalOpen(true);
            } else {
                addToast(err.response?.data?.message || "Could not send message.", "error");
            }
        } finally {
            setSendingChat(false);
        }
    };

    const handleReportSubmit = async (e) => {
        e.preventDefault();
        if (!listing) return;
        try {
            await submitMarketplaceReport({
                targetType: "listing",
                targetId: listing._id,
                listingId: listing._id,
                listingTitle: listing.title,
                reason: reportReason,
                details: reportDetails
            });
            addToast("Listing reported to Trust & Safety moderators.", "info");
            setReportModalOpen(false);
            setReportDetails("");
        } catch {
            addToast("Unable to submit report right now.", "error");
        }
    };

    const handleShareWhatsApp = () => {
        if (!listing) return;
        const url = window.location.href;
        const text = encodeURIComponent(
            `🏡 *${listing.title}*\n📍 ${listing.locality}, ${listing.city}\n💰 ${formatINR(listing.price)}${
                listing.listingType === "Rent" ? "/month" : ""
            }\n\nView photos & contact owner on Bidwallah:\n${url}`
        );
        window.open(`https://wa.me/?text=${text}`, "_blank");
    };

    if (loading) {
        return (
            <div className="mx-auto max-w-7xl px-4 py-12">
                <div className="h-[440px] rounded-3xl bg-slate-200 animate-pulse mb-6" />
                <div className="h-8 w-2/3 rounded bg-slate-200 animate-pulse mb-3" />
                <div className="h-5 w-1/3 rounded bg-slate-200 animate-pulse" />
            </div>
        );
    }

    if (!listing) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-16 text-center">
                <h2 className="text-2xl font-black text-[#14263D]">Property Listing Not Found</h2>
                <p className="text-sm text-slate-500 mt-2">
                    This property may have been rented, sold, or removed by its owner.
                </p>
                <Link
                    to="/marketplace"
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#14263D] px-5 py-2.5 text-xs font-black text-amber-400"
                >
                    <ArrowLeft size={14} /> Back to Marketplace
                </Link>
            </div>
        );
    }

    const photos =
        Array.isArray(listing.photos) && listing.photos.length > 0
            ? listing.photos
            : [listing.coverPhoto || "/properties/residential-flat.jpg"];
    const activePhoto = photos[activePhotoIdx] || photos[0];
    const isRent = listing.listingType === "Rent";
    const friendlyCategory = /^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i.test(
        listing.subType || ""
    )
        ? "Offices & Shops"
        : /^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i.test(listing.subType || "")
        ? "PG & Rooms"
        : "Flats & Houses";
    const isCommercial = friendlyCategory === "Offices & Shops";
    const isPgRoom = friendlyCategory === "PG & Rooms";

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "RealEstateListing",
        name: listing.title,
        description: listing.description,
        url: typeof window !== "undefined" ? window.location.href : "",
        datePosted: listing.createdAt,
        image: photos,
        address: {
            "@type": "PostalAddress",
            streetAddress: listing.address,
            addressLocality: listing.city,
            addressRegion: listing.state,
            postalCode: listing.pincode,
            addressCountry: "IN"
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24 lg:pb-16">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

            {/* Breadcrumb & Top Bar */}
            <div className="bg-white border-b border-slate-200">
                <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-slate-500 truncate">
                        <Link to="/rent-property" className="inline-flex items-center gap-1 text-[#14263D] hover:text-[#0D9488]">
                            <ArrowLeft size={14} />
                            <span>Rent Property</span>
                        </Link>
                        <span>/</span>
                        <Link
                            to={`/rent-property?subType=${encodeURIComponent(friendlyCategory)}`}
                            className="hover:text-[#0D9488]"
                        >
                            {friendlyCategory}
                        </Link>
                        <span>/</span>
                        <span className="text-slate-800 truncate max-w-[220px] sm:max-w-md">{listing.title}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                const res = toggleCompareMarketplaceItem(listing);
                                if (res.limitReached) {
                                    addToast("You can compare up to 4 properties at once.", "warning");
                                } else {
                                    addToast(
                                        res.added
                                            ? "Added to Property Comparison Tray!"
                                            : "Removed from Property Comparison.",
                                        "info"
                                    );
                                }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition cursor-pointer ${
                                getComparedMarketplaceItems().some((p) => String(p._id) === String(listing._id))
                                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                                    : "border-slate-200 bg-slate-50 hover:bg-teal-50 hover:text-[#0D9488]"
                            }`}
                        >
                            <Scale size={13} />
                            <span>Compare</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleShareWhatsApp}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 px-3 py-1.5 font-bold transition cursor-pointer"
                        >
                            <Share2 size={13} />
                            <span>WhatsApp</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                navigator.clipboard?.writeText(window.location.href);
                                addToast("Property link copied to clipboard!", "success");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 font-bold text-slate-700 transition cursor-pointer"
                            title="Copy Property Link"
                        >
                            <Copy size={13} />
                            <span className="hidden sm:inline">Copy Link</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 font-bold text-slate-700 transition cursor-pointer"
                            title="Print or Save PDF Brochure"
                        >
                            <Printer size={13} />
                            <span className="hidden md:inline">Brochure</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleToggleSave}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition cursor-pointer ${
                                isSaved
                                    ? "bg-rose-600 text-white border-rose-600"
                                    : "border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-600"
                            }`}
                        >
                            <Heart size={13} className={isSaved ? "fill-white" : ""} />
                            <span>{isSaved ? "Saved" : "Save"}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setReportModalOpen(true)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:text-red-600 px-2.5 py-1.5 font-bold text-slate-500 transition cursor-pointer"
                            title="Report Suspicious Listing"
                        >
                            <Flag size={13} />
                            <span className="hidden sm:inline">Report</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                    {/* Left Column (8 cols): Photo Gallery, Specs, Description, Amenities, Map */}
                    <div className="lg:col-span-8 space-y-6">
                        {/* 1. Large Photo Gallery */}
                        <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                            <div className="relative h-[300px] xs:h-[380px] sm:h-[460px] w-full bg-[#14263D]">
                                <img
                                    src={activePhoto}
                                    alt={listing.title}
                                    onError={(e) => {
                                        e.currentTarget.src = "/properties/residential-flat.jpg";
                                    }}
                                    className="h-full w-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/30 pointer-events-none" />

                                <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                                    <span
                                        className={`rounded-xl px-3 py-1 text-xs font-black uppercase tracking-wider shadow-md ${
                                            isRent
                                                ? "bg-[#0D9488] text-white"
                                                : "bg-[#14263D] text-amber-400 border border-amber-400/50"
                                        }`}
                                    >
                                        For {listing.listingType}
                                    </span>
                                    {listing.isVerified && (
                                        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1 text-xs font-black text-white shadow-md">
                                            <ShieldCheck size={13} /> Verified Listing
                                        </span>
                                    )}
                                    {listing.isFeatured && (
                                        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1 text-xs font-black text-slate-950 shadow-md">
                                            <Sparkles size={13} /> Featured
                                        </span>
                                    )}
                                </div>

                                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                                    <div>
                                        <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                                            {listing.category} • {listing.subType}
                                        </span>
                                        <h1 className="text-lg sm:text-2xl font-black leading-snug mt-0.5">
                                            {listing.title}
                                        </h1>
                                        <p className="flex items-center gap-1.5 text-xs text-slate-200 mt-1">
                                            <MapPin size={13} className="text-amber-400 shrink-0" />
                                            <span>
                                                {listing.address}, {listing.locality}, {listing.city} - {listing.pincode}
                                            </span>
                                        </p>
                                    </div>
                                    <span className="rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-bold shrink-0">
                                        {activePhotoIdx + 1} / {photos.length} Photos
                                    </span>
                                </div>
                            </div>

                            {/* Thumbnails Row */}
                            {photos.length > 1 && (
                                <div className="flex items-center gap-2.5 p-3 overflow-x-auto bg-slate-50 border-t border-slate-200">
                                    {photos.map((photo, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setActivePhotoIdx(idx)}
                                            className={`relative h-16 w-24 rounded-xl overflow-hidden border-2 transition cursor-pointer shrink-0 ${
                                                activePhotoIdx === idx
                                                    ? "border-[#0D9488] scale-105 shadow-sm"
                                                    : "border-transparent opacity-70 hover:opacity-100"
                                            }`}
                                        >
                                            <img src={photo} alt="" className="h-full w-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 2. Key Specifications Grid */}
                        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
                            <h2 className="text-base sm:text-lg font-black text-[#14263D] mb-4">
                                Property Configuration &amp; Specifications
                            </h2>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <BedDouble size={14} className="text-[#0D9488]" />
                                        <span>{isCommercial ? "Property Type" : "Configuration"}</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {isCommercial
                                            ? "Commercial Office / Shop"
                                            : isPgRoom
                                            ? `PG / Room (${listing.bhk || 1} Room)`
                                            : listing.bhk > 0
                                            ? `${listing.bhk} BHK (${friendlyCategory})`
                                            : friendlyCategory}
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Ruler size={14} className="text-[#0D9488]" />
                                        <span>Built-up / Carpet</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {listing.builtUpArea} / {listing.carpetArea || listing.builtUpArea} sq.ft
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Armchair size={14} className="text-amber-600" />
                                        <span>Furnishing</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {listing.furnishing || "Semi-Furnished"}
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Bath size={14} className="text-[#0D9488]" />
                                        <span>{isCommercial ? "Washrooms" : "Bath / Balcony"}</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {isCommercial
                                            ? `${listing.bathrooms || 1} Washroom(s)`
                                            : `${listing.bathrooms} Bath • ${listing.balconies} Balcony`}
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Layers size={14} className="text-[#14263D]" />
                                        <span>Floor</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {listing.floorNumber} of {listing.totalFloors} Floors
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Compass size={14} className="text-amber-600" />
                                        <span>Facing &amp; Age</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {listing.facing || "East"} • {listing.propertyAge}
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Car size={14} className="text-[#0D9488]" />
                                        <span>Parking &amp; Lift</span>
                                    </div>
                                    <div className="text-sm font-black text-[#14263D] mt-1">
                                        {listing.parking} • {listing.liftAvailable ? "Lift Yes" : "No Lift"}
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                                        <Clock size={14} className="text-emerald-600" />
                                        <span>Availability</span>
                                    </div>
                                    <div className="text-sm font-black text-emerald-700 mt-1">
                                        {isRent ? listing.availableFrom : listing.possessionAvailability || "Immediate"}
                                    </div>
                                </div>
                            </div>

                            {/* Rent-Specific or Sale-Specific Financial Breakdown */}
                            <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                                {isRent ? (
                                    <>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Monthly Rent</span>
                                            <span className="text-sm font-black text-[#14263D]">
                                                {formatINR(listing.monthlyRent || listing.price)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Security Deposit</span>
                                            <span className="text-sm font-black text-[#14263D]">
                                                {formatINR(listing.securityDeposit)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Maintenance</span>
                                            <span className="text-sm font-black text-[#14263D]">
                                                ₹{(listing.maintenanceCharges || 0).toLocaleString("en-IN")}/mo
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Preferred Tenant &amp; Lease</span>
                                            <span className="text-sm font-black text-[#0D9488]">
                                                {listing.preferredTenant} ({listing.minLeaseMonths}m+)
                                            </span>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Asking Price</span>
                                            <span className="text-sm font-black text-[#14263D]">
                                                {formatINR(listing.askingPrice || listing.price)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Rate per sq.ft</span>
                                            <span className="text-sm font-black text-[#0D9488]">
                                                ₹{(listing.pricePerSqFt || 0).toLocaleString("en-IN")}/sq.ft
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Ownership Type</span>
                                            <span className="text-sm font-black text-[#14263D]">
                                                {listing.ownershipType}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-bold block">Construction Status</span>
                                            <span className="text-sm font-black text-emerald-700">
                                                {listing.constructionStatus} ({listing.isNegotiable ? "Negotiable" : "Fixed"})
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* 3. Detailed Description */}
                        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
                            <h2 className="text-base sm:text-lg font-black text-[#14263D] mb-3">
                                Detailed Property Overview
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                                {listing.description}
                            </p>

                            {/* Private Verified Document Badges (Controlled Access) */}
                            {Array.isArray(listing.privateDocuments) && listing.privateDocuments.length > 0 && (
                                <div className="mt-5 pt-4 border-t border-slate-100">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                                        <FileCheck size={14} className="text-[#0D9488]" />
                                        <span>Owner Property Documents (Controlled Access)</span>
                                    </h3>
                                    <div className="flex flex-wrap gap-2">
                                        {listing.privateDocuments.map((doc, idx) => (
                                            <span
                                                key={idx}
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-bold text-[#14263D]"
                                            >
                                                <CheckCircle2 size={13} className="text-[#0D9488]" />
                                                <span>{doc.label}</span>
                                                <span className="text-[10px] text-slate-500">
                                                    (Request via Owner Chat)
                                                </span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* 4. Amenities & Utilities */}
                        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
                            <h2 className="text-base sm:text-lg font-black text-[#14263D] mb-4">
                                Amenities &amp; Infrastructure
                            </h2>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {(listing.amenities?.length ? listing.amenities : ["24/7 Water Supply", "Power Backup", "Security"]).map(
                                    (am, i) => (
                                        <div
                                            key={i}
                                            className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs font-bold text-slate-700"
                                        >
                                            <CheckCircle2 size={14} className="text-[#0D9488] shrink-0" />
                                            <span>{am}</span>
                                        </div>
                                    )
                                )}
                            </div>
                        </div>

                        {/* 5. Location & Interactive Map */}
                        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                                <div>
                                    <h2 className="text-base sm:text-lg font-black text-[#14263D]">
                                        Location &amp; Neighbourhood Map
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        {listing.address}, {listing.locality}, {listing.city}, {listing.state} - {listing.pincode}
                                    </p>
                                </div>
                                <a
                                    href={
                                        listing.googleMapsUrl ||
                                        `https://www.google.com/maps/search/?api=1&query=${listing.latitude},${listing.longitude}`
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 px-3 py-2 text-xs font-bold text-[#0D9488]"
                                >
                                    <MapPin size={13} />
                                    <span>Open in Google Maps</span>
                                </a>
                            </div>

                            <div className="h-64 sm:h-72 w-full rounded-2xl overflow-hidden border border-slate-200">
                                <iframe
                                    title="Property Map Pin"
                                    width="100%"
                                    height="100%"
                                    style={{ border: 0 }}
                                    loading="lazy"
                                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                                        (listing.longitude || 88.3639) - 0.015
                                    }%2C${(listing.latitude || 22.5726) - 0.012}%2C${
                                        (listing.longitude || 88.3639) + 0.015
                                    }%2C${(listing.latitude || 22.5726) + 0.012}&layer=mapnik&marker=${
                                        listing.latitude || 22.5726
                                    }%2C${listing.longitude || 88.3639}`}
                                />
                            </div>

                            {/* Neighbourhood Convenience & Locality Price Insights */}
                            <div className="mt-5 pt-5 border-t border-slate-100 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-xs sm:text-sm font-black text-[#14263D] flex items-center gap-1.5">
                                        <TrendingUp size={15} className="text-[#0D9488]" />
                                        <span>Neighbourhood Convenience &amp; {listing.locality} Market Insights</span>
                                    </h3>
                                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-bold text-emerald-700">
                                        High Demand Locality in {listing.city}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex items-start gap-2.5">
                                        <Train size={16} className="text-[#0D9488] shrink-0 mt-0.5" />
                                        <div>
                                            <span className="font-black text-slate-800 block">Transit &amp; Metro</span>
                                            <span className="text-[11px] text-slate-500">0.8 – 1.5 km radius</span>
                                        </div>
                                    </div>
                                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex items-start gap-2.5">
                                        <GraduationCap size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                        <div>
                                            <span className="font-black text-slate-800 block">Schools &amp; Hubs</span>
                                            <span className="text-[11px] text-slate-500">Top schools within 2 km</span>
                                        </div>
                                    </div>
                                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex items-start gap-2.5">
                                        <Stethoscope size={16} className="text-rose-600 shrink-0 mt-0.5" />
                                        <div>
                                            <span className="font-black text-slate-800 block">Hospitals &amp; Care</span>
                                            <span className="text-[11px] text-slate-500">24x7 emergency nearby</span>
                                        </div>
                                    </div>
                                    <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex items-start gap-2.5">
                                        <ShoppingBag size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                                        <div>
                                            <span className="font-black text-slate-800 block">Markets &amp; Malls</span>
                                            <span className="text-[11px] text-slate-500">5 mins walk to essentials</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 6. Interactive EMI / Rent Move-In & Roommate Split Calculator */}
                        <MarketplaceFinancialCalculator listing={listing} />
                    </div>

                    {/* Right Sticky Action & Owner Console (4 cols) */}
                    <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24 mkt-reveal-up">
                        <div className="mkt-glass-surface rounded-3xl p-6">
                            {/* Price Header */}
                            <div className="pb-4 border-b border-slate-100">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    {isRent ? "Monthly Rental" : "Asking Sale Price"}
                                </span>
                                <div className="text-2xl sm:text-3xl font-black text-[#14263D] mt-0.5">
                                    {formatINR(listing.price)}
                                    {isRent && <span className="text-base font-bold text-slate-500"> / month</span>}
                                </div>
                                <div className="mt-1 flex items-center gap-2 text-xs font-bold text-[#0D9488]">
                                    <span>
                                        {isRent
                                            ? listing.brokerageType || "Zero Brokerage"
                                            : listing.isNegotiable
                                            ? "Price Negotiable"
                                            : "Fixed Price"}
                                    </span>
                                    <span>•</span>
                                    <span className="text-slate-500">
                                        Posted {listing.createdAt ? new Date(listing.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Recently"}
                                    </span>
                                </div>
                            </div>

                            {/* Owner / Agent Profile Box */}
                            <div className="py-4 border-b border-slate-100 flex items-center gap-3.5">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white text-lg font-black shrink-0 shadow-sm">
                                    {(listing.ownerName || "O").charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <h3 className="text-sm font-black text-slate-900 truncate">
                                            {listing.ownerName}
                                        </h3>
                                        {listing.isOwnerVerified && (
                                            <ShieldCheck size={14} className="text-emerald-600 shrink-0" title="Verified" />
                                        )}
                                    </div>
                                    <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                                        <UserCheck size={12} className="text-[#0D9488]" />
                                        <span>
                                            {listing.postedByRole === "Agent"
                                                ? listing.agencyName || "Certified Real Estate Agent"
                                                : "Verified Property Owner"}
                                        </span>
                                    </p>
                                    <p className="text-xs font-mono font-bold text-slate-700 mt-1">
                                        Phone: {unlockedOwner?.phone || listing.ownerPhoneMasked || "98••••••33"}
                                    </p>
                                </div>
                            </div>

                            {unlockedOwner?.phone && (
                                <div className="my-3 rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-950 flex items-center justify-between">
                                    <span>Direct Phone Unlocked:</span>
                                    <a
                                        href={`tel:${unlockedOwner.phone}`}
                                        className="rounded-lg bg-emerald-600 px-3 py-1 text-white font-black"
                                    >
                                        Call {unlockedOwner.phone}
                                    </a>
                                </div>
                            )}

                            {/* 5 Protected Rental Action Buttons: Apply for Rent | Contact Owner | Chat with Owner | Schedule Visit | Save Property */}
                            <div className="pt-4 space-y-2.5">
                                <button
                                    type="button"
                                    onClick={() => triggerProtectedAction("apply")}
                                    className="mkt-btn-shine w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0D9488] via-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 py-3.5 text-xs sm:text-sm font-black text-white shadow-lg shadow-teal-600/20 transition-all hover:-translate-y-0.5 cursor-pointer"
                                >
                                    <FileCheck2 size={16} />
                                    <span>Apply for Rent</span>
                                </button>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => triggerProtectedAction("contact")}
                                        className="mkt-btn-shine flex items-center justify-center gap-1.5 rounded-2xl bg-teal-50 hover:bg-teal-100 border border-teal-200 py-3 text-xs font-black text-teal-900 transition cursor-pointer"
                                    >
                                        <Phone size={14} className="text-[#0D9488]" />
                                        <span>Contact Owner</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleOpenChat}
                                        className="mkt-btn-shine flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-400 hover:from-amber-500 hover:to-orange-500 py-3 text-xs font-black text-slate-950 shadow-xs transition cursor-pointer"
                                    >
                                        <MessageSquare size={14} />
                                        <span>Chat with Owner</span>
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => triggerProtectedAction("visit")}
                                        className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 py-3 text-xs font-black text-[#14263D] transition cursor-pointer"
                                    >
                                        <Calendar size={14} className="text-amber-600" />
                                        <span>Schedule Visit</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleToggleSave}
                                        className={`flex items-center justify-center gap-1.5 rounded-2xl border py-3 text-xs font-black transition cursor-pointer ${
                                            isSaved
                                                ? "bg-rose-600 text-white border-rose-600"
                                                : "border-slate-200 bg-slate-50 hover:bg-rose-50 text-slate-700"
                                        }`}
                                    >
                                        <Heart size={14} className={isSaved ? "fill-white" : ""} />
                                        <span>{isSaved ? "Saved" : "Save Property"}</span>
                                    </button>
                                </div>
                            </div>

                            {/* Safety Tip Box */}
                            <div className="mt-5 rounded-2xl bg-teal-50/50 border border-teal-200/80 p-3.5 text-[11px] text-slate-600 space-y-1">
                                <div className="font-black text-[#14263D] flex items-center gap-1.5">
                                    <ShieldCheck size={14} className="text-[#0D9488]" />
                                    <span>Bidwallah Safe Deal Guidelines</span>
                                </div>
                                <p>
                                    Inspect the property in person and verify original ownership documents before paying any booking token or security deposit.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Similar Properties Section */}
                {similar.length > 0 && (
                    <div className="mt-12 pt-8 border-t border-slate-200">
                        <h2 className="text-xl sm:text-2xl font-black text-[#14263D] mb-6">
                            Similar Properties for {listing.listingType}
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                            {similar.map((item) => (
                                <MarketplaceCard
                                    key={item._id}
                                    listing={item}
                                    onToggleSave={() => navigate(`/marketplace/${item.slug || item._id}`)}
                                    onContactOwner={() => navigate(`/marketplace/${item.slug || item._id}?action=contact`)}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Mobile Floating Contact Action Bar */}
            <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 flex items-center gap-2 lg:hidden shadow-2xl">
                <button
                    type="button"
                    onClick={() => triggerProtectedAction("apply")}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#0D9488] py-3 text-xs font-black text-white"
                >
                    <FileCheck2 size={14} />
                    <span>Apply for Rent</span>
                </button>
                <button
                    type="button"
                    onClick={handleOpenChat}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#14263D] py-3 text-xs font-black text-amber-400"
                >
                    <MessageSquare size={14} />
                    <span>Chat</span>
                </button>
                <button
                    type="button"
                    onClick={() => triggerProtectedAction("visit")}
                    className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs font-black text-[#14263D]"
                >
                    <Calendar size={14} className="text-amber-600" />
                    <span>Visit</span>
                </button>
            </div>

            {/* Modal 0: Apply for Rent (Rental Application Form) */}
            {applyModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4">
                    <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white border border-teal-200 shadow-2xl animate-scale-up">
                        <div className="bg-gradient-to-r from-[#0D9488] to-teal-600 px-6 py-4 text-white flex items-center justify-between">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-100">
                                    Verified Tenant Rental Application
                                </span>
                                <h3 className="text-base font-black">Apply to Rent — {listing.title}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setApplyModalOpen(false)}
                                className="rounded-full bg-white/15 p-1.5 text-white cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitApplication} className="p-6 space-y-3.5">
                            <div className="rounded-2xl bg-teal-50/70 border border-teal-200/80 p-3 flex items-center justify-between text-xs">
                                <div>
                                    <span className="font-bold text-slate-600 block">Monthly Rent &amp; Deposit</span>
                                    <span className="text-sm font-black text-slate-900">
                                        {formatINR(listing.monthlyRent || listing.price)}/mo • Deposit: {formatINR(listing.securityDeposit)}
                                    </span>
                                </div>
                                <span className="rounded-full bg-white border border-teal-200 px-2.5 py-1 text-[10px] font-black text-[#0D9488]">
                                    Direct to {listing.ownerName}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Applicant Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={applyForm.applicantName}
                                        onChange={(e) => setApplyForm({ ...applyForm, applicantName: e.target.value })}
                                        placeholder="Your full name"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Verified Contact Number *
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        value={applyForm.phone}
                                        onChange={(e) => setApplyForm({ ...applyForm, phone: e.target.value })}
                                        placeholder="10-digit mobile number"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                                    <input
                                        type="email"
                                        value={applyForm.email}
                                        onChange={(e) => setApplyForm({ ...applyForm, email: e.target.value })}
                                        placeholder="name@example.com"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Preferred Move-In Date *
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={applyForm.preferredMoveInDate}
                                        onChange={(e) =>
                                            setApplyForm({ ...applyForm, preferredMoveInDate: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        <Users size={11} className="inline mr-1 text-[#0D9488]" />
                                        Occupants *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="20"
                                        required
                                        value={applyForm.occupantsCount}
                                        onChange={(e) =>
                                            setApplyForm({ ...applyForm, occupantsCount: Number(e.target.value) || 1 })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        <Briefcase size={11} className="inline mr-1 text-[#0D9488]" />
                                        Employment / Status *
                                    </label>
                                    <select
                                        value={applyForm.employmentStatus}
                                        onChange={(e) =>
                                            setApplyForm({ ...applyForm, employmentStatus: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    >
                                        <option value="Salaried Professional">Salaried Professional</option>
                                        <option value="Self-Employed / Business">Self-Employed / Business</option>
                                        <option value="Student">Student</option>
                                        <option value="Corporate / Company Lease">Corporate / Company Lease</option>
                                        <option value="Retired">Retired</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Preferred Visit Date
                                    </label>
                                    <input
                                        type="date"
                                        value={applyForm.preferredVisitDate}
                                        onChange={(e) =>
                                            setApplyForm({ ...applyForm, preferredVisitDate: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Message to Landlord / Agent
                                </label>
                                <textarea
                                    rows={3}
                                    value={applyForm.message}
                                    onChange={(e) => setApplyForm({ ...applyForm, message: e.target.value })}
                                    placeholder={`Hi ${listing.ownerName}, I'd like to rent this property. Here is a quick introduction...`}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submittingApplication}
                                className="mkt-btn-shine w-full rounded-xl bg-gradient-to-r from-[#0D9488] to-teal-500 py-3 text-xs font-black text-white shadow-md transition cursor-pointer"
                            >
                                {submittingApplication
                                    ? "Submitting Rental Application..."
                                    : "Submit Rental Application & Unlock Owner Contact"}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal 1: Contact Owner & Schedule Visit Enquiry Form */}
            {enquiryModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4">
                    <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl animate-scale-up">
                        <div className="bg-[#14263D] px-6 py-4 text-white flex items-center justify-between">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                                    {enquiryMode === "visit" ? "Schedule Site Inspection" : "Direct Owner Enquiry"}
                                </span>
                                <h3 className="text-base font-black">
                                    {enquiryMode === "visit" ? "Schedule Property Visit" : `Contact ${listing.ownerName}`}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEnquiryModalOpen(false)}
                                className="rounded-full bg-white/10 p-1.5 text-white cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitEnquiry} className="p-6 space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Your Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={enqForm.name}
                                        onChange={(e) => setEnqForm({ ...enqForm, name: e.target.value })}
                                        placeholder="Full name"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Mobile Number *
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        value={enqForm.phone}
                                        onChange={(e) => setEnqForm({ ...enqForm, phone: e.target.value })}
                                        placeholder="10-digit mobile"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                                    <input
                                        type="email"
                                        value={enqForm.email}
                                        onChange={(e) => setEnqForm({ ...enqForm, email: e.target.value })}
                                        placeholder="Optional email"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Preferred Contact
                                    </label>
                                    <select
                                        value={enqForm.preferredContactMethod}
                                        onChange={(e) =>
                                            setEnqForm({ ...enqForm, preferredContactMethod: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                    >
                                        <option value="Phone">Phone Call</option>
                                        <option value="WhatsApp">WhatsApp</option>
                                        <option value="In-App Chat">In-App Chat</option>
                                        <option value="Email">Email</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Preferred Visit Date
                                    </label>
                                    <input
                                        type="date"
                                        value={enqForm.preferredVisitDate}
                                        onChange={(e) =>
                                            setEnqForm({ ...enqForm, preferredVisitDate: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Preferred Time Slot
                                    </label>
                                    <select
                                        value={enqForm.preferredVisitTime}
                                        onChange={(e) =>
                                            setEnqForm({ ...enqForm, preferredVisitTime: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                    >
                                        <option value="10:00 AM">10:00 AM</option>
                                        <option value="11:30 AM">11:30 AM</option>
                                        <option value="02:00 PM">02:00 PM</option>
                                        <option value="04:30 PM">04:30 PM</option>
                                        <option value="06:00 PM">06:00 PM</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Message</label>
                                <textarea
                                    rows={3}
                                    value={enqForm.message}
                                    onChange={(e) => setEnqForm({ ...enqForm, message: e.target.value })}
                                    placeholder={`Hi ${listing.ownerName}, I'm interested in this property...`}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold outline-none"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submittingEnq}
                                className="w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 py-3 text-xs font-black text-white shadow-md transition cursor-pointer"
                            >
                                {submittingEnq ? "Submitting..." : "Send Enquiry & Unlock Owner Contact"}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal 2: Rental Category Instant Chat & Make Offer Drawer */}
            {chatModalOpen && (() => {
                const activeRentalCat = getRentalCategoryFromListing(
                    listing.subType,
                    listing.category,
                    listing.title
                );
                const catPreset =
                    RENTAL_CATEGORY_CHAT_PRESETS[activeRentalCat] ||
                    RENTAL_CATEGORY_CHAT_PRESETS["Flats & Houses"];
                return (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
                    <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-scale-up flex flex-col max-h-[90vh]">
                        <div className="bg-gradient-to-r from-[#14263D] to-[#0D9488] px-5 py-4 text-white flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                                    {activeRentalCat} • {catPreset.badge}
                                </span>
                                <h3 className="text-base font-black truncate">
                                    Chat with {listing.ownerName || "Property Owner"}
                                </h3>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {modalConversation?._id && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setChatModalOpen(false);
                                            navigate(
                                                `/marketplace/dashboard?tab=chats&category=${encodeURIComponent(
                                                    activeRentalCat
                                                )}&conv=${modalConversation._id}`
                                            );
                                        }}
                                        className="rounded-xl bg-white/15 hover:bg-white/25 px-3 py-1.5 text-[11px] font-black text-white transition cursor-pointer"
                                    >
                                        Open Full Inbox
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setChatModalOpen(false)}
                                    className="rounded-full bg-white/10 hover:bg-white/20 p-1.5 text-white cursor-pointer"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        </div>

                        {/* Property Context Bar */}
                        <div className="flex items-center justify-between gap-3 bg-slate-50 border-b border-slate-200 px-5 py-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                                <img
                                    src={activePhoto}
                                    alt=""
                                    className="h-10 w-14 rounded-lg object-cover shrink-0"
                                />
                                <div className="min-w-0">
                                    <div className="text-xs font-black text-[#14263D] truncate">{listing.title}</div>
                                    <div className="text-xs font-bold text-[#0D9488]">
                                        {formatINR(listing.monthlyRent || listing.price)}
                                        {isRent ? "/mo" : ""} • {activeRentalCat}
                                    </div>
                                </div>
                            </div>
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800 shrink-0">
                                Verified {listing.postedByRole || "Owner"}
                            </span>
                        </div>

                        {/* Live Message History */}
                        <div className="flex-1 overflow-y-auto bg-slate-50/70 p-4 space-y-3 min-h-[210px] max-h-[300px]">
                            {loadingModalChat ? (
                                <div className="text-center py-10 text-xs font-semibold text-slate-400">
                                    Connecting to {activeRentalCat} chat...
                                </div>
                            ) : modalMessages.length === 0 ? (
                                <div className="text-center py-6 px-4">
                                    <MessageSquare size={26} className="mx-auto text-[#0D9488] mb-2 opacity-80" />
                                    <p className="text-xs font-bold text-slate-700">
                                        Start a {activeRentalCat} conversation with {listing.ownerName}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        {catPreset.subtitle}
                                    </p>
                                </div>
                            ) : (
                                modalMessages.map((msg, idx) => {
                                    const currentUser = getStoredMarketplaceUser();
                                    const isMine =
                                        (currentUser?._id && String(msg.senderId) === String(currentUser._id)) ||
                                        (currentUser?.name &&
                                            msg.senderName === currentUser.name &&
                                            msg.senderName !== listing.ownerName);
                                    return (
                                        <div
                                            key={msg._id || idx}
                                            className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                                        >
                                            <div
                                                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                                                    isMine
                                                        ? "bg-[#14263D] text-white rounded-br-xs"
                                                        : "bg-white border border-slate-200 text-slate-800 rounded-bl-xs"
                                                }`}
                                            >
                                                <div className="text-[10px] font-bold opacity-75 mb-0.5">
                                                    {isMine ? "You" : msg.senderName || listing.ownerName}
                                                </div>
                                                {msg.offerAmount ? (
                                                    <div className="mb-1.5 rounded-lg bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 text-[11px] font-black text-amber-500">
                                                        Rent Offer: ₹{Number(msg.offerAmount).toLocaleString("en-IN")}/mo
                                                    </div>
                                                ) : null}
                                                <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Category-Specific Quick Message Chips */}
                        <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 bg-white border-t border-slate-100">
                            {catPreset.quickQuestions.map((chip) => (
                                <button
                                    key={chip}
                                    type="button"
                                    onClick={() => setChatText(chip)}
                                    className="shrink-0 rounded-full border border-teal-200 bg-teal-50/70 hover:bg-teal-100 px-2.5 py-1 text-[11px] font-bold text-teal-900 transition cursor-pointer"
                                >
                                    {chip}
                                </button>
                            ))}
                        </div>

                        <form onSubmit={handleStartChatSubmit} className="p-4 bg-white border-t border-slate-200 space-y-3">
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="number"
                                    value={chatOffer}
                                    onChange={(e) => setChatOffer(e.target.value)}
                                    placeholder={`${catPreset.offerLabel} (e.g. ₹${Math.round(
                                        (listing.monthlyRent || listing.price || 20000) * 0.95
                                    )})`}
                                    className="sm:w-52 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                />
                                <div className="flex-1 flex gap-2">
                                    <input
                                        type="text"
                                        required
                                        value={chatText}
                                        onChange={(e) => setChatText(e.target.value)}
                                        placeholder={`Message ${listing.ownerName || "Owner"} about this ${activeRentalCat.toLowerCase()}...`}
                                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#0D9488] focus:bg-white"
                                    />
                                    <button
                                        type="submit"
                                        disabled={sendingChat || !chatText.trim()}
                                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 px-4 py-2 text-xs font-black text-white shadow-sm transition cursor-pointer shrink-0"
                                    >
                                        <Send size={14} />
                                        <span>{sendingChat ? "Sending..." : "Send"}</span>
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
                );
            })()}

            {/* Modal 3: Report Listing */}
            {reportModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
                    <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-scale-up">
                        <div className="bg-rose-600 px-6 py-4 text-white flex items-center justify-between">
                            <h3 className="text-base font-black">Report Suspicious or Inaccurate Listing</h3>
                            <button
                                type="button"
                                onClick={() => setReportModalOpen(false)}
                                className="rounded-full bg-white/10 p-1.5 text-white cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleReportSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Reason</label>
                                <select
                                    value={reportReason}
                                    onChange={(e) => setReportReason(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                                >
                                    <option value="Fake / Duplicate Listing">Fake / Duplicate Listing</option>
                                    <option value="Wrong Price / Details">Wrong Price / Details</option>
                                    <option value="Broker Posing as Owner">Broker Posing as Owner</option>
                                    <option value="Already Sold / Rented">Already Sold / Rented</option>
                                    <option value="Scam / Advance Fee Fraud">Scam / Advance Fee Fraud</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Additional Details</label>
                                <textarea
                                    rows={3}
                                    value={reportDetails}
                                    onChange={(e) => setReportDetails(e.target.value)}
                                    placeholder="Describe what seems wrong..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold outline-none"
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-3 text-xs font-black text-white cursor-pointer"
                            >
                                Submit Report to Admin
                            </button>
                        </form>
                    </div>
                </div>
            )}

            <MarketplaceAuthModal
                isOpen={authModalOpen}
                onClose={() => {
                    setAuthModalOpen(false);
                    setPendingProtectedAction(null);
                }}
                onSuccess={async (loggedInUser) => {
                    if (loggedInUser) {
                        setEnqForm((prev) => ({
                            ...prev,
                            name: prev.name || loggedInUser.name || "",
                            phone: prev.phone || loggedInUser.phone || "",
                            email: prev.email || loggedInUser.email || ""
                        }));
                        setApplyForm((prev) => ({
                            ...prev,
                            applicantName: prev.applicantName || loggedInUser.name || "",
                            phone: prev.phone || loggedInUser.phone || "",
                            email: prev.email || loggedInUser.email || ""
                        }));
                    }
                    await loadDetail();
                    const nextAction = pendingProtectedAction;
                    setPendingProtectedAction(null);
                    if (nextAction === "save" && listing) {
                        try {
                            const res = await toggleMarketplaceFavorite(listing._id);
                            setIsSaved(Boolean(res.saved));
                            addToast(res.message || "Saved to your wishlist!", "success");
                        } catch {}
                    } else if (nextAction === "apply") {
                        setApplyModalOpen(true);
                    } else if (nextAction === "contact") {
                        setEnquiryMode("contact");
                        setEnquiryModalOpen(true);
                    } else if (nextAction === "visit") {
                        setEnquiryMode("visit");
                        setEnquiryModalOpen(true);
                    } else if (nextAction === "chat") {
                        setChatText(
                            `Hi ${listing?.ownerName || ""}, I am interested in renting "${listing?.title}". Is it still available?`
                        );
                        setChatModalOpen(true);
                    }
                }}
            />

            <MarketplaceCompareTray />
        </div>
    );
}
