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
    const text = html.replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(text, /Paystack|(?:one|five|1|5) credits? per (?:live )?(?:page|minute)|costs? (?:one|five|1|5) credits?\b/i);
    if (path === "/support") {
      assert.match(html, /mailto:admin@klydie\.com\?subject=Klydie%20support%20request">Email support/);
      assert.match(text, /Reopening it is free/);
      assert.doesNotMatch(text, /divide what’s left|25 pages uses 25 credits|20 live minutes/);
    }
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.match(html, /class="landing-navbar"><header[^>]*class="landing-shell landing-header"/);
    assert.ok(html.includes('class="public-intro" data-page="' + path.slice(1) + '"'));
    assert.match(html, /class="landing-paper"><div class="landing-shell guide-layout"/);
    assert.match(html, /mailto:admin@klydie\.com\?subject=/);
    for (const link of ["/support", "/privacy", "/terms"]) assert.ok(html.includes('href="' + link + '"'));
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="' + id + '"'));
  }
});

test("legal pages use the new effective date and link to every numbered section", () => {
  for (const [path, count] of [["privacy", 14], ["terms", 19]]) {
    const html = render(load("../src/app/" + path + "/page.tsx").default);
    assert.ok(html.includes('<time dateTime="2027-01-01">1 January 2027</time>'));
    const article = html.match(/<article[^>]*>([\s\S]*?)<\/article>/)[1];
    const sections = [...article.matchAll(/<section id="([^"]+)"><h2>(\d+)\. ([^<]+)<\/h2>/g)];
    assert.equal(sections.length, count);
    assert.equal(new Set(sections.map(([, id]) => id)).size, count);
    sections.forEach(([, id, number], i) => {
      assert.equal(Number(number), i + 1);
      assert.ok(html.includes('href="#' + id + '"'));
    });
    assert.doesNotMatch(article, /\[[A-Z][A-Z ]+\]|ElevenLabs|Paystack|OpenAI|(?:five|5)[ -]minutes?/i);
    assert.doesNotMatch(article, /advertising|AdSense|adssettings|partner-sites|sharing and service providers/i);
    assert.doesNotMatch(html, /Draft for review|December 28, 2026/);
  }
});

test("privacy covers data use, deletion, essential cookies and contact options", () => {
  const html = render(load("../src/app/privacy/page.tsx").default);
  assert.equal(html.match(/<table>/g)?.length, 1);
  assert.equal(html.match(/<th scope="row">/g)?.length, 7);
  assert.match(html, /scope="col">Lawful basis/);
  assert.match(html, /We do not use your content, audio or transcripts to train AI models/);
  assert.match(html, /delete a presentation, it disappears from your workspace along with its transcript history/);
  assert.doesNotMatch(html, /up to \d+ (days|months|years)/);
  assert.match(html, /essential cookies to keep you signed in/);
  assert.match(html, /Google Analytics uses cookies/);
  assert.match(html, /Cloudflare Web Analytics/);
  assert.ok(html.includes('href="/privacy#cookies"'));
  assert.ok(html.includes('href="https://ndpc.gov.ng/"'));
  assert.match(html, /privacy%20request/);
});

test("terms keep ownership, credit expiry, refunds and liability exceptions distinct", () => {
  const html = render(load("../src/app/terms/page.tsx").default);
  assert.match(html, /You keep all rights in your presentations/);
  assert.match(html, /No automatic renewal.*Separately purchased credits expire 12 months after purchase/);
  const refunds = html.match(/<section id="refunds">([\s\S]*?)<\/section>/)[1];
  assert.match(refunds, /refund duplicate or incorrect charges/);
  assert.doesNotMatch(refunds, /14 days|fourteen days/i);
  assert.match(html, /at least 14 days’ notice/);
  assert.doesNotMatch(html, /Our total liability arising from Klydie/);
  assert.match(html, /These limits do not apply to liability for fraud/);
  assert.ok(html.includes('href="/pricing"'));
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
  const answers = [...initial.matchAll(/<details name="support-question">([\s\S]*?)<\/details>/g)];
  assert.equal(answers.length, 17);
  for (const [, answer] of answers) {
    assert.equal(answer.match(/<p>/g)?.length, 3);
  }
  const transcript = search("older finalized");
  assert.match(transcript, /Where can I find the transcript/);
  assert.match(transcript, /Load more sessions/);
  assert.doesNotMatch(transcript, /phone locks/);
  assert.match(search("bank details reference"), /Refresh credit balance/);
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
