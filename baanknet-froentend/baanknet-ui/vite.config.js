import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function marketplaceBackendBridgePlugin() {
    return {
        name: "bidwallah-marketplace-backend-bridge",
        configureServer(server) {
            try {
                const serverDir = path.resolve(__dirname, "../baanknet-server");
                const serverRequire = createRequire(path.join(serverDir, "package.json"));
                const dotenv = serverRequire("dotenv");
                dotenv.config({ path: path.join(serverDir, ".env") });

                const express = serverRequire("express");
                const mongoose = serverRequire("mongoose");
                const registerMarketplace = serverRequire("./marketplace.js");

                const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
                const isValidAdminToken = (token) => {
                    if (!token) return false;
                    if (token.startsWith("bw_adm_")) {
                        const rest = token.slice(7);
                        const dot = rest.indexOf(".");
                        if (dot > 0) {
                            const payload = rest.slice(0, dot);
                            const sig = rest.slice(dot + 1);
                            const expected = crypto
                                .createHmac("sha256", adminPassword)
                                .update(payload)
                                .digest("base64url");
                            try {
                                const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
                                if (sig === expected && parsed.exp > Date.now()) return true;
                            } catch {}
                        }
                        try {
                            const decoded = Buffer.from(rest, "base64").toString("utf8");
                            if (/^(admin@bidwallah\.com|admin@baanknet\.com|admin):\d+$/.test(decoded)) return true;
                        } catch {}
                    }
                    return false;
                };

                const requireAdmin = (req, res, next) => {
                    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
                    if (!isValidAdminToken(token)) {
                        return res.status(401).json({
                            success: false,
                            message: "Please sign in as Admin to moderate marketplace listings."
                        });
                    }
                    next();
                };

                const subApp = express();
                subApp.use(express.json({ limit: "25mb" }));
                subApp.use(express.urlencoded({ extended: true, limit: "25mb" }));

                registerMarketplace(subApp, mongoose, requireAdmin, async () => {});

                server.middlewares.use((req, res, next) => {
                    const url = req.url || "";
                    if (
                        url.startsWith("/api/marketplace") ||
                        url.startsWith("/api/rentals") ||
                        url.startsWith("/api/admin/marketplace")
                    ) {
                        return subApp(req, res, next);
                    }
                    return next();
                });
            } catch (err) {
                console.warn("[Vite Marketplace Bridge] Fallback to proxy:", err?.message);
            }
        }
    };
}

export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        marketplaceBackendBridgePlugin()
    ],
    server: {
        proxy: {
            "/api": {
                target: "http://localhost:5000",
                changeOrigin: true
            }
        }
    }
});
