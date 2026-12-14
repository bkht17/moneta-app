/**
 * Google Analytics 4, switched on by building with VITE_GA_MEASUREMENT_ID=G-XXXXXXX.
 * GA4's enhanced measurement sends a page view on every route change of this
 * single-page app by itself. Only page addresses and browser data go to Google: no
 * user id, email or statement data is sent.
 */
export const gaMeasurementId = (import.meta.env.VITE_GA_MEASUREMENT_ID ?? "").trim();

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

export function initGoogleAnalytics(id: string = gaMeasurementId) {
  if (!/^G-[A-Z0-9]+$/.test(id) || window.gtag) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer ?? [];
  // gtag.js reads the `arguments` object, so this must stay a plain function.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", id, { allow_google_signals: false, allow_ad_personalization_signals: false });
}
