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
  assert.match(main, /Klydie is a voice-controlled presentation app/);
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
