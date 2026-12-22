import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
    MessageSquare,
    Send,
    X,
    Home,
    BedDouble,
    Briefcase,
    ShieldCheck,
    IndianRupee
} from "lucide-react";
import {
    startMarketplaceConversation,
    sendMarketplaceMessage,
    getStoredMarketplaceUser,
    getRentalCategoryFromListing,
    RENTAL_CATEGORY_CHAT_PRESETS
} from "../../services/marketplaceService";
import { formatINR } from "../../utils/formatters";
import { useApp } from "../../context/AppContext";

const CATEGORY_ICONS = {
    "Flats & Houses": Home,
    "PG & Rooms": BedDouble,
    "Offices & Shops": Briefcase
};

export default function RentalCategoryChatModal({
    isOpen,
    onClose,
    listing,
    categoryListings = [],
    onSelectListing,
    onRequireAuth
}) {
    const navigate = useNavigate();
    const { addToast } = useApp();

    const [conversation, setConversation] = useState(null);
    const [messages, setMessages] = useState([]);
    const [loadingChat, setLoadingChat] = useState(false);
    const [sendingChat, setSendingChat] = useState(false);
    const [chatText, setChatText] = useState("");
    const [chatOffer, setChatOffer] = useState("");
    const messagesEndRef = useRef(null);

    const activeListing = listing || categoryListings[0] || null;
    const rentalCategory = activeListing
        ? getRentalCategoryFromListing(
              activeListing.subType,
              activeListing.category,
              activeListing.title
          )
        : "Flats & Houses";
    const categoryMeta =
        RENTAL_CATEGORY_CHAT_PRESETS[rentalCategory] || RENTAL_CATEGORY_CHAT_PRESETS["Flats & Houses"];
    const CategoryIcon = CATEGORY_ICONS[rentalCategory] || Home;

    useEffect(() => {
        if (!isOpen || !activeListing?._id) return;
        let mounted = true;
        (async () => {
            try {
                setLoadingChat(true);
                const res = await startMarketplaceConversation({ listingId: activeListing._id });
                if (!mounted) return;
                if (res?.data) setConversation(res.data);
                if (Array.isArray(res?.messages)) setMessages(res.messages);
                else setMessages([]);
            } catch (err) {
                if (err?.response?.status === 401 && onRequireAuth) {
                    onClose?.();
                    onRequireAuth(activeListing);
                }
            } finally {
                if (mounted) setLoadingChat(false);
            }
        })();
        return () => {
            mounted = false;
        };
    }, [isOpen, activeListing, onClose, onRequireAuth]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    if (!isOpen || !activeListing) return null;

    const coverSrc =
        activeListing.coverPhoto ||
        activeListing.photos?.[0] ||
        "/properties/residential-flat.jpg";
    const monthlyRent = Number(activeListing.monthlyRent || activeListing.price || 0);

    const handleSend = async (e) => {
        e.preventDefault();
        const cleanText = chatText.trim();
        if (!cleanText) return;
        try {
            setSendingChat(true);
            const offerVal = chatOffer ? Number(chatOffer) : null;
            if (conversation?._id) {
                const res = await sendMarketplaceMessage(conversation._id, {
                    text: cleanText,
                    offerAmount: offerVal
                });
                if (res?.data) {
                    setMessages((prev) => {
                        const next = [...prev, res.data];
                        if (res.autoReply) next.push(res.autoReply);
                        return next;
                    });
                }
                if (res?.conversation) {
                    setConversation(res.conversation);
                }
            } else {
                const res = await startMarketplaceConversation({
                    listingId: activeListing._id,
                    initialMessage: cleanText,
                    offerAmount: offerVal
                });
                if (res?.data) setConversation(res.data);
                if (Array.isArray(res?.messages)) {
                    setMessages(res.messages);
                } else {
                    const nextMsgs = [];
                    if (res?.message) nextMsgs.push(res.message);
                    if (res?.autoReply) nextMsgs.push(res.autoReply);
                    if (nextMsgs.length > 0) setMessages((prev) => [...prev, ...nextMsgs]);
                }
            }
            setChatText("");
            setChatOffer("");
            addToast(`Message sent to ${activeListing.ownerName || "Landlord"}!`, "success");
        } catch (err) {
            if (err?.response?.status === 401 && onRequireAuth) {
                onClose?.();
                onRequireAuth(activeListing);
            } else {
                addToast(err?.response?.data?.message || "Unable to send message right now.", "error");
            }
        } finally {
            setSendingChat(false);
        }
    };

    const currentUser = getStoredMarketplaceUser();

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4">
            <div className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-scale-up flex flex-col max-h-[92vh]">
                {/* Category-Aware Header */}
                <div className="bg-gradient-to-r from-[#14263D] via-[#133B5C] to-[#0D9488] px-5 py-4 text-white flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-3">
                        <div className="h-10 w-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                            <CategoryIcon size={19} className="text-amber-300" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${categoryMeta.badgeTone}`}
                                >
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    {categoryMeta.label} Messenger
                                </span>
                                <span className="text-[10px] text-teal-100 font-semibold hidden sm:inline">
                                    • {categoryMeta.tagline}
                                </span>
                            </div>
                            <h3 className="text-sm sm:text-base font-black truncate mt-0.5">
                                Chat with {activeListing.ownerName || "Property Owner"} (
                                {activeListing.postedByRole || "Owner"})
                            </h3>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                                onClose?.();
                                navigate(
                                    `/marketplace/dashboard?tab=chats&category=${encodeURIComponent(
                                        rentalCategory
                                    )}${conversation?._id ? `&conv=${conversation._id}` : ""}`
                                );
                            }}
                            className="rounded-xl bg-white/15 hover:bg-white/25 px-3 py-1.5 text-[11px] font-black text-white transition cursor-pointer"
                        >
                            Full Inbox
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-full bg-white/10 hover:bg-white/20 p-1.5 text-white cursor-pointer"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Optional Switcher When Browsing Multiple Listings in a Rental Category */}
                {categoryListings.length > 1 && onSelectListing && (
                    <div className="bg-slate-900 px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-800">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-300 shrink-0">
                            {rentalCategory} Listings:
                        </span>
                        {categoryListings.map((item) => {
                            const isSelected = String(item._id) === String(activeListing._id);
                            return (
                                <button
                                    key={item._id}
                                    type="button"
                                    onClick={() => onSelectListing(item)}
                                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                                        isSelected
                                            ? "bg-[#0D9488] text-white"
                                            : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                    }`}
                                >
                                    {item.title.slice(0, 26)}
                                    {item.title.length > 26 ? "…" : ""} (
                                    {formatINR(item.monthlyRent || item.price)}/mo)
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Active Rental Property Context Strip */}
                <div className="flex items-center justify-between gap-3 bg-slate-50 border-b border-slate-200 px-5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                        <img
                            src={coverSrc}
                            alt={activeListing.title}
                            className="h-11 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                            <div className="text-xs font-black text-[#14263D] truncate">
                                {activeListing.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#0D9488]">
                                <span>{formatINR(monthlyRent)}/mo</span>
                                {activeListing.securityDeposit ? (
                                    <span className="text-slate-500">
                                        • Deposit: {formatINR(activeListing.securityDeposit)}
                                    </span>
                                ) : null}
                                <span className="text-slate-400">
                                    • {activeListing.locality}, {activeListing.city}
                                </span>
                            </div>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800 shrink-0">
                        <ShieldCheck size={11} /> {rentalCategory}
                    </span>
                </div>

                {/* Live Chat Message Feed */}
                <div className="flex-1 overflow-y-auto bg-slate-50/70 p-4 space-y-3 min-h-[220px] max-h-[310px]">
                    {loadingChat ? (
                        <div className="text-center py-10 text-xs font-semibold text-slate-400">
                            Connecting to {rentalCategory} chat desk...
                        </div>
                    ) : messages.length === 0 ? (
                        <div className="text-center py-6 px-4">
                            <MessageSquare size={26} className="mx-auto text-[#0D9488] mb-2 opacity-80" />
                            <p className="text-xs font-bold text-slate-700">
                                Start a {rentalCategory} conversation with {activeListing.ownerName}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Click any quick question below or send your monthly rent offer.
                            </p>
                        </div>
                    ) : (
                        messages.map((msg, idx) => {
                            const isMine =
                                (currentUser?._id &&
                                    String(msg.senderId) === String(currentUser._id) &&
                                    msg.senderName !== activeListing.ownerName) ||
                                (currentUser?.name &&
                                    msg.senderName === currentUser.name &&
                                    msg.senderName !== activeListing.ownerName);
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
                                            {isMine ? "You" : msg.senderName || activeListing.ownerName}
                                        </div>
                                        {msg.offerAmount ? (
                                            <div className="mb-1.5 inline-flex items-center gap-1 rounded-lg bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 text-[11px] font-black text-amber-500">
                                                <IndianRupee size={11} />
                                                <span>
                                                    Rent Offer: ₹{Number(msg.offerAmount).toLocaleString("en-IN")}/mo
                                                </span>
                                            </div>
                                        ) : null}
                                        <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Category-Specific Quick Question Chips */}
                <div className="px-4 py-2.5 bg-white border-t border-slate-100">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                        Quick {rentalCategory} Questions:
                    </span>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {categoryMeta.quickQuestions.map((chip) => (
                            <button
                                key={chip}
                                type="button"
                                onClick={() => setChatText(chip)}
                                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${categoryMeta.pillTone}`}
                            >
                                {chip}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Composer */}
                <form onSubmit={handleSend} className="p-4 bg-white border-t border-slate-200 space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            type="number"
                            value={chatOffer}
                            onChange={(e) => setChatOffer(e.target.value)}
                            placeholder={`${categoryMeta.offerLabel} (e.g. ${Math.round(
                                (monthlyRent || 18000) * 0.95
                            )})`}
                            className="sm:w-56 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D9488]"
                        />
                        <div className="flex-1 flex gap-2">
                            <input
                                type="text"
                                required
                                value={chatText}
                                onChange={(e) => setChatText(e.target.value)}
                                placeholder={`Message ${activeListing.ownerName || "Owner"} about this ${rentalCategory.toLowerCase()}...`}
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
}
