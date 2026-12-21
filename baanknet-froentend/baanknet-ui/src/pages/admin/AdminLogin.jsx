import React, { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
    Lock,
    Mail,
    Eye,
    EyeOff,
    ArrowRight,
    AlertCircle
} from "lucide-react";
import { useAdminAuth } from "../../context/AdminAuthContext";
import logoImg from "../../assets/logo.jpg";
import SeoHead from "../../components/SeoHead";

export default function AdminLogin() {
    const { login, isAuthenticated } = useAdminAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const from = location.state?.from?.pathname || "/admin";

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // If already logged in, redirect directly
    if (isAuthenticated) {
        navigate(from, { replace: true });
    }

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setError("");
        setLoading(true);

        try {
            await login(email, password);
            navigate(from, { replace: true });
        } catch (err) {
            setError(err.message || "Invalid administrator email or password.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F3F4F6] px-4 py-12 text-gray-800 font-sans">
            <SeoHead title="Admin Sign In" noindex nofollow canonicalPath="/admin/login" />
            <div className="w-full max-w-md space-y-6">
                {/* Brand Header */}
                <div className="text-center space-y-2">
                    <div className="inline-flex items-center justify-center p-2.5 rounded-xl bg-white border border-gray-200 shadow-xs mb-1">
                        <img src={logoImg} alt="Bidwallah Logo" className="h-8 w-auto object-contain" />
                    </div>

                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
                        Admin Sign In
                    </h1>
                    <p className="text-xs text-gray-500">
                        Bidwallah Property &amp; Auction Management Console
                    </p>
                </div>

                {/* Login Box */}
                <div className="rounded-2xl border border-gray-200/80 bg-white/60 backdrop-blur-xl p-6 sm:p-8 shadow-sm space-y-5">
                    {/* Error Banner */}
                    {error && (
                        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 font-medium">
                            <AlertCircle size={16} className="text-red-500 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Credentials Form */}
                    <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Email Address
                            </label>
                            <div className="flex items-center rounded-lg bg-gray-50 border border-gray-200 px-3.5 py-2.5 focus-within:border-red-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-red-500/10 transition">
                                <Mail size={15} className="text-gray-400 mr-2.5 shrink-0" />
                                <input
                                    type="email"
                                    name="bw_admin_user_input"
                                    autoComplete="off"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter administrator email"
                                    className="w-full bg-transparent text-xs font-medium text-gray-900 placeholder-gray-400 outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Password
                            </label>
                            <div className="flex items-center rounded-lg bg-gray-50 border border-gray-200 px-3.5 py-2.5 focus-within:border-red-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-red-500/10 transition">
                                <Lock size={15} className="text-gray-400 mr-2.5 shrink-0" />
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="bw_admin_secret_input"
                                    autoComplete="new-password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter password"
                                    className="w-full bg-transparent text-xs font-medium text-gray-900 placeholder-gray-400 outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="text-gray-400 hover:text-gray-600 cursor-pointer ml-2"
                                >
                                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white py-3 px-4 text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                        >
                            <span>{loading ? "Authenticating..." : "Sign In"}</span>
                            <ArrowRight size={14} />
                        </button>
                    </form>
                </div>

                {/* Back to Public Site */}
                <div className="text-center">
                    <Link
                        to="/"
                        className="text-xs text-slate-500 hover:text-blue-600 transition font-medium"
                    >
                        ← Back to Public Marketplace
                    </Link>
                </div>
            </div>
        </div>
    );
}
