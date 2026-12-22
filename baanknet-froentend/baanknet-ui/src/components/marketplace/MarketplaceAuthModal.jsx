import React, { useState } from "react";
import {
    X,
    User,
    Phone,
    Mail,
    Lock,
    MapPin,
    ShieldCheck,
    KeyRound,
    Building2,
    CheckCircle2
} from "lucide-react";
import {
    registerMarketplaceUser,
    loginMarketplaceUser,
    sendMarketplaceOtp,
    verifyMarketplaceOtp,
    resetMarketplacePassword
} from "../../services/marketplaceService";
import { useApp } from "../../context/AppContext";

const ROLES = [
    { id: "Buyer", label: "Buyer", desc: "Looking to buy properties" },
    { id: "Tenant", label: "Tenant", desc: "Looking to rent flats/PG/offices" },
    { id: "Owner", label: "Property Owner", desc: "List my property for Rent/Sale" },
    { id: "Agent", label: "Real Estate Agent", desc: "List multiple client properties" }
];

export default function MarketplaceAuthModal({ isOpen, onClose, initialMode = "login", onSuccess }) {
    const { addToast, loginVisitor } = useApp();
    const [mode, setMode] = useState(initialMode); // "login" | "register" | "otp" | "reset"
    const [loading, setLoading] = useState(false);
    const [demoOtpHint, setDemoOtpHint] = useState("");

    const [form, setForm] = useState({
        name: "",
        phone: "",
        email: "",
        password: "",
        city: "Kolkata",
        role: "Buyer",
        agencyName: "",
        reraNumber: "",
        identifier: "",
        otp: "",
        newPassword: ""
    });

    if (!isOpen) return null;

    const syncVisitor = (user) => {
        if (!user) return;
        loginVisitor({
            id: user._id || user.id,
            name: user.name,
            phone: user.phone,
            email: user.email,
            city: user.city || "Kolkata"
        });
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            const res = await registerMarketplaceUser({
                name: form.name,
                phone: form.phone,
                email: form.email,
                password: form.password,
                city: form.city,
                role: form.role,
                agencyName: form.agencyName,
                reraNumber: form.reraNumber
            });
            syncVisitor(res.user);
            if (res.otpPreview) {
                setDemoOtpHint(res.otpPreview);
                setForm((prev) => ({
                    ...prev,
                    identifier: form.phone || form.email,
                    otp: res.otpPreview
                }));
                setMode("otp");
                addToast(`Registered! Verify your mobile with OTP: ${res.otpPreview}`, "success");
            } else {
                addToast("Account created and signed in!", "success");
                onSuccess?.(res.user);
                onClose();
            }
        } catch (err) {
            addToast(err.response?.data?.message || "Registration failed.", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            const res = await loginMarketplaceUser({
                identifier: form.identifier || form.phone || form.email,
                password: form.password
            });
            syncVisitor(res.user);
            addToast(res.message || "Signed in!", "success");
            onSuccess?.(res.user);
            onClose();
        } catch (err) {
            addToast(err.response?.data?.message || "Invalid credentials.", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleSendOtp = async () => {
        const target = (form.identifier || form.phone || form.email).trim();
        if (!target) {
            addToast("Enter your mobile number or email first.", "warning");
            return;
        }
        try {
            setLoading(true);
            const res = await sendMarketplaceOtp(target);
            if (res.otpPreview) {
                setDemoOtpHint(res.otpPreview);
                setForm((prev) => ({ ...prev, otp: res.otpPreview }));
            }
            addToast(res.otpPreview ? `OTP Sent: ${res.otpPreview}` : "OTP sent to your mobile/email.", "info");
        } catch (err) {
            addToast(err.response?.data?.message || "Failed to send OTP.", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            const res = await verifyMarketplaceOtp(form.identifier || form.phone || form.email, form.otp);
            syncVisitor(res.user);
            addToast(res.message || "Mobile number verified!", "success");
            onSuccess?.(res.user);
            onClose();
        } catch (err) {
            addToast(err.response?.data?.message || "OTP verification failed.", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            const res = await resetMarketplacePassword(form.identifier, form.otp, form.newPassword);
            syncVisitor(res.user);
            addToast(res.message || "Password reset successfully!", "success");
            onSuccess?.(res.user);
            onClose();
        } catch (err) {
            addToast(err.response?.data?.message || "Password reset failed.", "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="relative w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-scale-up my-8">
                {/* Top Header */}
                <div className="bg-gradient-to-r from-[#14263D] via-[#1B3352] to-[#0D9488] px-6 py-5 text-white flex items-center justify-between">
                    <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                            <ShieldCheck size={12} />
                            <span>Bidwallah Rent &amp; Sell Marketplace</span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-black">
                            {mode === "login" && "Sign In to Marketplace"}
                            {mode === "register" && "Create Owner / Buyer Account"}
                            {mode === "otp" && "Verify Mobile Number (OTP)"}
                            {mode === "reset" && "Reset Account Password"}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full bg-white/10 hover:bg-white/20 p-2 text-white transition cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Mode Switch Tabs */}
                <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-bold">
                    <button
                        type="button"
                        onClick={() => setMode("login")}
                        className={`py-3 text-center transition cursor-pointer ${
                            mode === "login"
                                ? "bg-white text-[#14263D] border-b-2 border-[#0D9488] font-black"
                                : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                        Sign In
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode("register")}
                        className={`py-3 text-center transition cursor-pointer ${
                            mode === "register"
                                ? "bg-white text-[#14263D] border-b-2 border-[#0D9488] font-black"
                                : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                        Create Account
                    </button>
                </div>

                <div className="p-6 max-h-[78vh] overflow-y-auto">
                    {mode === "login" && (
                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Mobile Number or Email
                                </label>
                                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-[#0D9488] focus-within:bg-white">
                                    <Phone size={15} className="text-slate-400 mr-2.5 shrink-0" />
                                    <input
                                        type="text"
                                        required
                                        value={form.identifier}
                                        onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                                        placeholder="e.g. 9830112233 or email@domain.com"
                                        className="w-full bg-transparent text-xs font-semibold text-slate-900 outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-xs font-bold text-slate-700">Password</label>
                                    <button
                                        type="button"
                                        onClick={() => setMode("reset")}
                                        className="text-[11px] font-bold text-[#0D9488] hover:underline cursor-pointer"
                                    >
                                        Forgot Password?
                                    </button>
                                </div>
                                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-[#0D9488] focus-within:bg-white">
                                    <Lock size={15} className="text-slate-400 mr-2.5 shrink-0" />
                                    <input
                                        type="password"
                                        required
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        placeholder="Enter your password"
                                        className="w-full bg-transparent text-xs font-semibold text-slate-900 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Quick Demo Credentials Box */}
                            <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 p-3 text-[11px] text-slate-700 flex items-center justify-between gap-2">
                                <div>
                                    <strong className="text-[#14263D] block">Try Verified Owner Demo Account:</strong>
                                    <span>Phone: 9830112233 • Pass: Owner@123</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setForm((prev) => ({
                                            ...prev,
                                            identifier: "9830112233",
                                            password: "Owner@123"
                                        }))
                                    }
                                    className="rounded-lg bg-[#14263D] px-2.5 py-1.5 text-[10px] font-bold text-amber-400 hover:bg-slate-800 shrink-0 cursor-pointer"
                                >
                                    Autofill
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 py-3 text-xs font-black text-white shadow-md transition cursor-pointer disabled:opacity-50"
                            >
                                {loading ? "Signing In..." : "Sign In to Marketplace"}
                            </button>
                        </form>
                    )}

                    {mode === "register" && (
                        <form onSubmit={handleRegister} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Select Primary Role (You can switch anytime)
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {ROLES.map((r) => (
                                        <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => setForm({ ...form, role: r.id })}
                                            className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                                                form.role === r.id
                                                    ? "border-[#0D9488] bg-teal-50/70 text-[#14263D]"
                                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                            }`}
                                        >
                                            <div className="text-xs font-black flex items-center justify-between">
                                                <span>{r.label}</span>
                                                {form.role === r.id && (
                                                    <CheckCircle2 size={13} className="text-[#0D9488]" />
                                                )}
                                            </div>
                                            <div className="text-[10px] text-slate-500 mt-0.5">{r.desc}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                        <User size={14} className="text-slate-400 mr-2" />
                                        <input
                                            type="text"
                                            required
                                            value={form.name}
                                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                                            placeholder="Your full name"
                                            className="w-full bg-transparent text-xs font-semibold outline-none"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Mobile Number *
                                    </label>
                                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                        <Phone size={14} className="text-slate-400 mr-2" />
                                        <input
                                            type="tel"
                                            required
                                            value={form.phone}
                                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                            placeholder="10-digit mobile"
                                            className="w-full bg-transparent text-xs font-semibold outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                        <Mail size={14} className="text-slate-400 mr-2" />
                                        <input
                                            type="email"
                                            value={form.email}
                                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                                            placeholder="you@example.com"
                                            className="w-full bg-transparent text-xs font-semibold outline-none"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
                                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                        <MapPin size={14} className="text-slate-400 mr-2" />
                                        <input
                                            type="text"
                                            required
                                            value={form.city}
                                            onChange={(e) => setForm({ ...form, city: e.target.value })}
                                            placeholder="Kolkata"
                                            className="w-full bg-transparent text-xs font-semibold outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            {form.role === "Agent" && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Agency / Firm Name
                                        </label>
                                        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                            <Building2 size={14} className="text-slate-400 mr-2" />
                                            <input
                                                type="text"
                                                value={form.agencyName}
                                                onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                                                placeholder="Agency Name"
                                                className="w-full bg-transparent text-xs font-semibold outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            RERA Registration No.
                                        </label>
                                        <input
                                            type="text"
                                            value={form.reraNumber}
                                            onChange={(e) => setForm({ ...form, reraNumber: e.target.value })}
                                            placeholder="Optional RERA ID"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none"
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Password (min 6 chars) *
                                </label>
                                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                    <Lock size={14} className="text-slate-400 mr-2" />
                                    <input
                                        type="password"
                                        required
                                        minLength={6}
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        placeholder="Create a strong password"
                                        className="w-full bg-transparent text-xs font-semibold outline-none"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-xl bg-[#14263D] hover:bg-slate-800 py-3 text-xs font-black text-amber-400 shadow-md transition cursor-pointer disabled:opacity-50"
                            >
                                {loading ? "Creating Account..." : "Register & Send OTP"}
                            </button>
                        </form>
                    )}

                    {mode === "otp" && (
                        <form onSubmit={handleVerifyOtp} className="space-y-4">
                            {demoOtpHint && (
                                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950 font-semibold">
                                     Verification OTP Code: <strong className="font-mono text-sm">{demoOtpHint}</strong>
                                </div>
                            )}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Mobile Number or Email
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        required
                                        value={form.identifier}
                                        onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                                        placeholder="Enter mobile or email"
                                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleSendOtp}
                                        className="rounded-xl border border-[#0D9488] px-3 py-2 text-xs font-bold text-[#0D9488] hover:bg-teal-50 cursor-pointer"
                                    >
                                        Send OTP
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">6-Digit OTP</label>
                                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                                    <KeyRound size={15} className="text-slate-400 mr-2" />
                                    <input
                                        type="text"
                                        required
                                        maxLength={6}
                                        value={form.otp}
                                        onChange={(e) => setForm({ ...form, otp: e.target.value })}
                                        placeholder="Enter 6-digit OTP"
                                        className="w-full bg-transparent text-sm font-mono font-bold tracking-widest outline-none"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 py-3 text-xs font-black text-white shadow-md transition cursor-pointer"
                            >
                                {loading ? "Verifying..." : "Verify Mobile & Activate Badge"}
                            </button>
                        </form>
                    )}

                    {mode === "reset" && (
                        <form onSubmit={handleResetPassword} className="space-y-4">
                            {demoOtpHint && (
                                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950 font-semibold">
                                    Password Reset OTP: <strong className="font-mono text-sm">{demoOtpHint}</strong>
                                </div>
                            )}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Mobile Number or Email
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        required
                                        value={form.identifier}
                                        onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                                        placeholder="Registered mobile or email"
                                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleSendOtp}
                                        className="rounded-xl bg-[#14263D] px-3 py-2 text-xs font-bold text-amber-400 cursor-pointer"
                                    >
                                        Get OTP
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">6-Digit OTP</label>
                                <input
                                    type="text"
                                    required
                                    value={form.otp}
                                    onChange={(e) => setForm({ ...form, otp: e.target.value })}
                                    placeholder="Enter OTP"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">New Password</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={form.newPassword}
                                    onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                                    placeholder="Minimum 6 characters"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold outline-none"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 py-3 text-xs font-black text-white shadow-md transition cursor-pointer"
                            >
                                {loading ? "Resetting..." : "Reset Password & Sign In"}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
