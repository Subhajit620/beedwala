import { useEffect } from "react";
import { trackPageView } from "../utils/seoAnalytics";

const SITE_URL = (import.meta.env?.VITE_SITE_URL || "https://bidwallah.com").replace(/\/+$/, "");
const DEFAULT_IMAGE = `${SITE_URL}/logo.jpg`;

function upsertMeta(selector, attrName, attrValue, content) {
  if (typeof document === "undefined" || content === undefined || content === null) return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", String(content));
}

function upsertLink(rel, href, extraAttrs = {}) {
  if (typeof document === "undefined" || !href) return;
  const attrSelector = Object.entries(extraAttrs)
    .map(([k, v]) => `[${k}="${v}"]`)
    .join("");
  const selector = `link[rel="${rel}"]${attrSelector}`;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    Object.entries(extraAttrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

/**
 * Reusable Technical SEO head manager for React 19 + Vite SPA.
 * Updates document title, meta description, robots, canonical, hreflang,
 * Open Graph, Twitter Cards, and per-page JSON-LD structured data.
 */
export default function SeoHead({
  title,
  description,
  canonicalPath,
  image,
  type = "website",
  noindex = false,
  nofollow = false,
  jsonLd = null
}) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    const fullTitle = title
      ? title.includes("Bidwallah")
        ? title
        : `${title} | Bidwallah`
      : "Bidwallah — Verified Bank Auction & SARFAESI Properties in India";

    const cleanDescription =
      description ||
      "Discover verified bank auction properties, SARFAESI residential flats, commercial offices, plots & industrial assets across India on Bidwallah.";

    const path =
      canonicalPath !== undefined
        ? canonicalPath.startsWith("/")
          ? canonicalPath
          : `/${canonicalPath}`
        : typeof window !== "undefined"
          ? window.location.pathname
          : "/";

    const canonicalUrl = `${SITE_URL}${path === "/" ? "/" : path}`;
    const resolvedImage = image
      ? image.startsWith("http")
        ? image
        : `${SITE_URL}${image.startsWith("/") ? image : `/${image}`}`
      : DEFAULT_IMAGE;

    const robotsContent = noindex
      ? nofollow
        ? "noindex, nofollow"
        : "noindex, follow"
      : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

    document.title = fullTitle;

    // Standard meta
    upsertMeta('meta[name="description"]', "name", "description", cleanDescription);
    upsertMeta('meta[name="robots"]', "name", "robots", robotsContent);

    // Canonical & Hreflang
    upsertLink("canonical", canonicalUrl);
    upsertLink("alternate", canonicalUrl, { hreflang: "en-IN" });
    upsertLink("alternate", canonicalUrl, { hreflang: "x-default" });

    // Open Graph
    upsertMeta('meta[property="og:type"]', "property", "og:type", type);
    upsertMeta('meta[property="og:site_name"]', "property", "og:site_name", "Bidwallah");
    upsertMeta('meta[property="og:locale"]', "property", "og:locale", "en_IN");
    upsertMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
    upsertMeta('meta[property="og:title"]', "property", "og:title", fullTitle);
    upsertMeta('meta[property="og:description"]', "property", "og:description", cleanDescription);
    upsertMeta('meta[property="og:image"]', "property", "og:image", resolvedImage);

    // Twitter Cards
    upsertMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", fullTitle);
    upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", cleanDescription);
    upsertMeta('meta[name="twitter:image"]', "name", "twitter:image", resolvedImage);

    // Per-page JSON-LD structured data
    const existingScripts = document.head.querySelectorAll('script[data-seo-page-jsonld="true"]');
    existingScripts.forEach((s) => s.remove());

    if (jsonLdString) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-seo-page-jsonld", "true");
      script.textContent = jsonLdString;
      document.head.appendChild(script);
    }

    // Track SPA pageview in GA4 if configured
    trackPageView(path, fullTitle);

    return () => {
      const scripts = document.head.querySelectorAll('script[data-seo-page-jsonld="true"]');
      scripts.forEach((s) => s.remove());
    };
  }, [title, description, canonicalPath, image, type, noindex, nofollow, jsonLdString]);

  return null;
}

export { SITE_URL };
