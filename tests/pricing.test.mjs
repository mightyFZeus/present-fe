import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const { PricingPage, pricingPlans } = load("../src/features/pricing/PricingPage.tsx");
const { metadata } = load("../src/app/pricing/page.tsx");

test("pricing uses the same sticky glass navbar as the homepage", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /class="landing-navbar"><header[^>]*class="landing-shell landing-header"/);
});

test("pricing uses the planned monthly prices, credits, and examples", () => {
  assert.deepEqual(
    pricingPlans.map(({ name, price, credits, pages, liveMinutes }) => (
      [name, price, credits, pages, liveMinutes]
    )),
    [
      ["Free", 0, 180, 30, 30],
      ["Starter", 7000, 1000, 100, 180],
      ["Pro", 15000, 2400, 300, 420],
      ["Business", 30000, 5200, 700, 900],
    ],
  );
  for (const { credits, pages, liveMinutes } of pricingPlans) {
    assert.equal(pages + liveMinutes * 5, credits);
  }

  const html = renderToStaticMarkup(React.createElement(PricingPage));
  for (const value of [
    "₦0", "₦7,000", "₦15,000", "₦30,000", "180", "1,000", "2,400", "5,200",
    "30 pages + 30 live minutes", "100 pages + 3 live hours",
    "300 pages + 7 live hours", "700 pages + 15 live hours",
    "Custom", "By quote", "Agreed allowance",
  ]) {
    assert.ok(html.includes(value), value);
  }
  assert.match(html, /<th scope="row">Monthly price<\/th>/);
  assert.match(html, /<th scope="row">Monthly credits<\/th>/);
});

test("pricing preserves trial details and plan questions without a credit-rate section", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /Monthly pricing/);
  assert.doesNotMatch(html, /How credits work|1 credit per page|5 credits per live minute/);
  assert.match(html, /Compare plans/);
  assert.match(html, /Pricing questions/);
  assert.match(html, /The current trial uses separate credit rates/);
  assert.match(html, /Unused subscription credits expire at the end of each billing cycle/);
  for (const plan of ["starter", "pro", "business"]) {
    assert.ok(html.includes(`href="/billing?plan=${plan}"`));
  }
  assert.doesNotMatch(html, /Paid plans coming soon/);
  assert.match(html, /href="\/login"[^>]*>Start free/);
  assert.doesNotMatch(html, /href="[^"]*(checkout|subscribe|mailto:)/);
  assert.match(html, /href="\/#features"/);
  assert.equal([...html.matchAll(/href="\/pricing"[^>]*>Pricing</g)].length, 2);
  assert.match(metadata.description, /monthly credit allowances/);
});


test("pricing distinguishes the Pro, Business and Custom member limits", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.match(html, /Invite up to 2 members to present decks you assign/);
  assert.match(html, /Invite up to 5 members to present decks you assign/);
  assert.match(html, /<th scope="row">Invited workspace members<\/th>.*?<td>Up to 2<\/td><td>Up to 5<\/td><td>Agreed limit<\/td>/);
});

test("the plan switch keeps examples and monthly checkout alongside yearly pricing", () => {
  const html = renderToStaticMarkup(React.createElement(PricingPage));
  assert.equal((html.match(/type="radio"/g) ?? []).length, 3);
  assert.match(html, /Example usage/);
  assert.match(html, /id="questions"/);
  assert.match(html, /Can I reuse a deck I have already prepared/);
  assert.match(html, /value="year"/);
  assert.match(html, /5% off/);
  assert.match(html, /Checkout is currently monthly only/);
  assert.doesNotMatch(html, /Pay annually/);
  for (const [total, saving] of [["₦79,800", "₦4,200"], ["₦171,000", "₦9,000"], ["₦342,000", "₦18,000"]]) {
    assert.equal(html.split(total).length - 1, 3, "the card, comparison header and row agree");
    assert.ok(html.includes(`Save ${saving}`));
  }
  for (const plan of ["starter", "pro", "business"]) {
    assert.equal(html.split(`href="/billing?plan=${plan}"`).length - 1, 2);
  }
});
