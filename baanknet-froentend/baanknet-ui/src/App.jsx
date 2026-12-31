import React, { useEffect, lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Outlet, useLocation, Navigate } from "react-router-dom";

import { AppProvider, useApp } from "./context/AppContext";
import { AdminAuthProvider } from "./context/AdminAuthContext";
import { isSearchEngineBot } from "./utils/seoBot";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Toast from "./components/Toast";
import WatchlistDrawer from "./components/WatchlistDrawer";
import CompareModal from "./components/CompareModal";
import FlashLoader from "./components/FlashLoader";
import ChatAssistant from "./components/ChatAssistant";
import VisitorLoginModal, { PropertyLockWall } from "./components/VisitorLoginModal";
import LeadMagnetWidget from "./components/LeadMagnetWidget";
import { LoadingSpinner } from "./components/Loading";

// Public Marketplace Pages
import Home from "./pages/Home";
import Properties from "./pages/Properties";
import FreshProperties from "./pages/FreshProperties";
import PropertyDetails from "./pages/PropertyDetails";
import Search from "./pages/Search";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

const BangaloreAuctionGuide = lazy(() => import("./pages/BangaloreAuctionGuide"));

// Lazy-loaded Admin Portal Components & Pages (reduces public initial JS bundle for Core Web Vitals)
const AdminProtectedRoute = lazy(() => import("./components/admin/AdminProtectedRoute"));
const AdminLayout = lazy(() => import("./components/admin/AdminLayout"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminProperties = lazy(() => import("./pages/admin/AdminProperties"));
const AdminFreshProperties = lazy(() => import("./pages/admin/AdminFreshProperties"));
const AdminMarketplace = lazy(() => import("./pages/admin/AdminMarketplace"));
const AdminPropertyForm = lazy(() => import("./pages/admin/AdminPropertyForm"));
const AdminBanks = lazy(() => import("./pages/admin/AdminBanks"));
const AdminDuplicates = lazy(() => import("./pages/admin/AdminDuplicates"));
const AdminAuditLogs = lazy(() => import("./pages/admin/AdminAuditLogs"));
const AdminInquiries = lazy(() => import("./pages/admin/AdminInquiries"));
const AdminCrawlerSync = lazy(() => import("./pages/admin/AdminCrawlerSync"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));

const RouteFallback = (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center py-20">
        <LoadingSpinner text="Loading..." />
    </div>
);

// Public Marketplace Layout Wrapper with 60s Login Popup & Strict Property Gate (Bot-Indexable)
function PublicLayout() {
    const location = useLocation();
    const { visitorUser, openVisitorLogin } = useApp();
    const isBot = isSearchEngineBot();

    const isPropertyRoute =
        location.pathname.startsWith("/properties") ||
        location.pathname.startsWith("/fresh-properties") ||
        location.pathname.startsWith("/search");

    const shouldGateProperties = !isBot && !visitorUser && isPropertyRoute;

    useEffect(() => {
        if (shouldGateProperties) {
            openVisitorLogin(true);
        }
    }, [shouldGateProperties, openVisitorLogin]);

    return (
        <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 selection:bg-amber-500 selection:text-slate-950">
            <Navbar />
            <div className="flex-1">
                {shouldGateProperties ? (
                    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
                        <PropertyLockWall
                            title="Sign In Required to View Properties"
                            subtitle="To protect verified seller & bank notices, property listings are only visible to signed-in buyers. Enter your Name & Mobile Number to unlock all properties immediately."
                        />
                    </div>
                ) : (
                    <Outlet />
                )}
            </div>
            <Footer />

            {/* Global Interactive Components */}
            {!isBot && <VisitorLoginModal />}
            {!isBot && <LeadMagnetWidget />}
            <Toast />
            <WatchlistDrawer />
            <CompareModal />
            {!isBot && <ChatAssistant />}
        </div>
    );
}

export default function App() {
    return (
        <AppProvider>
            <AdminAuthProvider>
                <FlashLoader />
                <Router>
                    <Suspense fallback={RouteFallback}>
                        <Routes>
                            {/* 1. Public Marketplace Routes */}
                            <Route element={<PublicLayout />}>
                                <Route path="/" element={<Home />} />
                                <Route path="/properties" element={<Properties />} />
                                <Route path="/fresh-properties" element={<FreshProperties />} />
                                <Route path="/properties/:id" element={<PropertyDetails />} />
                                <Route path="/marketplace" element={<Navigate to="/" replace />} />
                                <Route path="/rent-property" element={<Navigate to="/" replace />} />
                                <Route path="/buy-property" element={<Navigate to="/fresh-properties" replace />} />
                                <Route path="/marketplace/post" element={<Navigate to="/" replace />} />
                                <Route path="/marketplace/edit/:id" element={<Navigate to="/" replace />} />
                                <Route path="/marketplace/dashboard" element={<Navigate to="/" replace />} />
                                <Route path="/marketplace/:id" element={<Navigate to="/" replace />} />
                                <Route path="/search" element={<Search />} />
                                <Route path="/about" element={<About />} />
                                <Route path="/contact" element={<Contact />} />
                                <Route path="/bank-auction-properties-bangalore" element={<BangaloreAuctionGuide />} />
                                <Route path="*" element={<NotFound />} />
                            </Route>

                            {/* 2. Admin Authentication Route */}
                            <Route
                                path="/admin/login"
                                element={
                                    <>
                                        <AdminLogin />
                                        <Toast />
                                    </>
                                }
                            />

                            {/* 3. Protected Enterprise Admin Console Routes */}
                            <Route
                                path="/admin"
                                element={
                                    <AdminProtectedRoute>
                                        <AdminLayout />
                                        <Toast />
                                    </AdminProtectedRoute>
                                }
                            >
                                <Route index element={<AdminDashboard />} />
                                <Route path="marketplace" element={<AdminMarketplace />} />
                                <Route path="properties" element={<AdminProperties />} />
                                <Route path="fresh-properties" element={<AdminFreshProperties />} />
                                <Route path="properties/new" element={<AdminPropertyForm />} />
                                <Route path="properties/edit/:id" element={<AdminPropertyForm />} />
                                <Route path="banks" element={<AdminBanks />} />
                                <Route path="duplicates" element={<AdminDuplicates />} />
                                <Route path="audit-logs" element={<AdminAuditLogs />} />
                                <Route path="inquiries" element={<AdminInquiries />} />
                                <Route path="sync" element={<AdminCrawlerSync />} />
                                <Route path="analytics" element={<AdminAnalytics />} />
                                <Route path="settings" element={<AdminSettings />} />
                            </Route>
                        </Routes>
                    </Suspense>
                </Router>
            </AdminAuthProvider>
        </AppProvider>
    );
}
