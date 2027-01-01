import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";

const load = createRequire(import.meta.url);
const modulePath = load.resolve("../src/features/analytics/analytics.ts");
const frame = readFileSync(new URL("../public/analytics.html", import.meta.url), "utf8");
const bootstrap = frame.match(/<script>([\s\S]+?)<\/script>/)[1];

function makeFrame() {
  const context = { structuredClone };
  context.window = context;
  runInNewContext(bootstrap, context);
  return context;
}

const origin = "https://klydie.com";
const ga = "G-ABCDE12345";
const cf = "a".repeat(32);

function browser(t, { host = origin, google = ga, beacon = cf, landing = "/", referrer = "" } = {}) {
  const storage = () => {
    const items = new Map();
    return {
      getItem: key => items.get(key) ?? null,
      setItem: (key, value) => items.set(key, value),
      removeItem: key => items.delete(key),
    };
  };
  const mock = {
    localStorage: storage(), sessionStorage: storage(),
    location: Object.assign(new URL(landing, host), { reload: t.mock.fn() }),
    performance: { getEntriesByType: () => [{ name: host + landing }] },
  };
  mock.top = mock;
  const children = [];
  const scripts = [];
  const frameScripts = [];
  const doc = {
    title: "secret deck title", cookie: "", referrer,
    head: { appendChild: item => scripts.push(item) },
    body: { appendChild: item => children.push(item) },
    querySelector: () => null,
    createElement(type) {
      if (type === "iframe") return {
        remove: t.mock.fn(),
        contentWindow: {
          ...makeFrame(),
          location: new URL("/analytics.html", origin),
          document: { head: { appendChild: item => frameScripts.push(item) },
            createElement: () => ({}), querySelector: () => ({}) },
        },
      };
      return { setAttribute(name, value) { this[name] = value; } };
    },
  };
  globalThis.document = doc;
  globalThis.window = mock;
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = google;
  process.env.NEXT_PUBLIC_CF_BEACON_TOKEN = beacon;
  delete load.cache[modulePath];
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
    delete process.env.NEXT_PUBLIC_CF_BEACON_TOKEN;
    delete load.cache[modulePath];
  });
  const api = load(modulePath);
  const records = () => Array.from(children[0]?.contentWindow.dataLayer ?? [], entry => [...entry]);
  const events = () => records().filter(([kind]) => kind === "event");
  return { ...api, children, mock, doc, scripts, frameScripts, records, events };
}

test("both providers stay off until consent, and decline persists", t => {
  const x = browser(t);
  x.visit("/");
  x.milestone("login");
  assert.equal(x.choice(), null);
  assert.ok(x.saveChoice("decline"));
  x.visit("/");
  assert.equal(x.choice(), "decline");
  assert.equal(x.children.length + x.scripts.length, 0);
});

for (const host of ["http://localhost:3000", "https://klydie.workers.dev", "https://klydie.com.other.test"]) {
  test("analytics are disabled on " + host, t => {
    const x = browser(t, { host });
    x.saveChoice("allow");
    x.visit("/");
    x.milestone("upload_accepted");
    assert.equal(x.configured(), false);
    assert.equal(x.children.length + x.scripts.length, 0);
  });
}

test("consented public page views are deduplicated, with one script per service", t => {
  const x = browser(t, { referrer: "https://www.google.com/" });
  x.saveChoice("allow");
  x.visit("/");
  x.visit("/");
  x.children[0].onload();
  x.mock.location.pathname = "/pricing";
  x.visit("/pricing");
  x.visit("/pricing");
  assert.equal(x.children.length, 1);
  assert.equal(x.children[0].referrerPolicy, "no-referrer");
  assert.equal(x.frameScripts[0].src, "https://www.googletagmanager.com/gtag/js?id=" + ga);
  assert.equal(x.scripts.length, 1);
  assert.equal(x.scripts[0].src, "https://static.cloudflareinsights.com/beacon.min.js");
  assert.deepEqual(JSON.parse(x.scripts[0]["data-cf-beacon"]), { token: cf });
  const calls = x.records();
  assert.equal(calls[0][2].ad_storage, "denied");
  assert.deepEqual(calls[1], ["set", "send_page_view", false]);
  assert.equal(calls[2][0], "js");
  assert.equal(calls[3][2].send_page_view, false);
  const views = x.events();
  assert.deepEqual(views.map(c => c[2].page_location), [origin + "/", origin + "/pricing"]);
  assert.ok(views.every(c => c[1] === "page_view" && c[2].send_to === ga));
  assert.equal(views[0][2].page_referrer, "https://www.google.com/");
  assert.equal(views[1][2].page_referrer, origin + "/");
});

test("private routes and unknown URLs produce no page views or Cloudflare script", t => {
  const x = browser(t, { landing: "/workspace/secret?code=123" });
  x.saveChoice("allow");
  for (const path of ["/login", "/workspace/secret", "/mic", "/profile", "/billing/return", "/other"]) {
    x.mock.location.pathname = path;
    x.visit(path);
  }
  assert.equal(x.children.length + x.scripts.length, 0);
  x.milestone("upload_accepted");
  x.children[0].onload();
  assert.deepEqual(x.events(), [["event", "upload_accepted"]]);
  x.mock.location.pathname = "/support";
  x.visit("/support");
  assert.equal(x.scripts.length, 0);
  assert.doesNotMatch(JSON.stringify(x.records()), /secret|code=|workspace|123"/);
});

test("query values, fragments, private referrers and page titles never reach providers", t => {
  const x = browser(t, { landing: "/pricing?email=secret#private", referrer: origin + "/billing?reference=secret" });
  x.saveChoice("allow");
  x.visit("/pricing");
  x.children[0].onload();
  assert.equal(x.scripts.length, 0);
  assert.doesNotMatch(JSON.stringify(x.records()), /secret|email|billing|private|reference/);
});

test("withdrawal removes the frame, clears only analytics cookies and unloads the beacon", t => {
  const x = browser(t);
  x.saveChoice("allow");
  x.visit("/");
  x.doc.cookie = "login_session=keep; klydie_ga=value";
  x.saveChoice("decline");
  x.stopAnalytics();
  x.children[0].onload();
  x.milestone("login");
  assert.equal(x.frameScripts.length, 0);
  assert.equal(x.children[0].remove.mock.callCount(), 1);
  assert.match(x.doc.cookie, /^klydie_ga=; Max-Age=0/);
  assert.equal(x.mock.location.reload.mock.callCount(), 1);
});

test("unconfigured IDs or blocked storage fail closed", t => {
  const x = browser(t, { google: "G-123?unsafe", beacon: "invalid" });
  assert.equal(x.configured(), false);
  x.saveChoice("allow");
  x.visit("/");
  assert.equal(x.children.length + x.scripts.length, 0);
});

test("blocked storage does not interrupt live following or checkout", async t => {
  const x = browser(t);
  Object.defineProperty(x.mock, "localStorage", { get() { throw Error("blocked"); } });
  x.visit("/");
  x.milestone("following_started");
  await x.subscriptionCheckout("private-receipt");
  assert.equal(x.saveChoice("allow"), false);
  assert.equal(x.children.length + x.scripts.length, 0);
});

test("a subscription confirmation requires a matching checkout and counts once", async t => {
  const x = browser(t, { landing: "/billing?plan=starter" });
  x.saveChoice("allow");
  await x.paidSubscription("old-receipt");
  await x.subscriptionCheckout("private-receipt");
  x.children[0].onload();
  await x.paidSubscription("unrelated-receipt");
  await x.paidSubscription("private-receipt");
  await x.paidSubscription("private-receipt");
  assert.deepEqual(x.events(), [["event", "begin_checkout"], ["event", "subscription_confirmed"]]);
  assert.doesNotMatch(JSON.stringify(x.records()), /receipt|plan=|billing/);
});

test("existing Cloudflare injection cannot cause a second installation", t => {
  const x = browser(t, { google: "" });
  x.doc.querySelector = () => ({});
  x.saveChoice("allow");
  x.visit("/");
  assert.equal(x.children.length + x.scripts.length, 0);
});

test("links into private areas unload public analytics and the tag document is inert", () => {
  assert.match(frame, /noindex/);
  assert.doesNotMatch(frame, /src=|fetch\(|postMessage|addEventListener/);
  assert.equal(makeFrame().dataLayer.length, 0);
  for (const name of ["landing/LandingHeader", "landing/LandingFooter", "landing/LandingHero",
    "landing/Resources", "pricing/PricingPage"]) {
    const source = readFileSync(new URL("../src/features/" + name + ".tsx", import.meta.url), "utf8");
    assert.doesNotMatch(source, /<Link\b[^>]+href=[^>]*\/(?:workspace|login|billing)/);
  }
});

test("a failed write still withdraws consent and clears an older opt-in", t => {
  const x = browser(t);
  x.saveChoice("allow");
  x.visit("/");
  x.mock.localStorage.setItem = () => { throw Error("storage quota"); };
  assert.equal(x.saveChoice("decline"), false);
  assert.equal(x.choice(), "decline");
  x.stopAnalytics();
  x.children[0].onload();
  x.milestone("login");
  assert.equal(x.frameScripts.length, 0);
  assert.equal(x.children.length, 1);
  assert.equal(x.mock.location.reload.mock.callCount(), 1);
});

test("a fragment alone is enough to keep Cloudflare off that entry", t => {
  const x = browser(t, { landing: "/#private" });
  x.saveChoice("allow");
  x.visit("/");
  x.children[0].onload();
  assert.equal(x.scripts.length, 0);
  assert.doesNotMatch(JSON.stringify(x.records()), /private/);
});

test("a stale checkout does not count after the marker expires or consent is withdrawn", async t => {
  const x = browser(t);
  x.saveChoice("allow");
  const clock = t.mock.method(Date, "now", () => 1000);
  await x.subscriptionCheckout("first-receipt");
  x.children[0].onload();
  clock.mock.mockImplementation(() => 4_000_000);
  await x.paidSubscription("first-receipt");
  await x.subscriptionCheckout("second-receipt");
  x.saveChoice("decline");
  await x.paidSubscription("second-receipt");
  assert.doesNotMatch(JSON.stringify(x.records()), /subscription_confirmed/);
});

test("campaign attribution keeps only approved labels and never forwards raw query strings", t => {
  const x = browser(t, { landing: "/?utm_source=instagram&utm_medium=social&utm_campaign=private&token=secret" });
  x.saveChoice("allow");
  x.visit("/");
  x.children[0].onload();
  const page = x.events()[0][2];
  assert.equal(page.campaign_source, "instagram");
  assert.equal(page.campaign_medium, "social");
  assert.equal(page.page_location, origin + "/");
  assert.doesNotMatch(JSON.stringify(x.records()), /secret|private|utm_/);
  assert.equal(x.scripts.length, 0);
});

test("the frame suppresses automatic views before the external tag starts", t => {
  const x = browser(t, { landing: "/support" });
  x.saveChoice("allow");
  x.visit("/support");
  const child = x.children[0];
  assert.equal(x.frameScripts.length, 0);
  assert.deepEqual(x.records(), []);
  const atLoad = [];
  child.contentWindow.document.head.appendChild = () => atLoad.push(x.records());
  child.onload();
  assert.equal(child.onload, null);
  assert.equal(atLoad.length, 1);
  const calls = atLoad[0];
  assert.deepEqual(calls.map(c => c[0]), ["consent", "set", "js", "config", "event"]);
  assert.deepEqual(calls[1], ["set", "send_page_view", false]);
  assert.equal(calls[3][1], ga);
  assert.equal(calls[3][2].send_page_view, false);
  assert.equal(calls[4][2].page_location, origin + "/support");
  assert.doesNotMatch(JSON.stringify(calls), /analytics\.html/);
  assert.equal(Object.prototype.toString.call(child.contentWindow.dataLayer[0]), "[object Arguments]");
});

test("an old or incomplete analytics frame cannot start a default Google tag", t => {
  const x = browser(t);
  x.saveChoice("allow");
  x.visit("/");
  delete x.children[0].contentWindow.queueKlydieTag;
  x.children[0].onload();
  assert.deepEqual(x.frameScripts, []);
  assert.equal(x.scripts.length, 1);
});
