import { test } from "node:test";
import assert from "node:assert/strict";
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

test("monthly plans show matching live time, pages, credits and the full live budget", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.deepEqual(pricingPlans.map(({ name, price, credits }) => [name, price, credits]), [
    ["Free", 0, null], ["Starter", 7000, 1000], ["Pro", 15000, 2400], ["Business", 30000, 5200],
  ]);
  for (const { name, pages, credits, price } of pricingPlans.slice(1)) {
    const card = html.split('data-plan="' + name + '"')[1].split("</article>")[0];
    const hours = (credits - pages) / (5 * 60);
    assert.ok(card.includes(hours + " hours live + " + pages + " pages"));
    assert.ok(card.includes(credits.toLocaleString("en-NG") + " credits per month"));
    assert.ok(card.includes("₦" + price.toLocaleString("en-NG")));
  }
  assert.match(html, /Live time with prepared slides.*3 hours 20 min.*8 hours.*17 hours 20 min/);
  assert.match(html, /1 credit per page.*5 credits per live minute/);
  assert.doesNotMatch(html, /180 credits|30 live minutes|5% off|Yearly|plan-switch/i);
  assert.match(metadata.description, /live presentation hours/);
});

test("pricing keeps monthly checkout and offers a real sales contact in both views", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /Pricing questions/);
  assert.ok(html.includes('href="/#off-script">Try the voice demo'));
  assert.match(html, /Trial credit rates can differ/);
  assert.match(html, /Unused plan credits expire/);
  assert.match(html, /Can I reuse a deck I have already prepared/);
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
