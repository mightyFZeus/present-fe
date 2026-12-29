import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const { PricingPage, pricingPlans } = load("../src/features/pricing/PricingPage.tsx");
const { metadata } = load("../src/app/pricing/page.tsx");

test("pricing uses the public header and groups all plans on the homepage paper background", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /class="landing-navbar"><header[^>]*class="landing-shell landing-header"/);
  assert.match(html, /class="public-intro" data-page="pricing"/);
  assert.match(html, /class="landing-paper"><section class="landing-shell pricing-plans-section"/);
  assert.equal(html.match(/<article class="pricing-plan"/g)?.length, 5);
});

test("plans show prices and credit totals without usage rates or worked examples", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.deepEqual(pricingPlans.map(({ name, price, credits }) => [name, price, credits]), [
    ["Free", 0, 75], ["Starter", 7000, 1000], ["Pro", 15000, 2400], ["Business", 30000, 5200],
  ]);
  for (const { name, credits, price } of pricingPlans) {
    const card = html.split('data-plan="' + name + '"')[1].split("</article>")[0];
    const allowance = price ? credits.toLocaleString("en-NG") + " credits per month" : "75 welcome credits";
    assert.ok(card.includes(allowance));
    assert.ok(html.includes("<td>" + allowance + "</td>"));
    assert.ok(card.includes("₦" + price.toLocaleString("en-NG")));
  }
  assert.doesNotMatch(html, /credits? per (?:live )?(?:minute|page)|prepared page costs|Live time with prepared slides/i);
  assert.doesNotMatch(html, /hours? live|minutes? live|[0-9]+ pages \+|split my credits|Paystack/i);
  assert.doesNotMatch(html, /180 credits|30 live minutes|5% off|Yearly|plan-switch/i);
  assert.match(metadata.description, /monthly price, included credits and team size/);
});

test("pricing keeps monthly checkout and offers a real sales contact in both views", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /Pricing questions/);
  assert.ok(html.includes('href="/#off-script">Try the voice demo'));
  assert.doesNotMatch(html, /Examples can span|Unused plan credits expire|Free credits don’t renew|75 credits per month/);
  assert.doesNotMatch(html, /new Klydie accounts created with Google|pricing-launch-note|pricing-rates/i);
  assert.match(html, /Can I present the same deck again.*Open the saved deck in your workspace for free/);
  assert.match(html, /pay by bank transfer.*To renew, make a new payment each month/);
  assert.match(html, /href="\/login"[^>]*>Start free/);
  assert.equal((html.match(/href="mailto:admin@klydie\.com\?subject=Klydie%20custom%20plan%20inquiry">Contact sales/g) ?? []).length, 2);
  for (const plan of ["starter", "pro", "business"]) {
    assert.equal(html.split(`href="/billing?plan=${plan}"`).length - 1, 2);
  }
});

test("pricing distinguishes the Pro, Business and Custom member limits", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /Invite up to 2 members to present decks you assign/);
  assert.match(html, /Invite up to 5 members to present decks you assign/);
  assert.match(html, /<th scope="row">Invited workspace members<\/th>.*?<td>Up to 2<\/td><td>Up to 5<\/td><td>Agreed limit<\/td>/);
});

test("the request country sets one price list across cards, comparison, FAQ and billing", async () => {
  const { runWithHeadersContext } = load("next/headers");
  const pricing = load("../src/app/pricing/page.tsx");
  const billing = load("../src/app/billing/page.tsx");
  const { proxy } = load("../src/proxy.ts");
  const render = country => {
    const request = new Request("https://example.invalid/pricing", {
      headers: { "x-klydie-country": "NG", "cf-ipcountry": "NG" },
    });
    if (country) request.cf = { country };
    const region = proxy(request).headers.get("x-middleware-request-x-klydie-country");
    return runWithHeadersContext({
      headers: new Headers({ "x-klydie-country": region }),
      cookies: new Map(),
    }, async () => ({
      html: renderToStaticMarkup(await pricing.default()),
      currency: (await billing.default()).props.children.props.currency,
    }));
  };
  const [us, ng, uk, missing, unknown] = await Promise.all(["US", "NG", "GB", null, "XX"].map(render));
  assert.equal(ng.currency, "NGN");
  assert.match(ng.html, /₦7,000.*₦15,000.*₦30,000/);
  assert.match(ng.html, /pay by bank transfer/);
  for (const { html, currency } of [us, uk, missing, unknown]) {
    assert.equal(currency, "USD");
    for (const amount of [0, 7, 12, 25]) assert.equal(html.split("$" + amount + "<").length - 1, 2);
    assert.match(html, /pay by card/);
    assert.match(html, /Top-ups start at \$3/);
    assert.doesNotMatch(html, /₦|naira|bank transfer|exchange rate|markup/i);
  }
});

test("the Worker signs only its own country for this buyer and never caches proofs", async () => {
  const { pricingProofResponse } = load("../src/features/pricing/pricingRegion.ts");
  const buyer = randomUUID();
  const secret = randomUUID();
  const request = new Request("https://example.invalid/api/pricing-proof", {
    method: "POST",
    headers: { "cf-ipcountry": "NG", "x-klydie-country": "NG" },
  });
  assert.equal((await pricingProofResponse(request, secret)).status, 400);
  request.headers.set("x-klydie-buyer", buyer);
  assert.equal((await pricingProofResponse(request)).status, 503);
  for (const [country, currency] of [["US", "USD"], [undefined, "USD"], ["NG", "NGN"]]) {
    request.cf = { country };
    const response = await pricingProofResponse(request, secret);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    const result = await response.json();
    const [issued, proof] = result.pricingProof.split(".");
    assert.equal(result.currency, currency);
    assert.ok(Math.abs(Date.now() / 1000 - Number(issued)) < 5);
    assert.equal(proof, createHmac("sha256", secret)
      .update(["klydie-pricing-v1", buyer, currency, issued].join(":")).digest("hex"));
  }
});
