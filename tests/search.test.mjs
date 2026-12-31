import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mergeMetadata, renderMetadataToHtml } from "vinext/shims/metadata";

const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const layout = load("../src/app/layout.tsx");
const home = load("../src/app/page.tsx");

test("the initial HTML explains the same application described to search engines", () => {
  const html = renderToStaticMarkup(React.createElement(home.default));
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
  const nodes = Object.fromEntries(graph.map((item) => [item["@type"], item]));
  assert.equal(nodes.WebPage.mainEntity["@id"], nodes.WebApplication["@id"]);
  assert.equal(nodes.WebPage.isPartOf["@id"], nodes.WebSite["@id"]);
  assert.equal(nodes.WebApplication.publisher["@id"], nodes.Organization["@id"]);
  assert.equal(nodes.WebApplication.name, "Klydie");
  assert.equal(nodes.WebApplication.offers.url, "https://klydie.com/pricing");
  assert.equal(nodes.WebApplication.offers.price, 0);
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  assert.match(nodes.WebApplication.description, /Klydie is a voice-controlled presentation app/);
  assert.match(main, /Klydie brings up the slide that matches what you say/);
  assert.match(main, /Can I try Klydie for free/);
  assert.match(main, /Can I use my phone as a microphone/);
  assert.match(main, /Scan the QR code/);
  assert.match(main, /Are my documents secure.*service providers process content/);
  assert.match(main, /<video [^>]*src="\/landing\/noonpot-demo\.mp4"/);
  assert.doesNotMatch(main, /presentation-room\.jpg|end-to-end encryption/i);
  const sections = [...main.matchAll(/<h2 id="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(sections, [
    "following-title", "how-title", "benefits-title", "control-title",
    "uses-title", "privacy-title", "faq-title",
  ]);
  assert.equal(html.match(/href="\/login"[^>]*>Start presenting free/g)?.length, 2);
  assert.match(html, /Your next presentation<br\s*\/>is <em>hands-free\.<\/em>/);
});

test("the homepage keeps the hero badge and adds a Product Hunt card before the footer", () => {
  const html = renderToStaticMarkup(React.createElement(home.default));
  const card = html.match(/<aside class="product-hunt-card".*?<\/aside>/)?.[0];
  assert.ok(card && html.indexOf(card) > html.indexOf('id="questions"'));
  assert.ok(html.indexOf(card) < html.indexOf("<footer"));
  assert.match(html, /utm_source=badge-featured/);
  assert.match(card, /src="\/logos\/klydie-mark\.png"/);
  assert.match(card, /Speak naturally\. Your slides follow\./);
  assert.ok(card.includes('href="https://www.producthunt.com/products/klydie?embed=true&amp;utm_source=embed&amp;utm_medium=post_embed"'));
  assert.match(card, /target="_blank" rel="noopener noreferrer"/);
  assert.match(card, /Check it out on Product Hunt/);
});

test("public pages use Klydie links and private pages stay out of search", () => {
  const tags = (path, page) => renderMetadataToHtml(mergeMetadata([layout.metadata, page.metadata]), path);
  const pricing = load("../src/app/pricing/page.tsx");
  for (const [path, page] of [["/", home], ["/pricing", pricing]]) {
    const html = tags(path, page);
    assert.ok(html.includes('rel="canonical" href="https://klydie.com' + (path === "/" ? "" : path) + '"'));
    assert.match(html, /og:image" content="https:\/\/klydie.com\/logos\/klydie-mark.png"/);
    assert.match(html, /twitter:card" content="summary"/);
    assert.doesNotMatch(html, /noindex|prezntly\.xyz/);
  }
  for (const path of ["/login", "/mic", "/workspace", "/billing/return"]) {
    assert.match(tags(path, load("../src/app" + path + "/page.tsx")), /noindex/);
  }
});

test("the www alias permanently redirects to Klydie and keeps the path and query", () => {
  const { proxy } = load("../src/proxy.ts");
  const path = "/resources/automatic-slide-changes?source=docs&tag=one&tag=two";
  const response = proxy(new Request("https://www.klydie.com" + path));

  assert.equal(response.status, 308);
  assert.equal(response.headers.get("location"), "https://klydie.com" + path);
  assert.equal(proxy(new Request("https://klydie.com" + path)).headers.get("location"), null);
});
