/**
 * Lightweight optional GA4, GTM & Google Search Console initializer.
 * Activates automatically when env vars are provided in .env:
 *   VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
 *   VITE_GTM_ID=GTM-XXXXXXX
 *   VITE_GSC_VERIFICATION=<token>
 */
let initialized = false;

export function initSeoAnalytics() {
  if (initialized || typeof document === "undefined") return;
  initialized = true;

  const gscToken = import.meta.env?.VITE_GSC_VERIFICATION;
  if (gscToken && !document.querySelector('meta[name="google-site-verification"]')) {
    const meta = document.createElement("meta");
    meta.name = "google-site-verification";
    meta.content = gscToken;
    document.head.appendChild(meta);
  }

  const gaId = import.meta.env?.VITE_GA_MEASUREMENT_ID;
  if (gaId && !document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${gaId}"]`)) {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", gaId, { send_page_view: true });
  }

  const gtmId = import.meta.env?.VITE_GTM_ID;
  if (gtmId && !document.querySelector(`script[src*="googletagmanager.com/gtm.js?id=${gtmId}"]`)) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const gtmScript = document.createElement("script");
    gtmScript.async = true;
    gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
    document.head.appendChild(gtmScript);
  }
}

export function trackPageView(path, title) {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    const gaId = import.meta.env?.VITE_GA_MEASUREMENT_ID;
    if (gaId) {
      window.gtag("config", gaId, {
        page_path: path,
        page_title: title || document.title
      });
    }
  }
}
