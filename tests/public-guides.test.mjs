import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const { SupportTopics } = load("../src/features/landing/SupportTopics.tsx");
const render = (component) => renderToStaticMarkup(React.createElement(component));

test("support and policy pages render without sign-in and link to one another", () => {
  for (const path of ["/support", "/privacy", "/terms"]) {
    const page = load("../src/app" + path + "/page.tsx");
    const html = render(page.default);
    assert.equal(page.metadata.alternates.canonical, path);
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.match(html, /class="landing-navbar"><header[^>]*class="landing-shell landing-header"/);
    assert.ok(html.includes('class="public-intro" data-page="' + path.slice(1) + '"'));
    assert.match(html, /class="landing-paper"><div class="landing-shell guide-layout"/);
    assert.match(html, /mailto:admin@klydie\.com\?subject=/);
    for (const link of ["/support", "/privacy", "/terms"]) assert.ok(html.includes('href="' + link + '"'));
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="' + id + '"'));
    if (path === "/privacy") {
      assert.match(html, /ElevenLabs.*OpenAI.*Google AdSense/);
      assert.match(html, /Nigeria Data Protection Commission/);
      assert.match(html, /privacy%20request/);
    }
    if (path === "/terms") {
      assert.match(html, /You keep your rights/);
      assert.match(html, /do not automatically charge/);
    }
  }
});

function control(node, type, label) {
  if (!React.isValidElement(node)) return;
  if (node.type === type && (!label || node.props.children === label)) return node.props;
  for (const child of React.Children.toArray(node.props.children)) {
    const match = control(child, type, label);
    if (match) return match;
  }
}

test("support search and topic controls filter the same answers and reset each other", (t) => {
  const state = [];
  let cursor;
  t.mock.method(React, "useState", (initial) => {
    const i = cursor++;
    return [state[i] ?? initial, (value) => { state[i] = value; }];
  });
  function view() {
    cursor = 0;
    return SupportTopics();
  }
  const html = () => renderToStaticMarkup(view());
  const search = (value) => {
    control(view(), "input").onChange({ currentTarget: { value } });
    return html();
  };
  const initial = html();
  assert.match(initial, /Which files/);
  assert.match(search("unmatchedword"), /No matching questions/);
  const payments = "Payments and credits";
  control(view(), "button", payments).onClick({ currentTarget: { closest: () => null } });
  assert.match(html(), /Do plans renew/);
  assert.doesNotMatch(html(), /Which files|No matching questions/);
  assert.equal(control(view(), "select").value, payments);
  const matching = search("  LAPTOP   reconnect ");
  assert.match(matching, /phone locks/);
  assert.doesNotMatch(matching, /Which files|Do plans renew/);
  assert.equal(control(view(), "button", "All topics")["aria-pressed"], true);
  control(view(), "select").onChange({ currentTarget: { value: "", closest: () => null } });
  assert.equal(html(), initial);
});
