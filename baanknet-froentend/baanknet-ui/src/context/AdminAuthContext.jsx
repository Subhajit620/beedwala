import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { loginAdmin as apiLoginAdmin, getAdminProfile } from "../services/adminService";

const AdminAuthContext = createContext();

export function AdminAuthProvider({ children }) {
    const [adminUser, setAdminUser] = useState(() => {
        try {
            const saved = localStorage.getItem("bw_admin_user");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });

    const [token, setToken] = useState(() => localStorage.getItem("bw_admin_token") || "");
    const [loading, setLoading] = useState(true);

    const checkSession = useCallback(async () => {
        const storedToken = localStorage.getItem("bw_admin_token");
        if (!storedToken) {
            setAdminUser(null);
            setLoading(false);
            return;
        }

        try {
            const res = await getAdminProfile();
            if (res?.success && res?.user) {
                setAdminUser(res.user);
                localStorage.setItem("bw_admin_user", JSON.stringify(res.user));
            }
        } catch (err) {
            if (err?.response?.status === 401) {
                setToken("");
                setAdminUser(null);
                localStorage.removeItem("bw_admin_token");
                localStorage.removeItem("bw_admin_user");
            } else {
                console.warn("Session check notice (keeping local session):", err.message);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- intentional: fetch data when the page opens
        checkSession();
    }, [checkSession]);

    const login = async (email, password) => {
        const cleanEmail = (email || "").trim().toLowerCase();
        const cleanPass = (password || "").trim();

        try {
            const res = await apiLoginAdmin(cleanEmail, cleanPass);
            if (res.success && res.token) {
                setToken(res.token);
                setAdminUser(res.user);
                localStorage.setItem("bw_admin_token", res.token);
                localStorage.setItem("bw_admin_user", JSON.stringify(res.user));
                return res;
            }
            throw new Error(res?.message || "Invalid administrator credentials");
        } catch (apiErr) {
            throw new Error(apiErr.response?.data?.message || apiErr.message || "Invalid administrator credentials");
        }
    };

    const logout = () => {
        setToken("");
        setAdminUser(null);
        localStorage.removeItem("bw_admin_token");
        localStorage.removeItem("bw_admin_user");
    };

    return (
        <AdminAuthContext.Provider
            value={{
                adminUser,
                token,
                isAuthenticated: Boolean(token && adminUser),
                loading,
                login,
                logout
            }}
        >
            {children}
        </AdminAuthContext.Provider>
    );
}

export function useAdminAuth() {
    const context = useContext(AdminAuthContext);
    if (!context) {
        throw new Error("useAdminAuth must be used within an AdminAuthProvider");
    }
    return context;
}
