import type { SiteConfig } from "@/lib/types";

type AnalyticsIds = SiteConfig["analytics"];
type TrackingWindow = Window &
  typeof globalThis & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; _paq?: unknown[][] };

// The scripts belong to the document, not to a page component: a page change without a reload keeps them.
let loaded = false;
let shownPage = "";

const matomoActive = (analytics: AnalyticsIds) => Boolean(analytics.matomoUrl) && /^\d+$/.test(analytics.matomoSiteId);

/** Withdraws the consent and removes the scripts of Google Analytics and Matomo. */
export function stopExternalTrackers({ googleId }: AnalyticsIds) {
  const win = window as TrackingWindow;
  if (googleId) (win as unknown as Record<string, unknown>)[`ga-disable-${googleId}`] = true;
  win.gtag?.("consent", "update", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  win._paq?.push(["forgetConsentGiven"]);
  document.querySelectorAll("script[data-hp-analytics]").forEach(script => script.remove());
  loaded = false;
}

/** Loads the configured services once per document; the caller has checked the visitor's consent. */
export function startExternalTrackers(analytics: AnalyticsIds) {
  const win = window as TrackingWindow;
  const { googleId } = analytics;
  if (googleId) (win as unknown as Record<string, unknown>)[`ga-disable-${googleId}`] = false;
  if (loaded) {
    win.gtag?.("consent", "update", { analytics_storage: "granted" });
    win._paq?.push(["setConsentGiven"]);
    return;
  }
  loaded = true;
  shownPage = win.location.href.split("#")[0];
  if (/^G-[A-Z0-9]+$/.test(googleId)) {
    win.dataLayer = win.dataLayer ?? [];
    // gtag.js reads commands only from `arguments` objects; it ignores plain arrays.
    win.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer!.push(arguments);
    };
    win.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    win.gtag("js", new Date());
    win.gtag("config", googleId, { anonymize_ip: true });
    const script = document.createElement("script");
    script.async = true;
    script.dataset.hpAnalytics = "google";
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(googleId)}`;
    document.head.appendChild(script);
  }
  if (matomoActive(analytics)) {
    try {
      const url = new URL(analytics.matomoUrl);
      if (url.protocol !== "https:") return;
      const base = url.href.replace(/\/$/, "");
      win._paq = win._paq ?? [];
      win._paq.push(
        ["requireConsent"],
        ["setConsentGiven"],
        ["setTrackerUrl", `${base}/matomo.php`],
        ["setSiteId", analytics.matomoSiteId],
        ["trackPageView"],
        ["enableLinkTracking"],
      );
      const script = document.createElement("script");
      script.async = true;
      script.dataset.hpAnalytics = "matomo";
      script.src = `${base}/matomo.js`;
      document.head.appendChild(script);
    } catch {
      /* Invalid settings never load a remote script. */
    }
  }
}

/**
 * Reports a page change without a reload to Matomo, once per address. Google Analytics notices these itself
 * (enhanced measurement: browser history events), so a second page_view would count twice.
 */
export function trackExternalPageView(analytics: AnalyticsIds) {
  const win = window as TrackingWindow;
  const page = win.location.href.split("#")[0];
  if (!loaded || page === shownPage) return;
  const previous = shownPage;
  shownPage = page;
  if (!matomoActive(analytics)) return;
  win._paq?.push(
    ["setReferrerUrl", previous],
    ["setCustomUrl", page],
    ["setDocumentTitle", document.title],
    ["trackPageView"],
  );
}
