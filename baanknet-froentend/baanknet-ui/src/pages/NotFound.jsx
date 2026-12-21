import React from "react";
import { Link } from "react-router-dom";
import { Home, Search, Building2, ArrowLeft } from "lucide-react";
import SeoHead from "../components/SeoHead";

export default function NotFound() {
    return (
        <main className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-16">
            <SeoHead
                title="Page Not Found (404)"
                description="The page you are looking for could not be found on Bidwallah. Browse verified bank auction properties and direct properties instead."
                canonicalPath="/404"
                noindex
            />
            <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 text-center shadow-xs">
                <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 font-black text-xl">
                    404
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    Page Not Found
                </h1>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                    The link may have expired, moved, or the auction notice may have been archived. Explore live verified properties below.
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 transition"
                    >
                        <Home size={15} />
                        <span>Go to Homepage</span>
                    </Link>
                    <Link
                        to="/properties"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition"
                    >
                        <Building2 size={15} />
                        <span>Bank Auctions</span>
                    </Link>
                    <Link
                        to="/search"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition"
                    >
                        <Search size={15} />
                        <span>Search Properties</span>
                    </Link>
                </div>

                <div className="mt-6">
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-amber-600 transition cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        <span>Go back to previous page</span>
                    </button>
                </div>
            </div>
        </main>
    );
}
