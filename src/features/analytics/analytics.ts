import { publicPagePaths, siteOrigin } from "@/lib/siteMetadata";

const setting = "klydie.analytics.v1";
const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
const cf = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim() ?? "";
const google = /^G-[A-Z0-9]{6,20}$/.test(ga) ? ga : "";
const cloudflare = /^[a-f0-9]{32}$/i.test(cf) ? cf : "";
const pages = new Set<string>(publicPagePaths);

// A browser can start rejecting writes after a visitor has already opted in.
let declinedInMemory = false;
export type Choice = "allow" | "decline";
type Milestone = "demo_play" | "login" | "onboarding_complete" | "upload_accepted" |
  "following_started" | "begin_checkout" | "subscription_confirmed";

export function configured() {
  return Boolean(google || cloudflare) && typeof window !== "undefined" &&
    window.location?.origin === siteOrigin && window.top === window;
}

export function publicPage(path: string) {
  return pages.has(path);
}

export function choice(): Choice | null {
  if (!configured()) return null;
  if (declinedInMemory || (window.location.pathname === "/privacy" &&
    new URLSearchParams(window.location.search).get("analytics") === "off")) return "decline";
  try {
    const value = window.localStorage.getItem(setting);
    return value === "allow" || value === "decline" ? value : null;
  } catch {
    return "decline";
  }
}

export function saveChoice(value: Choice) {
  if (!configured()) return false;
  try {
    window.localStorage.setItem(setting, value);
    if (window.localStorage.getItem(setting) === value) {
      if (window.location.pathname === "/privacy" &&
          new URLSearchParams(window.location.search).get("analytics") === "off") {
        window.history.replaceState(null, "", "/privacy#cookies");
      }
      declinedInMemory = false;
      return true;
    }
  } catch { /* Withdraw even if the browser blocks new storage writes. */ }
  if (value === "decline") {
    declinedInMemory = true;
    try { window.localStorage.removeItem(setting); } catch { /* Storage unavailable. */ }
  }
  return false;
}

// Use a separate, fixed document for the Google tag. It has no forms, customer
// content, query string or navigation history for automatic measurement to read.
type SendTag = (...args: unknown[]) => void;
type TagWindow = Window & { queueKlydieTag?: SendTag };
let frame: HTMLIFrameElement | undefined;
let send: SendTag | undefined;
let lastPage = "";
let beacon: HTMLScriptElement | undefined;

function tag(...args: unknown[]) {
  send?.(...args);
}

function startGoogle() {
  if (!google || frame) return;
  const child = document.createElement("iframe");
  child.hidden = true;
  child.title = "Klydie analytics";
  child.referrerPolicy = "no-referrer";
  child.src = "/analytics.html";
  const queue: unknown[][] = [];
  child.onload = () => {
    if (child !== frame || choice() !== "allow") return;
    const target = child.contentWindow as TagWindow | null;
    if (!target || target.location.pathname !== "/analytics.html" ||
        !target.document.querySelector("meta[name=klydie-analytics]")) return;
    // Construct the commands and options in the tag's own window. Install
    // the manual page-view settings before the loader can observe this URL.
    const enqueue = target.queueKlydieTag;
    if (typeof enqueue !== "function") return;
    child.onload = null;
    send = enqueue;
    for (const args of queue) enqueue(...args);
    queue.length = 0;
    const script = target.document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + google;
    target.document.head.appendChild(script);
  };
  frame = child;
  send = (...args) => { queue.push(args); };
  tag("consent", "default", {
    analytics_storage: "granted", ad_storage: "denied",
    ad_user_data: "denied", ad_personalization: "denied",
  });
  tag("set", "send_page_view", false);
  tag("js", new Date());
  tag("config", google, {
    send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
    page_location: siteOrigin + "/", page_referrer: "", page_title: "Klydie",
    cookie_domain: "none", cookie_prefix: "klydie",
  });
  document.body.appendChild(child);
}

function referrer() {
  try {
    const source = new URL(document.referrer);
    if (source.protocol === "https:" || source.protocol === "http:") {
      return source.origin === siteOrigin && publicPage(source.pathname)
        ? source.origin + source.pathname : source.origin + "/";
    }
  } catch { /* Direct visit. */ }
  return "";
}

// Social apps often omit the referrer. Only accept known labels from tagged
// links. Other query values and campaign names can contain private information.
function trafficSource() {
  const params = new URLSearchParams(window.location.search);
  const source = params.get("utm_source")?.toLowerCase();
  const medium = params.get("utm_medium")?.toLowerCase();
  if (!source || !medium ||
      !["google", "x", "twitter", "instagram", "facebook", "tiktok", "linkedin", "whatsapp", "producthunt"].includes(source) ||
      !["social", "organic", "paid_social", "referral", "cpc"].includes(medium)) return {};
  return { campaign_source: source, campaign_medium: medium };
}

function startCloudflare() {
  if (!cloudflare || beacon || document.querySelector("script[data-cf-beacon]")) return;
  // The beacon reads the document's own landing URL and referrer. Skip unsafe
  // entries, including transitions into the website from a private app route.
  const entry = window.performance.getEntriesByType("navigation")[0]?.name;
  if (entry && !publicPage(new URL(entry).pathname)) return;
  if (document.referrer && referrer() !== document.referrer) return;
  if (window.location.search || window.location.hash || (entry && new URL(entry).search)) return;
  const script = document.createElement("script");
  script.src = "https://static.cloudflareinsights.com/beacon.min.js";
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
  document.head.appendChild(script);
  beacon = script;
}

export function visit(path: string) {
  if (choice() !== "allow" || path !== window.location.pathname) return;
  if (!publicPage(path)) {
    lastPage = "";
    // Prepare the tag before a same-tab payment redirect. Never count a billing page view.
    if (path === "/billing") {
      try { startGoogle(); } catch { /* Blocked by the browser. */ }
    }
    return;
  }
  if (path === lastPage) return;
  const source = lastPage ? siteOrigin + lastPage : referrer();
  const campaign = lastPage ? {} : trafficSource();
  lastPage = path;
  try {
    startGoogle();
    tag("event", "page_view", {
      ...campaign,
      send_to: google,
      page_location: siteOrigin + path, page_referrer: source,
      page_title: path === "/" ? "Klydie" : "Klydie " + path.slice(1).replace(/[-/]/g, " "),
    });
  } catch { /* Loading one provider must not depend on the other. */ }
  try { startCloudflare(); } catch { /* Blocked by the browser. */ }
}

// This boundary accepts only fixed event names, never app objects or user data.
export function milestone(name: Milestone) {
  if (!google || choice() !== "allow") return;
  try {
    startGoogle();
    tag("event", name);
  } catch { /* Blocked analytics must never interrupt a presentation or checkout. */ }
}

export function stopAnalytics() {
  const reload = Boolean(beacon);
  try { window.sessionStorage.removeItem(checkoutKey); } catch { /* Storage unavailable. */ }
  frame?.remove();
  frame = undefined;
  send = undefined;
  lastPage = "";
  // Only clear our own host-only Google cookies.
  let cookies = "";
  try { cookies = document.cookie; } catch { /* Storage unavailable. */ }
  for (const cookie of cookies.split(";")) {
    const key = cookie.trim().split("=")[0];
    if (/^klydie_ga(?:_[A-Z0-9]+)?$/.test(key)) {
      document.cookie = key + "=; Max-Age=0; Path=/; Secure; SameSite=Lax";
    }
  }
  // Removing the script alone would leave the beacon's history listeners running.
  if (reload) {
    // A new document drops third-party observers. If the browser kept an old
    // opt-in despite the attempted withdrawal, do not restore it on reload.
    let stale = false;
    try { stale = window.localStorage.getItem(setting) === "allow"; } catch { /* No access. */ }
    if (stale) window.location.replace("/privacy?analytics=off#cookies");
    else window.location.reload();
  }
}

// Match a same-tab subscription return without saving or sending the payment
// reference. This is a conversion count only. Billing remains authoritative.
const checkoutKey = "klydie.analytics.checkout";
async function checkoutDigest(reference: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(reference));
  return Array.from(new Uint8Array(digest)).join(".");
}

export async function subscriptionCheckout(reference: string) {
  if (!google || choice() !== "allow") return;
  try {
    const marker = await checkoutDigest(reference);
    if (choice() !== "allow") return;
    window.sessionStorage.setItem(checkoutKey, JSON.stringify({ marker, until: Date.now() + 3_600_000 }));
    milestone("begin_checkout");
  } catch { /* Checkout works without browser storage. */ }
}

export async function paidSubscription(reference: string) {
  if (!google || choice() !== "allow") return;
  try {
    const marker = await checkoutDigest(reference);
    const saved = JSON.parse(window.sessionStorage.getItem(checkoutKey) ?? "null");
    if (!saved || saved.marker !== marker) return;
    window.sessionStorage.removeItem(checkoutKey);
    if (saved.until > Date.now()) milestone("subscription_confirmed");
  } catch { /* An old or unrecognized return is not a conversion. */ }
}
