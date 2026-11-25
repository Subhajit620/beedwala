import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
  Building2,
  PlusCircle,
  MessageSquare,
  Heart,
  Calendar,
  Eye,
  CheckCircle2,
  Clock,
  Edit3,
  Trash2,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Bell,
  Phone,
  MapPin,
  Flag,
  Ban,
  IndianRupee,
  RefreshCw,
  ArrowUpRight,
  LogOut,
  CheckCheck,
  Archive,
  FileCheck2,
  X,
} from "lucide-react";
import {
  fetchMarketplaceDashboard,
  fetchMarketplaceConversations,
  fetchMarketplaceMessages,
  sendMarketplaceMessage,
  toggleBlockConversation,
  subscribeMarketplaceRealtime,
  updateMarketplaceEnquiry,
  updateRentalApplication,
  updateMarketplaceListingStatus,
  deleteMarketplaceListing,
  updateMarketplaceProfile,
  sendMarketplaceOtp,
  verifyMarketplaceOtp,
  submitMarketplaceReport,
  getStoredMarketplaceUser,
  getMarketplaceToken,
  clearMarketplaceSession,
  quickSyncVisitorToMarketplace,
  formatInrPrice,
  getRentalCategoryFromListing,
  RENTAL_CATEGORY_CHAT_PRESETS,
} from "../services/marketplaceService";
import { useApp } from "../context/AppContext";
import MarketplaceCard from "../components/marketplace/MarketplaceCard";
import MarketplaceAuthModal from "../components/marketplace/MarketplaceAuthModal";

export default function MarketplaceDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { visitorUser, logoutVisitor } = useApp();

  const rawInitialTab = searchParams.get("tab") || "owner";
  const initialTab =
    rawInitialTab === "my-applications" || rawInitialTab === "my-enquiries"
      ? "buyer"
      : rawInitialTab === "owner-applications" || rawInitialTab === "owner-enquiries" || rawInitialTab === "my-listings"
      ? "owner"
      : rawInitialTab;
  const initialConversationId =
    searchParams.get("conv") || searchParams.get("conversationId") || "";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [mktUser, setMktUser] = useState(() => getStoredMarketplaceUser());
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [ownerData, setOwnerData] = useState({
    stats: {
      totalListed: 0,
      activeListings: 0,
      pendingListings: 0,
      draftListings: 0,
      rentedOrSold: 0,
      totalViews: 0,
      newEnquiries: 0,
      scheduledVisits: 0,
    },
    listings: [],
    enquiries: [],
    applications: [],
    visits: [],
  });

  const [buyerData, setBuyerData] = useState({
    savedProperties: [],
    recentlyViewed: [],
    enquiries: [],
    applications: [],
    visits: [],
    notifications: [],
  });

  const [conversations, setConversations] = useState([]);
  const [chatCategoryFilter, setChatCategoryFilter] = useState(
    () => searchParams.get("category") || "All"
  );
  const [activeConversationId, setActiveConversationId] = useState(initialConversationId);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState("");
  const [offerAmount, setOfferAmount] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Owner Enquiry Reply state
  const [replyTargetId, setReplyTargetId] = useState(null);
  const [replyForm, setReplyForm] = useState({
    status: "Contacted",
    ownerReply: "",
    visitStatus: "Confirmed",
  });

  // Profile Settings state
  const [profileForm, setProfileForm] = useState({
    name: "",
    phone: "",
    city: "",
    role: "Owner",
    bio: "",
    agencyName: "",
    reraNumber: "",
    emailAlerts: true,
    smsAlerts: true,
    chatAlerts: true,
    visitReminders: true,
  });
  const [otpBannerCode, setOtpBannerCode] = useState("");
  const [otpInput, setOtpInput] = useState("");

  // Abuse report modal state
  const [reportModal, setReportModal] = useState({
    open: false,
    targetType: "message",
    targetId: "",
    reason: "Spam / Abusive Chat",
    details: "",
  });

  const messagesEndRef = useRef(null);

  const showNotice = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  // Sync visitor or load user
  useEffect(() => {
    let mounted = true;
    async function initAuth() {
      const existing = getStoredMarketplaceUser();
      const token = getMarketplaceToken();
      if (existing && token) {
        if (mounted) setMktUser(existing);
        return;
      }
      if (visitorUser) {
        try {
          const synced = await quickSyncVisitorToMarketplace(visitorUser);
          if (mounted && synced?.user) setMktUser(synced.user);
        } catch {
          // ignore
        }
      }
    }
    initAuth();
    return () => {
      mounted = false;
    };
  }, [visitorUser]);

  const loadAllDashboardData = useCallback(async () => {
    if (!getMarketplaceToken() && !getStoredMarketplaceUser()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const dashRes = await fetchMarketplaceDashboard();
      const ownerEnq = dashRes.ownerEnquiries || dashRes.data?.receivedEnquiries || [];
      const sentEnq = dashRes.mySentEnquiries || dashRes.data?.sentEnquiries || [];

      setOwnerData({
        stats: dashRes.ownerMetrics || {},
        listings: dashRes.myListings || dashRes.data?.myListings || [],
        enquiries: ownerEnq,
        applications: dashRes.ownerApplications || dashRes.data?.receivedApplications || [],
        visits: ownerEnq.filter((e) => e.preferredVisitDate || (e.visitStatus && e.visitStatus !== "None")),
      });

      setBuyerData({
        savedProperties: dashRes.savedListings || dashRes.data?.wishlist || [],
        recentlyViewed: dashRes.recentlyViewed || dashRes.data?.recentlyViewed || [],
        enquiries: sentEnq,
        applications: dashRes.myApplications || dashRes.data?.sentApplications || [],
        visits: sentEnq.filter((e) => e.preferredVisitDate || (e.visitStatus && e.visitStatus !== "None")),
        notifications: dashRes.notifications || dashRes.data?.notifications || [],
      });

      setConversations(dashRes.conversations || dashRes.data?.conversations || []);
      setPlans(dashRes.plans || []);

      if (dashRes.user) {
        setMktUser(dashRes.user);
        setProfileForm({
          name: dashRes.user.name || "",
          phone: dashRes.user.phone || "",
          city: dashRes.user.city || "",
          role: dashRes.user.role || "Owner",
          bio: dashRes.user.bio || "",
          agencyName: dashRes.user.agencyName || "",
          reraNumber: dashRes.user.reraNumber || "",
          emailAlerts: dashRes.user.notificationPreferences?.emailAlerts ?? true,
          smsAlerts: dashRes.user.notificationPreferences?.smsAlerts ?? true,
          chatAlerts: dashRes.user.notificationPreferences?.chatAlerts ?? true,
          visitReminders: dashRes.user.notificationPreferences?.visitReminders ?? true,
        });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  // Keep tab & activeConversationId synced when URL query params (?tab=chats&conv=...) change
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const convParam = searchParams.get("conv") || searchParams.get("conversationId");
    const catParam = searchParams.get("category");
    if (tabParam) {
      const normalized =
        tabParam === "my-applications" || tabParam === "my-enquiries"
          ? "buyer"
          : tabParam === "owner-applications" || tabParam === "owner-enquiries" || tabParam === "my-listings"
          ? "owner"
          : tabParam;
      // oxlint-disable-next-line react/set-state-in-effect -- sync activeTab with URL query parameter
      setActiveTab(normalized);
    }
    if (convParam) {
      setActiveConversationId(convParam);
    }
    if (catParam) {
      setChatCategoryFilter(catParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (mktUser) {
      // oxlint-disable-next-line react/set-state-in-effect -- load initial dashboard data when user session is ready
      loadAllDashboardData();
    } else {
      setLoading(false);
    }
  }, [mktUser, loadAllDashboardData]);

  // Load selected conversation messages
  const loadMessages = useCallback(async (convId) => {
    if (!convId || (!getMarketplaceToken() && !getStoredMarketplaceUser())) return;
    try {
      const data = await fetchMarketplaceMessages(convId);
      if (data.conversation) {
        setActiveConversation(data.conversation);
      } else {
        setConversations((prev) => {
          const found = prev.find((c) => String(c._id) === String(convId)) || null;
          setActiveConversation(found);
          return prev;
        });
      }
      setMessages(data.data || []);
      setConversations((prev) =>
        prev.map((c) =>
          String(c._id) === String(convId)
            ? { ...c, unreadByOwner: 0, unreadByBuyer: 0 }
            : c
        )
      );
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (activeConversationId && mktUser) {
      // oxlint-disable-next-line react/set-state-in-effect -- fetch conversation messages when activeConversationId changes
      loadMessages(activeConversationId);
    } else if (!activeConversationId && conversations.length > 0 && activeTab === "chats") {
      setActiveConversationId(String(conversations[0]._id));
    }
  }, [activeConversationId, mktUser, conversations, activeTab, loadMessages]);

  // Real-time SSE listener for instant OLX-style chat & notifications
  useEffect(() => {
    if (!mktUser) return undefined;
    const unsubscribe = subscribeMarketplaceRealtime((payload) => {
      if (payload.type === "chat_message") {
        const eventData = payload.payload || payload.data;
        const incomingConvId = String(
          eventData?.conversation?._id || eventData?.message?.conversationId || ""
        );
        const incomingMsg = eventData?.message;
        if (incomingConvId === String(activeConversationId) && incomingMsg) {
          setMessages((prev) => {
            const exists = prev.some((m) => String(m._id) === String(incomingMsg._id));
            return exists ? prev : [...prev, incomingMsg];
          });
        }
        fetchMarketplaceConversations()
          .then((res) => setConversations(res.data || []))
          .catch(() => {});
      } else if (payload.type === "enquiry_created" || payload.type === "enquiry_updated") {
        loadAllDashboardData();
      }
    });
    return unsubscribe;
  }, [mktUser, activeConversationId, loadAllDashboardData]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleStatusChange = async (listingId, status) => {
    try {
      await updateMarketplaceListingStatus(listingId, status);
      showNotice(`Listing marked as ${status}.`);
      loadAllDashboardData();
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Could not update listing status.");
    }
  };

  const handleDeleteListing = async (listingId) => {
    try {
      await deleteMarketplaceListing(listingId);
      showNotice("Listing deleted.");
      loadAllDashboardData();
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Could not delete listing.");
    }
  };

  const openEnquiryReply = (enq) => {
    setReplyTargetId(enq._id);
    setReplyForm({
      status: enq.status === "New" ? "Contacted" : enq.status,
      ownerReply: enq.ownerReply || "",
      visitStatus: enq.visitStatus && enq.visitStatus !== "None" ? enq.visitStatus : "Confirmed",
    });
  };

  const handleSaveEnquiryReply = async (enquiryId) => {
    try {
      await updateMarketplaceEnquiry(enquiryId, replyForm);
      setReplyTargetId(null);
      showNotice("Enquiry updated & buyer notified.");
      loadAllDashboardData();
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Failed to update enquiry.");
    }
  };

  const handleUpdateRentalApp = async (appId, payload) => {
    try {
      const res = await updateRentalApplication(appId, payload);
      showNotice(res.message || "Rental application updated.");
      loadAllDashboardData();
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Failed to update rental application.");
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!activeConversationId || (!chatText.trim() && !offerAmount)) return;
    setSendingChat(true);
    try {
      const res = await sendMarketplaceMessage(activeConversationId, {
        text:
          chatText.trim() ||
          `Hello, I would like to make an offer of ${formatInrPrice(Number(offerAmount))}.`,
        offerAmount: offerAmount ? Number(offerAmount) : null,
      });
      if (res.data) {
        setMessages((prev) => {
          let next = [...prev];
          if (!next.some((m) => String(m._id) === String(res.data._id))) {
            next.push(res.data);
          }
          if (res.autoReply && !next.some((m) => String(m._id) === String(res.autoReply._id))) {
            next.push(res.autoReply);
          }
          return next;
        });
      }
      if (res.conversation) {
        setActiveConversation(res.conversation);
        setConversations((prev) =>
          prev.map((c) => (String(c._id) === String(res.conversation._id) ? res.conversation : c))
        );
      }
      setChatText("");
      setOfferAmount("");
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Could not send message.");
    } finally {
      setSendingChat(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activeConversationId) return;
    try {
      const res = await toggleBlockConversation(activeConversationId);
      if (res.data) setActiveConversation(res.data);
      showNotice(res.message || "Conversation block status updated.");
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Could not toggle block.");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await updateMarketplaceProfile({
        name: profileForm.name,
        phone: profileForm.phone,
        city: profileForm.city,
        role: profileForm.role,
        bio: profileForm.bio,
        agencyName: profileForm.agencyName,
        reraNumber: profileForm.reraNumber,
        notificationPreferences: {
          emailAlerts: profileForm.emailAlerts,
          smsAlerts: profileForm.smsAlerts,
          chatAlerts: profileForm.chatAlerts,
          visitReminders: profileForm.visitReminders,
        },
      });
      if (res.user) setMktUser(res.user);
      showNotice("Profile & role preferences saved!");
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Failed to update profile.");
    }
  };

  const handleSendOtp = async () => {
    try {
      const res = await sendMarketplaceOtp(profileForm.phone || mktUser?.phone || mktUser?.email);
      setOtpBannerCode(res.otpPreview || "");
      showNotice(res.message || "OTP sent to your mobile.");
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Failed to send OTP.");
    }
  };

  const handleVerifyOtpCode = async () => {
    try {
      const res = await verifyMarketplaceOtp(
        profileForm.phone || mktUser?.phone || mktUser?.email,
        otpInput
      );
      if (res.user) setMktUser(res.user);
      setOtpBannerCode("");
      setOtpInput("");
      showNotice("Mobile number verified with OTP!");
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Invalid OTP code.");
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await submitMarketplaceReport({
        targetType: reportModal.targetType,
        targetId: reportModal.targetId,
        reason: reportModal.reason,
        details: reportModal.details,
      });
      setReportModal({ ...reportModal, open: false, details: "" });
      showNotice("Report submitted to Bidwallah Trust & Safety team.");
    } catch (err) {
      showNotice(err.response?.data?.message || err.message || "Could not submit report.");
    }
  };

  const handleLogout = () => {
    clearMarketplaceSession();
    logoutVisitor();
    setMktUser(null);
    navigate("/marketplace");
  };

  if (!mktUser && !loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] pt-28 pb-20 px-4">
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-slate-200/90 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200 text-teal-600 flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#14263D] mb-2">
            Rental Property Hub &amp; Live Messenger
          </h1>
          <p className="text-sm text-slate-500 mb-6">
            Sign in or register to manage your rental property listings, track your rental applications, chat directly with landlords and tenants, and schedule property visits.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-sm shadow-sm cursor-pointer"
            >
              Sign In / Register Now
            </button>
            <Link
              to="/rent-property"
              className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
            >
              Browse Rental Properties
            </Link>
          </div>
        </div>

        <MarketplaceAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(user) => setMktUser(user)}
        />
      </div>
    );
  }

  const currentUid = String(mktUser?._id || mktUser?.id || "");
  const totalUnreadChats = conversations.reduce((acc, c) => {
    const isOwner = String(c.ownerId) === currentUid;
    return acc + (isOwner ? c.unreadByOwner || 0 : c.unreadByBuyer || 0);
  }, 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F8FAFC] via-teal-50/15 to-[#F8FAFC] pb-20">
      {/* Top Light Aurora Workspace Header */}
      <div className="mkt-aurora-bg text-slate-900 border-b border-teal-200/80 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-teal-300/20 blur-3xl animate-orb-drift" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4 mkt-reveal-up">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0D9488] to-emerald-500 flex items-center justify-center text-white font-black text-xl shadow-md shadow-teal-500/20">
                {mktUser?.name ? mktUser.name.charAt(0).toUpperCase() : "U"}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    {mktUser?.name || "Marketplace Member"}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0D9488] text-[11px] font-extrabold uppercase tracking-wider">
                    {mktUser?.role || "Owner"} Account
                  </span>
                  {mktUser?.isPhoneVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" /> OTP Verified
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                  {mktUser?.email} {mktUser?.phone ? `• +91 ${mktUser.phone}` : ""} • Unified Landlord &amp; Tenant Rental Hub
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 mkt-reveal-up mkt-delay-1">
              <Link
                to="/marketplace/post"
                className="mkt-btn-shine inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-slate-950 font-extrabold text-xs sm:text-sm shadow-sm transition-all hover:-translate-y-0.5"
              >
                <PlusCircle className="w-4 h-4" />
                Post Rental Property
              </Link>
              <Link
                to="/rent-property"
                className="mkt-btn-shine inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/90 hover:bg-teal-50 border border-teal-200 text-[#14263D] font-bold text-xs sm:text-sm shadow-2xs transition-all"
              >
                Browse Rentals <ArrowUpRight className="w-4 h-4 text-[#0D9488]" />
              </Link>
              <button
                type="button"
                onClick={loadAllDashboardData}
                className="p-2.5 rounded-xl bg-white/90 hover:bg-teal-50 border border-slate-200 text-slate-700 cursor-pointer transition-all"
                title="Refresh Data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs cursor-pointer transition-all"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Role & Activity Mode Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar mt-6 pt-4 border-t border-teal-200/60">
            {[
              {
                id: "owner",
                label: "Landlord / Owner Hub",
                icon: Building2,
                badge: (ownerData.applications?.length || 0) + (ownerData.stats.newEnquiries || 0),
              },
              {
                id: "buyer",
                label: "Tenant Hub (Applications & Saved)",
                icon: Heart,
                badge: (buyerData.applications?.length || 0) + (buyerData.savedProperties?.length || 0),
              },
              {
                id: "chats",
                label: "Live Chat Messenger",
                icon: MessageSquare,
                badge: totalUnreadChats,
              },
              {
                id: "visits",
                label: "Scheduled Visits",
                icon: Calendar,
                badge: (ownerData.visits?.length || 0) + (buyerData.visits?.length || 0),
              },
              {
                id: "profile",
                label: "Profile & Mobile OTP",
                icon: UserCheck,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`mkt-btn-shine inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#0D9488] to-teal-500 text-white shadow-sm shadow-teal-500/20"
                      : "bg-white/85 text-slate-700 border border-slate-200/80 hover:border-teal-300 hover:text-[#0D9488]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active ? "bg-white text-[#0D9488]" : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {toast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold flex items-center justify-between">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast("")} className="text-emerald-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* TAB 1: OWNER & SELLER DASHBOARD */}
        {activeTab === "owner" && (
          <div className="space-y-8">
            {/* 7 Owner Metric Widgets */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3.5">
              {[
                {
                  label: "Total Listed",
                  value: ownerData.stats.totalListed || 0,
                  icon: Building2,
                  tone: "bg-gradient-to-br from-teal-50 via-white to-sky-50 text-[#14263D] border border-teal-200",
                },
                {
                  label: "Active Listings",
                  value: ownerData.stats.activeListings || 0,
                  icon: CheckCircle2,
                  tone: "bg-emerald-50/80 text-emerald-700 border border-emerald-200",
                },
                {
                  label: "Pending Review",
                  value: ownerData.stats.pendingListings || 0,
                  icon: Clock,
                  tone: "bg-amber-50/80 text-amber-700 border border-amber-200",
                },
                {
                  label: "Listing Views",
                  value: ownerData.stats.totalViews || 0,
                  icon: Eye,
                  tone: "bg-sky-50/80 text-sky-700 border border-sky-200",
                },
                {
                  label: "New Enquiries",
                  value: ownerData.stats.newEnquiries || 0,
                  icon: MessageSquare,
                  tone: "bg-teal-50/80 text-teal-700 border border-teal-200",
                },
                {
                  label: "Scheduled Visits",
                  value: ownerData.stats.scheduledVisits || 0,
                  icon: Calendar,
                  tone: "bg-purple-50/80 text-purple-700 border border-purple-200",
                },
                {
                  label: "Rented / Sold",
                  value: ownerData.stats.rentedOrSold || 0,
                  icon: Sparkles,
                  tone: "bg-slate-50 text-slate-700 border border-slate-200",
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className={`mkt-card-spring rounded-2xl p-4 flex flex-col justify-between ${stat.tone}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                        {stat.label}
                      </span>
                      <Icon className="w-4 h-4 opacity-80" />
                    </div>
                    <p className="text-2xl font-black">{stat.value}</p>
                  </div>
                );
              })}
            </div>

            {/* Owner Listings Management Table / Cards */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-lg font-extrabold text-[#14263D]">
                    My Rental Property Listings ({ownerData.listings.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage your rental properties, mark properties as Rented, edit monthly rent/details, or archive.
                  </p>
                </div>
                <Link
                  to="/marketplace/post"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs self-start"
                >
                  <PlusCircle className="w-4 h-4" /> Post New Rental Property
                </Link>
              </div>

              {ownerData.listings.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">
                    You haven&apos;t posted any properties yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    List your flat, house, villa, plot, or commercial shop for Rent or Sale in 2 minutes.
                  </p>
                  <Link
                    to="/marketplace/post"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14263D] text-white font-bold text-xs"
                  >
                    <PlusCircle className="w-4 h-4" /> Post Your First Property
                  </Link>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {ownerData.listings.map((item) => (
                    <div
                      key={item._id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 hover:border-teal-300 transition-all bg-slate-50/50"
                    >
                      <div className="flex items-start sm:items-center gap-4">
                        <img
                          src={item.coverPhoto || item.photos?.[0] || "/properties/residential-flat.jpg"}
                          alt={item.title}
                          className="w-24 h-20 rounded-xl object-cover shrink-0 border border-slate-200"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                item.listingType === "Rent"
                                  ? "bg-teal-100 text-teal-800"
                                  : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              For {item.listingType}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                item.status === "Published"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : item.status === "Pending Review"
                                  ? "bg-amber-100 text-amber-800"
                                  : item.status === "Rented" || item.status === "Sold"
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {item.status}
                            </span>
                            {item.isVerified && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <ShieldCheck className="w-3.5 h-3.5" /> Verified
                              </span>
                            )}
                          </div>
                          <Link
                            to={`/marketplace/${item.slug || item._id}`}
                            className="text-sm sm:text-base font-extrabold text-[#14263D] hover:text-[#0D9488] line-clamp-1"
                          >
                            {item.title}
                          </Link>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-teal-600" />
                            {item.locality}, {item.city} •{" "}
                            <strong className="text-slate-800">
                              {formatInrPrice(item.price, item.listingType === "Rent")}
                            </strong>
                          </p>
                          <div className="flex items-center gap-4 mt-1.5 text-[11px] font-semibold text-slate-500">
                            <span>Views: {item.viewsCount || 0}</span>
                            <span>Enquiries: {item.enquiriesCount || 0}</span>
                            <span>Saved: {item.savesCount || 0}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/marketplace/edit/${item._id}`}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </Link>
                        {item.status === "Draft" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(item._id, "Pending Review")}
                            className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs cursor-pointer"
                          >
                            Submit for Review
                          </button>
                        )}
                        {item.listingType === "Rent" && item.status !== "Rented" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(item._id, "Rented")}
                            className="px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs cursor-pointer"
                          >
                            Mark Rented
                          </button>
                        )}
                        {item.listingType === "Sale" && item.status !== "Sold" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(item._id, "Sold")}
                            className="px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs cursor-pointer"
                          >
                            Mark Sold
                          </button>
                        )}
                        {item.status !== "Archived" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(item._id, "Archived")}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                            title="Archive Listing"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteListing(item._id)}
                          className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                          title="Delete Listing"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Incoming Tenant Rental Applications Management */}
            <div className="bg-white rounded-3xl border border-teal-200/80 p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h2 className="text-lg font-extrabold text-[#14263D] flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-[#0D9488]" />
                  <span>Received Tenant Rental Applications ({ownerData.applications.length})</span>
                </h2>
                <span className="rounded-full bg-teal-50 border border-teal-200 px-3 py-0.5 text-[11px] font-bold text-[#0D9488]">
                  Shortlist, Schedule Visits, Accept or Reject
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-5">
                Review verified tenant applications with move-in date, occupant count, and employment profile.
              </p>

              {ownerData.applications.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  No formal rental applications received yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {ownerData.applications.map((app) => (
                    <div
                      key={app._id}
                      className="p-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-teal-50/35 via-white to-slate-50/60 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#14263D]">
                              {app.applicantName}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-bold">
                              {app.status}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {app.employmentStatus} • {app.occupantsCount} Occupant{app.occupantsCount > 1 ? "s" : ""}
                            </span>
                            {app.preferredMoveInDate && (
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                                Move-In: {app.preferredMoveInDate}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Property: <strong className="text-slate-700">{app.listingTitle}</strong> •{" "}
                            <Phone className="w-3 h-3 inline" /> {app.phone} • {app.email}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {["Shortlisted", "Visit Scheduled", "Accepted", "Rejected"].map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                handleUpdateRentalApp(app._id, {
                                  status: st,
                                  markAsRented: st === "Accepted",
                                })
                              }
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                                app.status === st
                                  ? "bg-[#0D9488] text-white"
                                  : st === "Rejected"
                                  ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                                  : "bg-white hover:bg-teal-50 text-slate-700 border border-slate-200"
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>

                      {app.message && (
                        <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200/80">
                          &ldquo;{app.message}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Incoming Buyer & Tenant Enquiries Management */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1">
                Received Buyer &amp; Tenant Enquiries ({ownerData.enquiries.length})
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Accept, reply, schedule visits, or update enquiry status (`New`, `Contacted`, `Visit Scheduled`, `Negotiation`, `Closed`, `Cancelled`).
              </p>

              {ownerData.enquiries.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  No enquiries received yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {ownerData.enquiries.map((enq) => (
                    <div
                      key={enq._id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#14263D]">
                              {enq.name}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-bold">
                              {enq.status}
                            </span>
                            {enq.preferredVisitDate && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                                <Calendar className="w-3 h-3" /> Visit: {enq.preferredVisitDate}{" "}
                                {enq.preferredVisitTime} ({enq.visitStatus})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Property: <strong className="text-slate-700">{enq.listingTitle}</strong> •{" "}
                            <Phone className="w-3 h-3 inline" /> {enq.phone} • {enq.email}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEnquiryReply(enq)}
                          className="px-3.5 py-2 rounded-xl bg-[#14263D] hover:bg-slate-800 text-white font-bold text-xs self-start cursor-pointer"
                        >
                          Reply / Update Status
                        </button>
                      </div>

                      <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200/80">
                        &ldquo;{enq.message}&rdquo;
                      </p>

                      {enq.ownerReply && (
                        <p className="text-xs text-teal-800 bg-teal-50/80 p-3 rounded-xl border border-teal-200">
                          <strong>Your Reply:</strong> {enq.ownerReply}
                        </p>
                      )}

                      {replyTargetId === enq._id && (
                        <div className="p-4 rounded-2xl bg-white border border-teal-300 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Enquiry Status
                              </label>
                              <select
                                value={replyForm.status}
                                onChange={(e) =>
                                  setReplyForm({ ...replyForm, status: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                              >
                                {[
                                  "New",
                                  "Contacted",
                                  "Visit Scheduled",
                                  "Negotiation",
                                  "Closed",
                                  "Cancelled",
                                ].map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Visit Status
                              </label>
                              <select
                                value={replyForm.visitStatus}
                                onChange={(e) =>
                                  setReplyForm({ ...replyForm, visitStatus: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                              >
                                {["None", "Requested", "Confirmed", "Completed", "Declined"].map(
                                  (vst) => (
                                    <option key={vst} value={vst}>
                                      {vst}
                                    </option>
                                  )
                                )}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Message to Buyer / Tenant
                            </label>
                            <textarea
                              rows={2}
                              value={replyForm.ownerReply}
                              onChange={(e) =>
                                setReplyForm({ ...replyForm, ownerReply: e.target.value })
                              }
                              placeholder="Write your response or share exact visit instructions..."
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReplyTargetId(null)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEnquiryReply(enq._id)}
                              className="px-4 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-bold cursor-pointer"
                            >
                              Save &amp; Notify Buyer
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: RENTAL CATEGORY REAL-TIME CHAT SYSTEM */}
        {activeTab === "chats" && (() => {
          const resolveConvCategory = (c) =>
            c?.rentalCategory ||
            getRentalCategoryFromListing(c?.listingSubType, "", c?.listingTitle);
          const filteredConversations =
            chatCategoryFilter === "All"
              ? conversations
              : conversations.filter((c) => resolveConvCategory(c) === chatCategoryFilter);
          const activeConvCategory = activeConversation
            ? resolveConvCategory(activeConversation)
            : "Flats & Houses";
          const activeCategoryPreset =
            RENTAL_CATEGORY_CHAT_PRESETS[activeConvCategory] ||
            RENTAL_CATEGORY_CHAT_PRESETS["Flats & Houses"];

          return (
          <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
            {/* Left Thread List (Hidden on mobile when a conversation is open) */}
            <div
              className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col ${
                activeConversation ? "hidden lg:flex" : "flex"
              }`}
            >
              <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#14263D]">
                      Rental Category Chats ({filteredConversations.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Filter by Flats &amp; Houses, PG &amp; Rooms, or Offices &amp; Shops
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
                  </span>
                </div>

                {/* Rental Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {["All", "Flats & Houses", "PG & Rooms", "Offices & Shops"].map((cat) => {
                    const count =
                      cat === "All"
                        ? conversations.length
                        : conversations.filter((c) => resolveConvCategory(c) === cat).length;
                    const isActive = chatCategoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setChatCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                          isActive
                            ? "bg-[#0D9488] text-white border-[#0D9488]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-teal-300"
                        }`}
                      >
                        {cat === "All" ? "All Categories" : cat} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[540px]">
                {filteredConversations.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                    <p>
                      No active chats in{" "}
                      <strong>
                        {chatCategoryFilter === "All"
                          ? "any rental category"
                          : chatCategoryFilter}
                      </strong>{" "}
                      yet.
                    </p>
                    <Link
                      to={
                        chatCategoryFilter === "All"
                          ? "/rent-property"
                          : `/rent-property?subType=${encodeURIComponent(chatCategoryFilter)}`
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-[11px] font-black text-[#0D9488] hover:bg-teal-100"
                    >
                      Browse {chatCategoryFilter === "All" ? "Rentals" : chatCategoryFilter} &amp; Chat
                    </Link>
                  </div>
                ) : (
                  filteredConversations.map((conv) => {
                    const isSelected = String(conv._id) === String(activeConversationId);
                    const isOwner =
                      String(conv.ownerId) === currentUid && String(conv.buyerId) !== currentUid;
                    const counterpartName = isOwner ? conv.buyerName : conv.ownerName;
                    const myUnread = isOwner ? conv.unreadByOwner || 0 : conv.unreadByBuyer || 0;
                    const convCat = resolveConvCategory(conv);
                    const thumbSrc =
                      conv.listingImage ||
                      conv.listingPhoto ||
                      conv.listingCover ||
                      "/properties/residential-flat.jpg";
                    return (
                      <button
                        key={conv._id}
                        type="button"
                        onClick={() => {
                          setActiveConversation(conv);
                          setActiveConversationId(String(conv._id));
                        }}
                        className={`w-full text-left p-4 flex items-start gap-3 transition-all cursor-pointer ${
                          isSelected ? "bg-teal-50/80 border-l-4 border-[#0D9488]" : "hover:bg-slate-50"
                        }`}
                      >
                        <img
                          src={thumbSrc}
                          alt={conv.listingTitle}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-extrabold text-[#14263D] truncate">
                              {counterpartName}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0D9488] text-[9px] font-black">
                                {convCat}
                              </span>
                              {myUnread > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[#0D9488] text-white text-[10px] font-black">
                                  {myUnread}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] font-bold text-teal-700 truncate">
                            {conv.listingTitle}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {conv.lastMessageText || "Start chatting..."}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Active Conversation Window */}
            <div className="lg:col-span-8 flex flex-col justify-between bg-[#F8FAFC]">
              {!activeConversation ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                  <MessageSquare className="w-12 h-12 text-slate-300 mb-3" />
                  <p className="text-sm font-bold text-slate-700">
                    Select a rental category conversation to view messages
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Each category (Flats &amp; Houses, PG &amp; Rooms, Offices &amp; Shops) includes tailored quick questions &amp; rent offer tools.
                  </p>
                </div>
              ) : (
                <>
                  {/* Conversation Top Bar */}
                  <div className="p-3.5 sm:p-4 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveConversation(null);
                          setActiveConversationId(null);
                        }}
                        className="lg:hidden px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold shrink-0 cursor-pointer"
                      >
                        ← Chats
                      </button>
                      <img
                        src={
                          activeConversation.listingImage ||
                          activeConversation.listingPhoto ||
                          activeConversation.listingCover ||
                          "/properties/residential-flat.jpg"
                        }
                        alt={activeConversation.listingTitle}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0D9488] text-[10px] font-black">
                            {activeConvCategory}
                          </span>
                          <Link
                            to={`/marketplace/${activeConversation.listingId}`}
                            className="text-sm font-extrabold text-[#14263D] hover:text-[#0D9488]"
                          >
                            {activeConversation.listingTitle}
                          </Link>
                        </div>
                        <p className="text-xs text-slate-500">
                          {formatInrPrice(
                            activeConversation.listingPrice,
                            activeConversation.listingType === "Rent"
                          )}{" "}
                          • Chat with{" "}
                          <strong>
                            {String(activeConversation.ownerId) === currentUid &&
                            String(activeConversation.buyerId) !== currentUid
                              ? activeConversation.buyerName
                              : activeConversation.ownerName}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleBlock}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {activeConversation.isBlocked ? "Unblock" : "Block User"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReportModal({
                            open: true,
                            targetType: "user",
                            targetId: String(activeConversation._id),
                            reason: "Spam / Abusive Chat",
                            details: "",
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" /> Report
                      </button>
                    </div>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[400px]">
                    {messages.map((msg) => {
                      const isMine =
                        (String(msg.senderId) === currentUid &&
                          msg.senderName !== activeConversation.ownerName) ||
                        (mktUser?.name &&
                          msg.senderName === mktUser.name &&
                          msg.senderName !== activeConversation.ownerName);
                      return (
                        <div
                          key={msg._id}
                          className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-2xs ${
                              isMine
                                ? "bg-[#14263D] text-white rounded-br-xs"
                                : "bg-white text-slate-800 border border-slate-200 rounded-bl-xs"
                            }`}
                          >
                            {msg.offerAmount > 0 && (
                              <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 font-extrabold text-xs flex items-center gap-1">
                                <IndianRupee className="w-3.5 h-3.5" />
                                Rent Offer: {formatInrPrice(msg.offerAmount)}/mo
                              </div>
                            )}
                            <p className="leading-relaxed">{msg.text}</p>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            {isMine && (
                              <span className="inline-flex items-center gap-0.5 text-teal-600 font-semibold">
                                <CheckCheck className="w-3 h-3" /> {msg.status || "delivered"}
                              </span>
                            )}
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportModal({
                                    open: true,
                                    targetType: "message",
                                    targetId: String(msg._id),
                                    reason: "Spam / Abusive Chat",
                                    details: msg.text,
                                  })
                                }
                                className="text-slate-400 hover:text-rose-500 underline cursor-pointer"
                              >
                                Report
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Category-Specific Quick Offer + Message Composer */}
                  {activeConversation.isBlocked ? (
                    <div className="p-4 bg-rose-50 border-t border-rose-200 text-center text-xs font-bold text-rose-700">
                      This conversation is currently blocked.
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSendChat}
                      className="p-3.5 bg-white border-t border-slate-200 space-y-2"
                    >
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                        {activeCategoryPreset.quickQuestions.map((quick) => (
                          <button
                            key={quick}
                            type="button"
                            onClick={() => setChatText(quick)}
                            className="px-2.5 py-1 rounded-full bg-teal-50/70 hover:bg-teal-100 border border-teal-200 text-teal-900 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                          >
                            {quick}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="number"
                          value={offerAmount}
                          onChange={(e) => setOfferAmount(e.target.value)}
                          placeholder={activeCategoryPreset.offerLabel}
                          className="sm:w-52 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0D9488]"
                        />
                        <input
                          type="text"
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          placeholder={`Message about this ${activeConvCategory.toLowerCase()}...`}
                          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-[#0D9488]"
                        />
                        <button
                          type="submit"
                          disabled={sendingChat}
                          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-4 h-4" /> Send
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
          );
        })()}

        {/* TAB 3: TENANT HUB (APPLICATIONS, WISHLIST & ENQUIRIES) */}
        {activeTab === "buyer" && (
          <div className="space-y-8">
            {/* My Rental Applications (Top Priority for Tenants) */}
            <div className="bg-white rounded-3xl border border-teal-200/80 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1 flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#0D9488]" />
                <span>My Rental Applications ({buyerData.applications.length})</span>
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Track the status of your rental applications (`Submitted`, `Viewed`, `Shortlisted`, `Visit Scheduled`, `Accepted`, `Rejected`, `Withdrawn`).
              </p>
              {buyerData.applications.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  You haven&apos;t submitted any rental applications yet. Click <strong>Apply for Rent</strong> on any rental listing to apply.
                </p>
              ) : (
                <div className="space-y-3">
                  {buyerData.applications.map((app) => (
                    <div
                      key={app._id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/marketplace/${app.listingId}`}
                            className="text-sm font-extrabold text-[#14263D] hover:text-[#0D9488]"
                          >
                            {app.listingTitle}
                          </Link>
                          <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold">
                            {app.status}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            Move-In: {app.preferredMoveInDate} • {app.occupantsCount} Occupants
                          </span>
                        </div>
                        {app.message && (
                          <p className="text-xs text-slate-600 mt-1">&ldquo;{app.message}&rdquo;</p>
                        )}
                        {app.ownerNotes && (
                          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mt-2">
                            <strong>Landlord Note:</strong> {app.ownerNotes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {app.status !== "Withdrawn" && app.status !== "Accepted" && (
                          <button
                            type="button"
                            onClick={() => handleUpdateRentalApp(app._id, { status: "Withdrawn" })}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                          >
                            Withdraw
                          </button>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {new Date(app.createdAt).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Rental Properties Wishlist */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1">
                Saved Rental Properties Wishlist ({buyerData.savedProperties.length})
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Rental homes, PGs, and commercial spaces you have saved to compare or apply later.
              </p>
              {buyerData.savedProperties.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  No saved rental properties yet. Click the heart icon on any rental card to save it here.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {buyerData.savedProperties.map((item) => (
                    <MarketplaceCard
                      key={item._id}
                      property={item}
                      isSaved
                      onToggleSave={() => loadAllDashboardData()}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* My Sent Enquiries */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1">
                My Sent Enquiries ({buyerData.enquiries.length})
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Track owner responses and status updates on properties you enquired about.
              </p>
              {buyerData.enquiries.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  You haven&apos;t sent any enquiries yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {buyerData.enquiries.map((enq) => (
                    <div
                      key={enq._id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/marketplace/${enq.listingId}`}
                            className="text-sm font-extrabold text-[#14263D] hover:text-[#0D9488]"
                          >
                            {enq.listingTitle}
                          </Link>
                          <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold">
                            {enq.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">&ldquo;{enq.message}&rdquo;</p>
                        {enq.ownerReply && (
                          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mt-2">
                            <strong>Owner Reply:</strong> {enq.ownerReply}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-[11px] text-slate-400">
                        {new Date(enq.createdAt).toLocaleDateString("en-IN")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Viewed Properties */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1">
                Recently Viewed Properties ({buyerData.recentlyViewed.length})
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Quickly jump back to properties you inspected recently.
              </p>
              {buyerData.recentlyViewed.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  No recently viewed properties yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {buyerData.recentlyViewed.slice(0, 6).map((item) => (
                    <MarketplaceCard key={item._id} property={item} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SCHEDULED PROPERTY VISITS */}
        {activeTab === "visits" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1">
                Visitor Requests for My Properties ({ownerData.visits.length})
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Buyers and tenants who requested an in-person or video walkthrough of your listings.
              </p>
              {ownerData.visits.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  No visit requests for your listings yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {ownerData.visits.map((v) => (
                    <div key={v._id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
                      <p className="text-sm font-extrabold text-[#14263D]">{v.listingTitle}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Visitor: <strong>{v.name}</strong> ({v.phone})
                      </p>
                      <p className="text-xs text-teal-700 font-bold mt-1">
                        Requested Slot: {v.preferredVisitDate} at {v.preferredVisitTime || "Flexible"} • Status:{" "}
                        {v.visitStatus}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#14263D] mb-1">
                My Outgoing Property Visits ({buyerData.visits.length})
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Site visits you scheduled with property owners and agents.
              </p>
              {buyerData.visits.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center bg-slate-50 rounded-2xl">
                  No outgoing property visits scheduled yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {buyerData.visits.map((v) => (
                    <div key={v._id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
                      <Link
                        to={`/marketplace/${v.listingId}`}
                        className="text-sm font-extrabold text-[#14263D] hover:text-[#0D9488]"
                      >
                        {v.listingTitle}
                      </Link>
                      <p className="text-xs text-teal-700 font-bold mt-1">
                        Preferred Slot: {v.preferredVisitDate} ({v.preferredVisitTime || "11:00 AM"}) • Status:{" "}
                        {v.visitStatus}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: MONETIZATION & SUBSCRIPTION PLANS ARCHITECTURE */}
        {activeTab === "plans" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs">
            <div className="max-w-2xl mb-6">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold uppercase tracking-wider mb-2">
                <Sparkles className="w-3.5 h-3.5" /> Marketplace Monetization Tiers
              </span>
              <h2 className="text-2xl font-extrabold text-[#14263D]">
                Boost Your Property Visibility &amp; Agent Profile
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Ready-to-configure subscription architecture for Featured Property Spotlights, Priority Placement, and Verified Agent Plans.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {plans.map((plan) => (
                <div
                  key={plan._id || plan.code}
                  className={`rounded-3xl p-6 border flex flex-col justify-between ${
                    plan.badgeText
                      ? "border-[#0D9488] bg-teal-50/30 shadow-md"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
                        {plan.targetRole} Plan
                      </span>
                      {plan.badgeText && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F59E0B] text-slate-950 text-[10px] font-black uppercase">
                          {plan.badgeText}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-extrabold text-[#14263D]">{plan.name}</h3>
                    <div className="mt-3 mb-5">
                      <span className="text-3xl font-black text-[#14263D]">
                        {plan.priceINR === 0 ? "Free" : formatInrPrice(plan.priceINR)}
                      </span>
                      <span className="text-xs text-slate-500"> / {plan.durationDays} days</span>
                    </div>
                    <ul className="space-y-2.5 text-xs text-slate-700 mb-6">
                      {(plan.features || []).map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      showNotice(
                        plan.priceINR === 0
                          ? "Basic Owner Tier is active on your account!"
                          : "Payment gateway integration is configurable by Admin once pricing rules are finalized."
                      )
                    }
                    className={`w-full py-3 rounded-xl font-extrabold text-xs cursor-pointer transition-all ${
                      plan.priceINR === 0
                        ? "bg-slate-100 text-slate-700"
                        : "bg-[#14263D] hover:bg-slate-800 text-white"
                    }`}
                  >
                    {plan.priceINR === 0 ? "Current Active Tier" : "Request Upgrade"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: PROFILE, ROLE SWITCHER & OTP VERIFICATION */}
        {activeTab === "profile" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-5"
            >
              <div>
                <h2 className="text-lg font-extrabold text-[#14263D]">
                  Profile, Primary Role &amp; Notification Settings
                </h2>
                <p className="text-xs text-slate-500">
                  Switch seamlessly between Owner, Agent, Buyer, and Tenant activities using the same account.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Primary Marketplace Role
                  </label>
                  <select
                    value={profileForm.role}
                    onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                  >
                    <option value="Owner">Property Owner</option>
                    <option value="Agent">Certified Real Estate Agent</option>
                    <option value="Buyer">Property Buyer</option>
                    <option value="Tenant">Tenant / Renter</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Agency / Company Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={profileForm.agencyName}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, agencyName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    RERA Registration No. (For Agents)
                  </label>
                  <input
                    type="text"
                    value={profileForm.reraNumber}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, reraNumber: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Bio / About</label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="pt-3 border-t border-slate-200">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-teal-600" /> Notification Preferences
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                  {[
                    { key: "emailAlerts", label: "Email Alerts for New Enquiries" },
                    { key: "smsAlerts", label: "SMS / OTP Alerts on Mobile" },
                    { key: "chatAlerts", label: "Real-Time Instant Messenger Alerts" },
                    { key: "visitReminders", label: "Scheduled Property Visit Reminders" },
                  ].map((pref) => (
                    <label key={pref.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(profileForm[pref.key])}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, [pref.key]: e.target.checked })
                        }
                        className="rounded text-[#0D9488]"
                      />
                      <span>{pref.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-extrabold text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                Save Profile &amp; Preferences
              </button>
            </form>

            {/* Mobile OTP Verification Card */}
            <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4 self-start">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-[#14263D]">
                Mobile OTP Verification
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Verified owners and buyers receive a trusted badge on their listings and higher enquiry conversion rates.
              </p>

              {mktUser?.isPhoneVerified ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Your mobile number (+91 {mktUser.phone}) is verified.
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="w-full py-2.5 rounded-xl bg-[#14263D] hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                  >
                    Send 6-Digit OTP to +91 {profileForm.phone || mktUser?.phone}
                  </button>

                  {otpBannerCode && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                      Demo Sandbox OTP: <span className="underline">{otpBannerCode}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtpCode}
                      className="px-4 py-2 rounded-xl bg-[#0D9488] text-white font-bold text-xs cursor-pointer"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Abuse Report Modal */}
      {reportModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#14263D] capitalize">
                Report {reportModal.targetType}
              </h3>
              <button
                type="button"
                onClick={() => setReportModal({ ...reportModal, open: false })}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Reason</label>
              <select
                value={reportModal.reason}
                onChange={(e) => setReportModal({ ...reportModal, reason: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold"
              >
                <option value="Spam / Abusive Chat">Spam / Abusive Chat</option>
                <option value="Fake / Duplicate Listing">Fake / Duplicate Listing</option>
                <option value="Broker Posing as Owner">Broker Posing as Owner</option>
                <option value="Scam / Advance Fee Fraud">Scam / Advance Fee Fraud</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Additional Details
              </label>
              <textarea
                rows={3}
                value={reportModal.details}
                onChange={(e) => setReportModal({ ...reportModal, details: e.target.value })}
                placeholder="Provide context for the moderation team..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportModal({ ...reportModal, open: false })}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
