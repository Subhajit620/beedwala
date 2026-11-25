import React, { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
    UploadCloud,
    Trash2,
    Star,
    ArrowUp,
    ArrowDown,
    ShieldCheck,
    CheckCircle2,
    ArrowLeft,
    Key,
    Home,
    BedDouble,
    Briefcase,
    MapPin
} from "lucide-react";
import {
    createMarketplaceListing,
    updateMarketplaceListing,
    fetchMarketplaceListingById,
    getMarketplaceToken,
    getStoredMarketplaceUser
} from "../services/marketplaceService";
import MarketplaceAuthModal from "../components/marketplace/MarketplaceAuthModal";
import { useApp } from "../context/AppContext";
import { ALL_INDIAN_STATES, getCitiesForState } from "../utils/indiaLocations";

const CITY_PRESET_PINS = [
    { label: "Salt Lake, Kolkata", lat: 22.5867, lng: 88.4171 },
    { label: "Andheri West, Mumbai", lat: 19.1364, lng: 72.8296 },
    { label: "Connaught Place, New Delhi", lat: 28.6315, lng: 77.2167 },
    { label: "Whitefield, Bengaluru", lat: 12.9698, lng: 77.75 },
    { label: "Hinjewadi, Pune", lat: 18.5913, lng: 73.7389 },
    { label: "HITEC City, Hyderabad", lat: 17.4435, lng: 78.3772 },
    { label: "OMR, Chennai", lat: 12.9121, lng: 80.2273 }
];

function LocationPickerMap({ latitude, longitude, onChange }) {
    const lat = Number(latitude) || 22.5726;
    const lng = Number(longitude) || 88.3639;
    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 mr-1">Quick Map Pin:</span>
                {CITY_PRESET_PINS.map((pin) => (
                    <button
                        key={pin.label}
                        type="button"
                        onClick={() => onChange(pin.lat, pin.lng)}
                        className="rounded-lg bg-slate-100 hover:bg-teal-50 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:text-[#0D9488] transition cursor-pointer"
                    >
                        {pin.label}
                    </button>
                ))}
            </div>
            <div className="h-52 w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <iframe
                    title="Property Location Pin"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.015}%2C${lat - 0.012}%2C${
                        lng + 0.015
                    }%2C${lat + 0.012}&layer=mapnik&marker=${lat}%2C${lng}`}
                />
            </div>
        </div>
    );
}

const RENTAL_CATEGORIES = [
    {
        value: "Flats & Houses",
        category: "Residential",
        label: "Flats & Houses",
        subLabel: "1/2/3/4 BHK Apartments, Independent Houses & Villas",
        icon: Home,
        defaultBhk: 2,
        defaultTenant: "All Tenants Welcome",
        defaultPhoto: "/properties/residential-flat.jpg"
    },
    {
        value: "PG & Rooms",
        category: "Residential",
        label: "PG & Rooms",
        subLabel: "PG Hostels, Single Rooms & Shared Accommodation",
        icon: BedDouble,
        defaultBhk: 1,
        defaultTenant: "Students",
        defaultPhoto: "/properties/independent-house.jpg"
    },
    {
        value: "Offices & Shops",
        category: "Commercial",
        label: "Offices & Shops",
        subLabel: "Commercial Offices, Retail Shops & Showrooms",
        icon: Briefcase,
        defaultBhk: 0,
        defaultTenant: "Company Lease",
        defaultPhoto: "/properties/commercial-office.jpg"
    }
];

const AMENITIES_BY_CATEGORY = {
    "Flats & Houses": [
        "Lift / Elevator",
        "Covered Car Parking",
        "24/7 Power Backup",
        "24/7 Security",
        "CCTV Surveillance",
        "Modular Kitchen",
        "Air Conditioning",
        "Children's Play Area",
        "Gymnasium",
        "Swimming Pool"
    ],
    "PG & Rooms": [
        "Wi-Fi / High-Speed Internet",
        "Air Conditioning",
        "24/7 Power Backup",
        "RO Drinking Water",
        "Washing Machine",
        "Geyser / Hot Water",
        "CCTV Surveillance",
        "24/7 Security",
        "Two-Wheeler Parking"
    ],
    "Offices & Shops": [
        "24/7 Power Backup",
        "Lift / Elevator",
        "Covered Car Parking",
        "Visitor Parking",
        "Central Air Conditioning",
        "CCTV Surveillance",
        "24/7 Security",
        "Fire Safety & Sprinklers",
        "Main Road Facing"
    ]
};

const REAL_INDIAN_PRESET_PHOTOS = [
    { label: "Modern Apartment", url: "/properties/residential-flat.jpg" },
    { label: "Independent House / PG", url: "/properties/independent-house.jpg" },
    { label: "Commercial Office", url: "/properties/commercial-office.jpg" },
    { label: "Retail Shop / Showroom", url: "/properties/retail-showroom.jpg" }
];

function compressImageToDataUrl(file, maxWidth = 1280, quality = 0.82) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, maxWidth / img.width);
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", quality));
            };
            img.onerror = reject;
            img.src = ev.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function normalizeRentalCategoryValue(subType = "", category = "") {
    if (/^(Offices & Shops|Office|Commercial Office|Shop|Showroom|Commercial Space|Warehouse)$/i.test(subType) || category === "Commercial") {
        return "Offices & Shops";
    }
    if (/^(PG & Rooms|PG|PG \/ Hostel|Single Room|Shared Room|Shared Accommodation)$/i.test(subType)) {
        return "PG & Rooms";
    }
    return "Flats & Houses";
}

export default function MarketplacePostProperty() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const navigate = useNavigate();
    const { addToast } = useApp();

    const [mktUser, setMktUser] = useState(() => getStoredMarketplaceUser());
    const [authModalOpen, setAuthModalOpen] = useState(() => !getMarketplaceToken());
    const [loadingExisting, setLoadingExisting] = useState(isEdit);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        postedByRole: mktUser?.role === "Agent" ? "Agent" : "Owner",
        ownerName: mktUser?.name || "",
        ownerPhone: mktUser?.phone || "",
        ownerEmail: mktUser?.email || "",
        agencyName: mktUser?.agencyName || "",
        listingType: "Rent",
        category: "Residential",
        subType: "Flats & Houses",
        title: "",
        description: "",
        address: "",
        locality: "",
        city: mktUser?.city || "Kolkata",
        state: "West Bengal",
        pincode: "",
        latitude: 22.5726,
        longitude: 88.3639,
        bhk: 2,
        bathrooms: 2,
        balconies: 1,
        builtUpArea: 1100,
        carpetArea: 920,
        floorNumber: "2nd",
        totalFloors: 4,
        furnishing: "Semi-Furnished",
        parking: "Covered",
        liftAvailable: true,
        powerBackup: true,
        security24x7: true,
        amenities: ["Lift / Elevator", "Covered Car Parking", "24/7 Power Backup", "24/7 Security"],
        monthlyRent: 22000,
        securityDeposit: 44000,
        maintenanceCharges: 1500,
        availableFrom: "Immediate",
        preferredTenant: "All Tenants Welcome",
        minLeaseMonths: 11,
        brokerageType: "Zero Brokerage",
        isNegotiable: true,
        photos: ["/properties/residential-flat.jpg"],
        coverPhoto: "/properties/residential-flat.jpg"
    });

    useEffect(() => {
        const onAuth = () => {
            const u = getStoredMarketplaceUser();
            setMktUser(u);
            if (u) {
                setForm((prev) => ({
                    ...prev,
                    ownerName: prev.ownerName || u.name || "",
                    ownerPhone: prev.ownerPhone || u.phone || "",
                    ownerEmail: prev.ownerEmail || u.email || ""
                }));
            }
        };
        window.addEventListener("bw:marketplace-auth-changed", onAuth);
        return () => window.removeEventListener("bw:marketplace-auth-changed", onAuth);
    }, []);

    useEffect(() => {
        if (!isEdit) return;
        let active = true;
        (async () => {
            try {
                setLoadingExisting(true);
                const res = await fetchMarketplaceListingById(id);
                if (active && res?.data) {
                    const d = res.data;
                    const normalizedSubType = normalizeRentalCategoryValue(d.subType, d.category);
                    setForm((prev) => ({
                        ...prev,
                        ...d,
                        listingType: "Rent",
                        subType: normalizedSubType,
                        category: normalizedSubType === "Offices & Shops" ? "Commercial" : "Residential",
                        monthlyRent: d.monthlyRent || d.price || 20000,
                        photos: Array.isArray(d.photos) && d.photos.length ? d.photos : ["/properties/residential-flat.jpg"],
                        coverPhoto: d.coverPhoto || d.photos?.[0] || "/properties/residential-flat.jpg",
                        amenities: Array.isArray(d.amenities) ? d.amenities : []
                    }));
                }
            } catch {
                addToast("Could not load rental property for editing.", "error");
            } finally {
                if (active) setLoadingExisting(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [id, isEdit, addToast]);

    const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

    const handleSelectRentalCategory = (catItem) => {
        setForm((prev) => ({
            ...prev,
            category: catItem.category,
            subType: catItem.value,
            bhk: catItem.value === "Offices & Shops" ? 0 : prev.bhk === 0 ? catItem.defaultBhk : prev.bhk,
            balconies: catItem.value === "Offices & Shops" ? 0 : prev.balconies,
            preferredTenant: catItem.defaultTenant,
            photos:
                prev.photos.length === 1 && prev.photos[0].startsWith("/properties/")
                    ? [catItem.defaultPhoto]
                    : prev.photos,
            coverPhoto:
                prev.coverPhoto.startsWith("/properties/") ? catItem.defaultPhoto : prev.coverPhoto
        }));
    };

    const toggleAmenity = (amenity) => {
        setForm((prev) => {
            const exists = prev.amenities.includes(amenity);
            const next = exists ? prev.amenities.filter((a) => a !== amenity) : [...prev.amenities, amenity];
            return { ...prev, amenities: next };
        });
    };

    const handlePhotoUpload = async (e) => {
        const files = Array.from(e.target.files || []).slice(0, 10);
        if (!files.length) return;
        try {
            const compressed = [];
            for (const f of files) {
                if (!/^image\/(jpeg|png|webp)$/i.test(f.type)) {
                    addToast(`Skipped ${f.name}: Only JPG, PNG, and WEBP images are allowed.`, "warning");
                    continue;
                }
                const dataUrl = await compressImageToDataUrl(f);
                compressed.push(dataUrl);
            }
            if (compressed.length) {
                setForm((prev) => {
                    const combined = [...prev.photos.filter((p) => !p.startsWith("/properties/")), ...compressed].slice(
                        0,
                        15
                    );
                    return {
                        ...prev,
                        photos: combined,
                        coverPhoto: combined[0]
                    };
                });
                addToast(`${compressed.length} photo(s) added!`, "success");
            }
        } catch {
            addToast("Failed to process image upload.", "error");
        }
    };

    const movePhoto = (idx, dir) => {
        setForm((prev) => {
            const arr = [...prev.photos];
            const target = idx + dir;
            if (target < 0 || target >= arr.length) return prev;
            [arr[idx], arr[target]] = [arr[target], arr[idx]];
            return { ...prev, photos: arr };
        });
    };

    const removePhoto = (idx) => {
        setForm((prev) => {
            const arr = prev.photos.filter((_, i) => i !== idx);
            const nextPhotos = arr.length ? arr : ["/properties/residential-flat.jpg"];
            const nextCover = nextPhotos.includes(prev.coverPhoto) ? prev.coverPhoto : nextPhotos[0];
            return { ...prev, photos: nextPhotos, coverPhoto: nextCover };
        });
    };

    const handleSave = async (saveAsDraft = false) => {
        if (!getMarketplaceToken()) {
            setAuthModalOpen(true);
            return;
        }
        if (!form.title.trim() || !form.description.trim() || !form.address.trim() || !form.locality.trim() || !form.city.trim()) {
            addToast("Please fill in property title, description, address, locality, and city.", "warning");
            return;
        }
        if (!form.ownerPhone.trim()) {
            addToast("Please enter your contact mobile number.", "warning");
            return;
        }
        if (Number(form.monthlyRent) <= 0) {
            addToast("Please enter a valid monthly rent (₹).", "warning");
            return;
        }

        try {
            setSubmitting(true);
            const payload = {
                ...form,
                listingType: "Rent",
                price: Number(form.monthlyRent),
                brokerageType: form.postedByRole === "Owner" ? "Zero Brokerage" : form.brokerageType,
                saveAsDraft,
                submitForReview: !saveAsDraft
            };

            if (isEdit) {
                const res = await updateMarketplaceListing(id, payload);
                addToast(res.message || "Rental listing updated!", "success");
            } else {
                const res = await createMarketplaceListing(payload);
                addToast(res.message || "Rental property submitted!", "success");
            }
            navigate("/marketplace/dashboard");
        } catch (err) {
            addToast(err.response?.data?.message || "Failed to save rental listing.", "error");
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingExisting) {
        return (
            <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm font-bold text-slate-500">
                Loading rental property details...
            </div>
        );
    }

    const isCommercial = form.subType === "Offices & Shops";
    const isPgRoom = form.subType === "PG & Rooms";
    const activeAmenitiesList = AMENITIES_BY_CATEGORY[form.subType] || AMENITIES_BY_CATEGORY["Flats & Houses"];

    return (
        <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-20">
            {/* Top Banner */}
            <div className="mkt-aurora-bg text-slate-900 border-b border-teal-200/80 relative overflow-hidden">
                <div className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-teal-300/20 blur-3xl animate-orb-drift" />
                <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 py-7">
                    <Link
                        to="/rent-property"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488] hover:underline mb-2"
                    >
                        <ArrowLeft size={14} /> Back to Rent Property Marketplace
                    </Link>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        {isEdit ? "Edit Your Rental Property" : "Post Your Property for Rent"}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                        List your Flat, House, PG, or Commercial Shop/Office for monthly rent in 4 simple steps.
                    </p>

                    {/* Clean 4-Step Progress Strip */}
                    <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-extrabold">
                        {[
                            "1. Category & Location",
                            "2. Monthly Rent & Terms",
                            "3. Specs & Amenities",
                            "4. Photos & Submit"
                        ].map((stepLabel) => (
                            <div
                                key={stepLabel}
                                className="rounded-xl bg-white/90 border border-teal-200/80 px-3 py-2 text-[#14263D] shadow-2xs flex items-center gap-1.5"
                            >
                                <CheckCircle2 size={13} className="text-[#0D9488] shrink-0" />
                                <span className="truncate">{stepLabel}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-7 space-y-6">
                {/* STEP 1: Category, Title & Location */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h2 className="text-base sm:text-lg font-black text-[#14263D]">
                            1. Select Rental Category, Title &amp; Location
                        </h2>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-black text-[#0D9488]">
                            <Key size={13} /> For Monthly Rent Only
                        </span>
                    </div>

                    {/* Role Selection */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">You Are Posting As *</label>
                            <div className="grid grid-cols-2 gap-2">
                                {[
                                    { role: "Owner", label: "Property Owner (₹0 Brokerage)" },
                                    { role: "Agent", label: "Real Estate Agent" }
                                ].map((item) => (
                                    <button
                                        key={item.role}
                                        type="button"
                                        onClick={() => {
                                            setField("postedByRole", item.role);
                                            if (item.role === "Owner") setField("brokerageType", "Zero Brokerage");
                                        }}
                                        className={`rounded-xl py-2.5 px-3 text-xs font-black border transition cursor-pointer ${
                                            form.postedByRole === item.role
                                                ? "bg-[#14263D] text-amber-400 border-[#14263D]"
                                                : "bg-slate-50 text-slate-600 border-slate-200"
                                        }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {form.postedByRole === "Agent" && (
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Agency / Firm Name (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={form.agencyName}
                                    onChange={(e) => setField("agencyName", e.target.value)}
                                    placeholder="e.g. Prime Estates Realty"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                                />
                            </div>
                        )}
                    </div>

                    {/* 3 Simple Category Cards */}
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-2">
                            Choose Rental Property Category *
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {RENTAL_CATEGORIES.map((item) => {
                                const Icon = item.icon;
                                const active = form.subType === item.value;
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => handleSelectRentalCategory(item)}
                                        className={`rounded-2xl p-4 text-left border transition-all cursor-pointer flex items-start gap-3 ${
                                            active
                                                ? "bg-[#0D9488] text-white border-[#0D9488] shadow-md"
                                                : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                        }`}
                                    >
                                        <div
                                            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                                                active ? "bg-white/20 text-white" : "bg-teal-50 text-[#0D9488]"
                                            }`}
                                        >
                                            <Icon size={18} />
                                        </div>
                                        <div>
                                            <span className="block text-xs sm:text-sm font-black">{item.label}</span>
                                            <span
                                                className={`block text-[11px] mt-0.5 ${
                                                    active ? "text-teal-50" : "text-slate-500"
                                                }`}
                                            >
                                                {item.subLabel}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Title & Description */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Property Listing Title *
                            </label>
                            <input
                                type="text"
                                required
                                value={form.title}
                                onChange={(e) => setField("title", e.target.value)}
                                placeholder={
                                    isCommercial
                                        ? "e.g. Furnished 1,200 sq.ft Commercial Office Space Near Sector V Metro"
                                        : isPgRoom
                                        ? "e.g. AC Single & Double Sharing PG Room with Wi-Fi in Salt Lake"
                                        : "e.g. Spacious 2 BHK Semi-Furnished Flat for Rent in Ballygunge"
                                }
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Property Description &amp; Key Highlights *
                            </label>
                            <textarea
                                rows={3}
                                required
                                value={form.description}
                                onChange={(e) => setField("description", e.target.value)}
                                placeholder="Describe rooms, ventilation, nearby metro/bus stop, market proximity, and house rules..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:text-sm font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>
                    </div>

                    {/* Address & Location */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Building / Street Address *
                            </label>
                            <input
                                type="text"
                                required
                                value={form.address}
                                onChange={(e) => setField("address", e.target.value)}
                                placeholder="Building name, plot number, street"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Locality / Area *
                            </label>
                            <input
                                type="text"
                                required
                                value={form.locality}
                                onChange={(e) => setField("locality", e.target.value)}
                                placeholder="e.g. Salt Lake Sector II, New Town, Gariahat"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">State / UT *</label>
                            <select
                                required
                                value={form.state}
                                onChange={(e) => {
                                    const nextState = e.target.value;
                                    const citiesInState = getCitiesForState(nextState);
                                    setField("state", nextState);
                                    if (citiesInState.length > 0 && !citiesInState.includes(form.city)) {
                                        setField("city", citiesInState[0]);
                                    }
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            >
                                <option value="">Select State / UT</option>
                                {ALL_INDIAN_STATES.map((st) => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
                            <input
                                type="text"
                                list="india-cities-datalist"
                                required
                                value={form.city}
                                onChange={(e) => setField("city", e.target.value)}
                                placeholder="Select or type city..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            />
                            <datalist id="india-cities-datalist">
                                {getCitiesForState(form.state).map((c) => (
                                    <option key={c} value={c} />
                                ))}
                            </datalist>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code</label>
                            <input
                                type="text"
                                value={form.pincode}
                                onChange={(e) => setField("pincode", e.target.value)}
                                placeholder="e.g. 700091 / 110001 / 400053"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>
                    </div>

                    {/* Interactive GPS Map Pin Picker */}
                    <div className="pt-1">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                <MapPin size={14} className="text-[#0D9488]" />
                                <span>Pin Exact Property Location on Map (Optional)</span>
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">
                                {Number(form.latitude).toFixed(4)}, {Number(form.longitude).toFixed(4)}
                            </span>
                        </div>
                        <LocationPickerMap
                            latitude={form.latitude}
                            longitude={form.longitude}
                            onChange={(lat, lng) => {
                                setField("latitude", lat);
                                setField("longitude", lng);
                            }}
                        />
                    </div>
                </div>

                {/* STEP 2: Monthly Rent, Deposit & Lease Terms */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
                    <h2 className="text-base sm:text-lg font-black text-[#14263D] border-b border-slate-100 pb-3">
                        2. Monthly Rent, Security Deposit &amp; Lease Terms
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Monthly Rent (₹ / month) *
                            </label>
                            <input
                                type="number"
                                required
                                min={500}
                                value={form.monthlyRent}
                                onChange={(e) => setField("monthlyRent", Number(e.target.value))}
                                className="w-full rounded-xl border border-teal-300 bg-teal-50/40 px-3.5 py-2.5 text-sm font-black text-[#14263D] outline-none focus:border-[#0D9488]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Refundable Security Deposit (₹)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={form.securityDeposit}
                                onChange={(e) => setField("securityDeposit", Number(e.target.value))}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Monthly Maintenance (₹/mo)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={form.maintenanceCharges}
                                onChange={(e) => setField("maintenanceCharges", Number(e.target.value))}
                                placeholder="0 if included in rent"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0D9488]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Available From</label>
                            <select
                                value={form.availableFrom}
                                onChange={(e) => setField("availableFrom", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                            >
                                <option value="Immediate">Immediate Move-In</option>
                                <option value="Within 15 Days">Within 15 Days</option>
                                <option value="Next Month">From Next Month</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Preferred Tenants
                            </label>
                            <select
                                value={form.preferredTenant}
                                onChange={(e) => setField("preferredTenant", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                            >
                                <option value="All Tenants Welcome">All Tenants Welcome</option>
                                <option value="Family">Family</option>
                                <option value="Working Professionals">Working Professionals</option>
                                <option value="Students">Students</option>
                                <option value="Company Lease">Company / Commercial Lease</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Minimum Agreement / Lock-In (Months)
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={60}
                                value={form.minLeaseMonths}
                                onChange={(e) => setField("minLeaseMonths", Number(e.target.value) || 11)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>

                        {form.postedByRole === "Agent" && (
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Brokerage Terms</label>
                                <select
                                    value={form.brokerageType}
                                    onChange={(e) => setField("brokerageType", e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                                >
                                    <option value="Zero Brokerage">Zero Brokerage</option>
                                    <option value="15 Days Rent">15 Days Rent</option>
                                    <option value="1 Month Rent">1 Month Rent</option>
                                    <option value="Negotiable">Negotiable</option>
                                </select>
                            </div>
                        )}

                        <div className="flex items-center pt-2 sm:pt-5">
                            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={form.isNegotiable}
                                    onChange={(e) => setField("isNegotiable", e.target.checked)}
                                    className="h-4 w-4 accent-[#0D9488]"
                                />
                                <span>Monthly Rent is Slightly Negotiable</span>
                            </label>
                        </div>
                    </div>
                </div>

                {/* STEP 3: Category-Adaptive Specifications & Amenities */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h2 className="text-base sm:text-lg font-black text-[#14263D]">
                            3. {form.subType} Details &amp; Amenities
                        </h2>
                        <span className="text-xs font-bold text-slate-500">
                            Tailored for <strong className="text-[#0D9488]">{form.subType}</strong>
                        </span>
                    </div>

                    {/* BHK / Room Selector (Hidden for Commercial Offices & Shops) */}
                    {!isCommercial && (
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-2">
                                {isPgRoom ? "Room / Sharing Configuration *" : "Select BHK Configuration *"}
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                {(isPgRoom
                                    ? [
                                          { label: "1 Room / Single", val: 1 },
                                          { label: "2 Rooms / Double", val: 2 },
                                          { label: "3 Rooms / Triple", val: 3 },
                                          { label: "4+ Rooms / Hostel", val: 4 }
                                      ]
                                    : [
                                          { label: "1 BHK", val: 1 },
                                          { label: "2 BHK", val: 2 },
                                          { label: "3 BHK", val: 3 },
                                          { label: "4 BHK", val: 4 },
                                          { label: "5+ BHK", val: 5 }
                                      ]
                                ).map((opt) => (
                                    <button
                                        key={opt.val}
                                        type="button"
                                        onClick={() => setField("bhk", opt.val)}
                                        className={`rounded-xl py-2.5 px-3 text-xs font-black border transition cursor-pointer ${
                                            Number(form.bhk) === opt.val
                                                ? "bg-[#0D9488] text-white border-[#0D9488] shadow-xs"
                                                : "bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300"
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                {isCommercial ? "Total Area (sq.ft) *" : "Built-up Area (sq.ft) *"}
                            </label>
                            <input
                                type="number"
                                min={50}
                                value={form.builtUpArea}
                                onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setField("builtUpArea", val);
                                    setField("carpetArea", Math.round(val * 0.85));
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                {isCommercial ? "Washrooms" : "Bathrooms"}
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={15}
                                value={form.bathrooms}
                                onChange={(e) => setField("bathrooms", Number(e.target.value))}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>

                        {!isCommercial && (
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Balconies</label>
                                <input
                                    type="number"
                                    min={0}
                                    max={10}
                                    value={form.balconies}
                                    onChange={(e) => setField("balconies", Number(e.target.value))}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Furnishing Status</label>
                            <select
                                value={form.furnishing}
                                onChange={(e) => setField("furnishing", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                            >
                                <option value="Furnished">Fully Furnished</option>
                                <option value="Semi-Furnished">Semi-Furnished</option>
                                <option value="Unfurnished">Unfurnished</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Floor Number</label>
                            <input
                                type="text"
                                value={form.floorNumber}
                                onChange={(e) => setField("floorNumber", e.target.value)}
                                placeholder="e.g. Ground, 2nd"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Total Floors</label>
                            <input
                                type="number"
                                min={1}
                                value={form.totalFloors}
                                onChange={(e) => setField("totalFloors", Number(e.target.value))}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Parking</label>
                            <select
                                value={form.parking}
                                onChange={(e) => setField("parking", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none"
                            >
                                <option value="Covered">Covered Parking</option>
                                <option value="Open">Open Parking</option>
                                <option value="Both">Covered &amp; Open</option>
                                <option value="None">No Parking</option>
                            </select>
                        </div>
                    </div>

                    {/* Amenities Multi-Select */}
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-2">
                            Click to Select Included Amenities &amp; Facilities
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {activeAmenitiesList.map((am) => {
                                const active = form.amenities.includes(am);
                                return (
                                    <button
                                        key={am}
                                        type="button"
                                        onClick={() => toggleAmenity(am)}
                                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition cursor-pointer ${
                                            active
                                                ? "bg-teal-50 border-[#0D9488] text-[#0D9488]"
                                                : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300"
                                        }`}
                                    >
                                        {active && <CheckCircle2 size={13} />}
                                        <span>{am}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* STEP 4: Photos, Live Preview & Owner Contact */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
                    <h2 className="text-base sm:text-lg font-black text-[#14263D] border-b border-slate-100 pb-3">
                        4. Property Photos &amp; Owner Contact Details
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 p-6 text-center cursor-pointer transition">
                            <UploadCloud size={28} className="text-[#0D9488] mb-2" />
                            <span className="text-xs font-black text-[#14263D]">
                                Upload Property Photos from Device
                            </span>
                            <span className="text-[11px] text-slate-500 mt-0.5">
                                JPG, PNG, WEBP — Automatically optimized (Up to 15 photos)
                            </span>
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                onChange={handlePhotoUpload}
                                className="hidden"
                            />
                        </label>

                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                            <span className="text-xs font-bold text-slate-700 block mb-2">
                                Or Click to Use Sample Property Photos:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {REAL_INDIAN_PRESET_PHOTOS.map((preset) => (
                                    <button
                                        key={preset.url}
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                photos: prev.photos.includes(preset.url)
                                                    ? prev.photos
                                                    : [...prev.photos, preset.url].slice(0, 15)
                                            }))
                                        }
                                        className="rounded-lg bg-white hover:bg-teal-50 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition cursor-pointer"
                                    >
                                        + {preset.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Photo Gallery Reorder & Cover Selector */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {form.photos.map((photo, idx) => {
                            const isCover = form.coverPhoto === photo;
                            return (
                                <div
                                    key={idx}
                                    className={`relative rounded-2xl overflow-hidden border-2 bg-slate-900 ${
                                        isCover ? "border-amber-500 ring-2 ring-amber-400/50" : "border-slate-200"
                                    }`}
                                >
                                    <img src={photo} alt="" className="h-28 w-full object-cover" />
                                    {isCover && (
                                        <span className="absolute top-2 left-2 rounded-md bg-amber-500 px-2 py-0.5 text-[9px] font-black uppercase text-slate-950">
                                            Cover Photo
                                        </span>
                                    )}
                                    <div className="flex items-center justify-between bg-slate-950/90 px-2 py-1.5 text-white">
                                        <button
                                            type="button"
                                            onClick={() => setField("coverPhoto", photo)}
                                            className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 hover:underline cursor-pointer"
                                        >
                                            <Star size={11} /> Set Cover
                                        </button>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => movePhoto(idx, -1)}
                                                className="p-1 hover:text-amber-400 cursor-pointer"
                                                title="Move left"
                                            >
                                                <ArrowUp size={12} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => movePhoto(idx, 1)}
                                                className="p-1 hover:text-amber-400 cursor-pointer"
                                                title="Move right"
                                            >
                                                <ArrowDown size={12} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => removePhoto(idx)}
                                                className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                                                title="Remove photo"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Live Rental Card Preview */}
                    <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/50 via-white to-slate-50 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                        <img
                            src={form.coverPhoto || form.photos?.[0] || "/properties/residential-flat.jpg"}
                            alt="Cover preview"
                            className="h-24 w-32 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase text-[#0D9488]">
                                <span>For Rent</span>
                                <span>•</span>
                                <span>{form.subType}</span>
                                <span>•</span>
                                <span>{form.postedByRole === "Owner" ? "Direct Owner (₹0 Brokerage)" : "Agent"}</span>
                            </div>
                            <h3 className="text-sm sm:text-base font-black text-slate-900 truncate mt-0.5">
                                {form.title || `Rental ${form.subType} in ${form.locality || form.city}`}
                            </h3>
                            <p className="text-xs text-slate-500 truncate">
                                {form.locality || "Locality"}, {form.city || "City"}, {form.state} {form.pincode}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700">
                                <span className="text-[#0D9488] font-black">
                                    ₹{Number(form.monthlyRent || 0).toLocaleString("en-IN")}/mo
                                </span>
                                <span>Deposit: ₹{Number(form.securityDeposit || 0).toLocaleString("en-IN")}</span>
                                <span>
                                    {!isCommercial && form.bhk > 0 ? `${form.bhk} BHK • ` : ""}
                                    {form.builtUpArea} sq.ft • {form.furnishing}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Owner Contact Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Your Name *</label>
                            <input
                                type="text"
                                required
                                value={form.ownerName}
                                onChange={(e) => setField("ownerName", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Mobile Number (Masked Publicly) *
                            </label>
                            <input
                                type="tel"
                                required
                                value={form.ownerPhone}
                                onChange={(e) => setField("ownerPhone", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                            <input
                                type="email"
                                value={form.ownerEmail}
                                onChange={(e) => setField("ownerEmail", e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <ShieldCheck size={16} className="text-[#0D9488] shrink-0" />
                            <span>
                                Your phone number stays masked until a logged-in tenant submits a verified rental application or enquiry.
                            </span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSave(true)}
                                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-3 text-xs font-black text-slate-700 transition cursor-pointer"
                            >
                                Save as Draft
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSave(false)}
                                className="rounded-xl bg-[#0D9488] hover:bg-teal-700 px-6 py-3 text-xs font-black text-white shadow-lg transition cursor-pointer"
                            >
                                {submitting
                                    ? "Submitting..."
                                    : isEdit
                                    ? "Update Rental Property"
                                    : "Submit Rental Property"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <MarketplaceAuthModal
                isOpen={authModalOpen}
                onClose={() => setAuthModalOpen(false)}
                initialMode="register"
                onSuccess={(u) => setMktUser(u)}
            />
        </div>
    );
}
