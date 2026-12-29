import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const { guides, audiences } = load("../src/features/landing/resourceContent.ts");
const { ResourceAccordion } = load("../src/features/landing/ResourceAccordion.tsx");
const { LandingFooter } = load("../src/features/landing/LandingFooter.tsx");
const hub = load("../src/app/resources/page.tsx");
const article = load("../src/app/resources/[slug]/page.tsx");
const example = load("../src/app/for/[audience]/page.tsx");

test("the closing signup offer connects the free credits to a rehearsal", () => {
  const html = renderToStaticMarkup(React.createElement(LandingFooter));
  assert.match(html, /Get 75 free credits to rehearse with your own slides/);
});

test("the shared footer groups links and directs visitors to Klydie's profiles and inbox", () => {
  const html = renderToStaticMarkup(React.createElement(LandingFooter));
  const social = html.split("<h2>Follow us</h2>")[1].split("</section>")[0];
  const profiles = [
    ["X", "https://x.com/klydiep"],
    ["Instagram", "https://www.instagram.com/klydiep/"],
    ["TikTok", "https://www.tiktok.com/@klydiep6"],
    ["Facebook", "https://www.facebook.com/klydiep"],
  ];
  for (const [name, url] of profiles) {
    const link = social.split("</a>").find((item) => item.includes('href="' + url + '"'));
    assert.ok(link?.includes(">" + name + "<"), name);
    assert.match(link, /target="_blank"/);
    assert.match(link, /rel="noopener noreferrer"/);
  }
  assert.match(html, /href="mailto:admin@klydie\.com"[^>]*>.*admin@klydie\.com<\/a>/);
  for (const { path } of audiences) assert.ok(html.includes('href="' + path + '"'));
  assert.match(html, /aria-label="Legal".*href="\/privacy".*href="\/terms"/);
});

test("the compact footer keeps the current workspace and omits the signup offer", () => {
  const html = renderToStaticMarkup(React.createElement(LandingFooter, { compact: true, workspace: "/workspace" }));
  assert.match(html, /href="\/workspace">Workspace/);
  assert.match(html, /href="https:\/\/x\.com\/klydiep"/);
  assert.doesNotMatch(html, /Start presenting free/);
});

test("visitors can reach every guide and audience example from Resources", () => {
  const html = renderToStaticMarkup(React.createElement(hub.default));
  assert.equal(hub.metadata.alternates.canonical, "/resources");
  assert.equal((html.match(/href="\/resources">Resources/g) ?? []).length, 2);
  const main = html.split("<main")[1].split("</main>")[0];
  assert.match(html, /aria-label="Browse guides and use cases" aria-expanded="false"/);
  for (const { path, role } of audiences) {
    assert.ok(main.includes('href="' + path + '"'), path);
    assert.ok(main.includes(">" + role + "<"));
  }
  for (const { path, label, preview, example } of guides) {
    assert.ok(main.includes('href="' + path + '"'), path);
    assert.ok(main.includes(label));
    assert.ok(main.includes(preview));
    assert.ok(main.includes(example));
  }
  assert.equal(main.match(/aria-expanded="true"/g)?.length, 1);
  assert.equal(main.match(/aria-expanded="false"/g)?.length, guides.length - 1);
});

test("all public resources have distinct content and canonical URLs", async () => {
  const titles = new Set();
  for (const item of [...guides, ...audiences]) {
    const [, section, slug] = item.path.split("/");
    const audience = section === "for";
    const route = audience ? example : article;
    const props = { params: Promise.resolve(audience ? { audience: slug } : { slug }) };
    const meta = await route.generateMetadata(props);
    assert.equal(meta.alternates.canonical, item.path);
    assert.equal(meta.openGraph.url, item.path);
    assert.equal(meta.description, item.description);
    titles.add(meta.title);
    const html = renderToStaticMarkup(await route.default(props));
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.ok(html.includes(item.heading));
    assert.match(html, /href="\/login"[^>]*>Try it with your slides/);
    const main = html.split("<main")[1].split("</main>")[0];
    for (const [index, [title, ...paragraphs]] of item.steps.entries()) {
      assert.ok(main.includes('id="step-' + (index + 1) + '"'));
      assert.ok(main.includes(title));
      assert.equal(paragraphs.length, 3);
      for (const text of paragraphs) assert.ok(main.includes(`<p>${text}</p>`), text);
    }
    assert.equal(main.match(/aria-expanded="true"/g)?.length, 1);
    assert.equal(main.match(/inert=""/g)?.length, item.steps.length - 1);
    if (audience) {
      assert.ok(html.includes('href="' + item.guide.path + '"'));
      assert.ok(html.includes(item.slides[0].title));
      for (const { line } of item.slides) assert.ok(html.includes(line));
      assert.match(html, /aria-pressed="true".*aria-pressed="false"/);
    }
  }
  assert.equal(titles.size, 9);
});

test("unknown guides and audiences return not found", async () => {
  for (const route of [article, example]) {
    const props = { params: Promise.resolve({ slug: "missing", audience: "missing" }) };
    await assert.rejects(route.default(props), /404|NOT_FOUND/i);
    await assert.rejects(route.generateMetadata(props), /404|NOT_FOUND/i);
  }
});

test("opening a new section closes the previous one and hides its links from the keyboard", (t) => {
  let active = 0;
  t.mock.method(React, "useState", () => [active, (next) => { active = next; }]);
  t.mock.method(React, "useRef", (current) => ({ current }));
  t.mock.method(React, "useId", () => "guide");
  t.mock.method(React, "useEffect", () => {});
  const items = guides.map(({ label, preview, example, path }) => ({
    title: label, paragraphs: [preview, example], href: path,
  }));
  const rows = () => ResourceAccordion({ items }).props.children;
  const button = (row) => row.props.children[0].props.children.props;
  const select = (index) => button(rows()[index]).onClick();
  const verify = (open) => {
    rows().forEach((row, index) => {
      const panel = row.props.children[1].props;
      assert.equal(button(row)["aria-expanded"], index === open);
      assert.equal(button(row)["aria-controls"], panel.id);
      assert.equal(panel["aria-hidden"], index !== open);
      assert.equal(panel.inert, index !== open);
    });
  };
  verify(0);
  select(2);
  verify(2);
  select(1);
  verify(1);
  select(1);
  verify(null);
});
