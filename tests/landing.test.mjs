import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
const { LandingHero } = load("../src/features/landing/LandingHero.tsx");
const { bindHeroFocus } = load("../src/features/landing/heroFocus.ts");
const { HowItWorks } = load("../src/features/landing/LandingSections.tsx");
const { LandingStage, stageTopics, initialDemo } = load("../src/features/landing/LandingStage.tsx");

function nodes(tree, predicate) {
  const found = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (predicate(node)) found.push(node);
    for (const child of [node.props?.children].flat(Infinity)) visit(child);
  }
  visit(tree);
  return found;
}
function text(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node !== "object") return String(node);
  return [node.props?.children].flat(Infinity).map(text).join("");
}
function cssBlock(css, marker) {
  const start = css.indexOf(marker);
  assert.ok(start >= 0, marker);
  const opening = css.indexOf("{", start);
  let depth = 1;
  let end = opening + 1;
  while (depth && end < css.length) {
    if (css[end] === "{") depth += 1;
    if (css[end] === "}") depth -= 1;
    end += 1;
  }
  assert.equal(depth, 0);
  return { content: css.slice(opening + 1, end - 1), start, end };
}

test("the hero keeps a single interactive stage at every size", () => {
  const html = renderToStaticMarkup(React.createElement(LandingHero));
  assert.equal(html.match(/id="slide-demo"/g)?.length, 1);
  assert.equal(html.match(/aria-controls="landing-example-slide"/g)?.length, 5);
  assert.match(html, /aria-controls="slide-demo"/);
  assert.match(html, /Speak <em>naturally/);
  assert.match(html, /Fundamentals of Lighting/);
});

test("hero focus follows scroll both ways, releases controls and respects reduced motion", (t) => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  let frame, target;
  const browser = Object.assign(new EventTarget(), {
    scrollY: 0, innerHeight: 800, matchMedia: () => motion,
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame() { frame = undefined; },
    scrollTo(options) { target = options.top; },
  });
  const previous = globalThis.window;
  globalThis.window = browser;
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const style = new Map();
  const actions = {};
  const hero = {
    dataset: {}, ownerDocument: {}, clientWidth: 1280,
    style: { setProperty: style.set.bind(style), removeProperty: style.delete.bind(style) },
    removeAttribute() { delete this.dataset.expand; },
    querySelector: () => actions,
    getBoundingClientRect: () => ({ left: 0 }),
  };
  const slot = {
    getBoundingClientRect: () => ({ top: 150 - browser.scrollY, left: 620, width: 610, height: 600 }),
    parentElement: { getBoundingClientRect: () => ({ top: 96 - browser.scrollY, height: 704 }) },
    querySelector: () => ({ getBoundingClientRect: () => ({ width: 558 }) }),
  };
  const controller = bindHeroFocus(hero, slot);
  function scroll(y) {
    browser.scrollY = y;
    browser.dispatchEvent(new Event("scroll"));
    frame();
  }
  assert.equal(style.get("--focus"), "0");
  assert.equal(controller.focus(), true);
  scroll(target / 2);
  assert.ok(Number(style.get("--focus")) > 0 && Number(style.get("--focus")) < 1);
  scroll(target);
  assert.equal(style.get("--focus"), "1");
  assert.equal(actions.inert, true);
  scroll(0);
  assert.equal(actions.inert, false);
  assert.equal(style.get("--focus"), "0");
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  assert.equal(style.size, 0);
  assert.equal(controller.focus(), false);
  controller.dispose();
  motion.matches = true;
  browser.dispatchEvent(new Event("resize"));
  assert.equal(style.size, 0);
});

test("the stage server-renders a useful labelled example with native topic controls", () => {
  const html = renderToStaticMarkup(React.createElement(LandingStage, {
    demo: initialDemo,
    onChange: () => {},
  }));
  assert.match(html, /Slide demo · No microphone needed/);
  assert.match(html, /Fundamentals of Lighting/);
  assert.match(html, /<mark>layers of light<\/mark>/);
  assert.equal([...html.matchAll(/aria-controls="landing-example-slide"/g)].length, 5);
  assert.equal([...html.matchAll(/aria-pressed="true"/g)].length, 1);
  assert.match(html, /aria-live="polite" aria-atomic="true"/);
  assert.doesNotMatch(html, /autoplay|listening|recording|LIVE/);
});

test("topic choices update the quote and slide together in any order", (t) => {
  t.mock.method(React, "useEffect", () => {});
  let demo = initialDemo;
  const render = () => LandingStage({ demo, onChange: (next) => { demo = next; } });
  const choices = () => nodes(render(), (node) => node.props?.["aria-controls"] === "landing-example-slide");
  for (const index of [2, 4, 1, 3, 0]) {
    choices()[index].props.onClick();
    const buttons = choices();
    assert.equal(buttons.filter((button) => button.props["aria-pressed"]).length, 1);
    assert.equal(buttons[index].props["aria-pressed"], true);
    const tree = render();
    const slide = nodes(tree, (node) => node.props?.className === "landing-stage-slide")[0];
    assert.equal(slide.props.children.props.topic, stageTopics[index]);
    assert.ok(text(tree).includes(stageTopics[index].quote));
    assert.ok(text(tree).includes("No microphone needed"));
  }
});

test("the demo can be held, resumed and stopped without opening a microphone", (t) => {
  t.mock.method(React, "useEffect", () => {});
  let demo = initialDemo;
  const click = (label) => {
    const tree = LandingStage({ demo, onChange: (next) => { demo = next; } });
    const button = nodes(tree, (node) => node.type === "button" &&
      (node.props["aria-label"] === label || text(node) === label))[0];
    assert.ok(!button.props.disabled);
    button.props.onClick();
  };
  click("Play demo");
  assert.equal(demo.status, "playing");
  click("Hold");
  assert.equal(demo.status, "held");
  click("Resume");
  assert.equal(demo.status, "playing");
  click("Stop");
  assert.deepEqual(demo, initialDemo);
});

const walkthroughTitles = [
  "Upload your presentation", "Preview your slides", "Choose your microphone", "Start following",
  "Use voice commands", "Pause for questions", "Review your transcript",
];

test("How it works illustrates the full session without capturing input", () => {
  const html = renderToStaticMarkup(React.createElement(HowItWorks));
  assert.match(html, /id="how-it-works"/);
  assert.equal((html.match(/class="how-art" aria-hidden="true"/g) ?? []).length, walkthroughTitles.length);
  for (const label of [
    "PDF", "PPTX", "DOCX", "Coastal cities.pdf", "High tide", "Explain how high tide works.", "shoreline",
    "This computer", "Phone mic", "Use phone as microphone", "QR code", "Go to slide two", "Go to the slide about high tide",
    "Hold", "Resume", "Stop", "Session transcripts", "Your mic stays off in this demo",
  ]) {
    assert.ok(html.includes(label), label);
  }
  assert.doesNotMatch(html, /<input|<audio|<video/);
  assert.equal((html.match(/data-active="true"/g) ?? []).length, 1);
  const css = readFileSync(new URL("../src/features/landing/landing.css", import.meta.url), "utf8");
  assert.match(cssBlock(css, "[data-active=false] .how-step").content, /visibility: hidden/);
  assert.match(cssBlock(css, "[data-active=false] .how-art").content, /visibility: hidden/);
  for (const depth of [1, 2]) {
    assert.match(cssBlock(css, `[data-depth="${depth}"] .how-art`).content, /visibility: visible/);
  }
});

test("the walkthrough shows one complete step and keeps both controls available", (t) => {
  let selected = 0;
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(React, "useRef", () => ({ current: null }));
  t.mock.method(React, "useState", () => [selected, (next) => { selected = next; }]);
  const last = walkthroughTitles.length - 1;
  const forward = walkthroughTitles.map((_, i) => [1, Math.min(i + 1, last)]);
  const back = walkthroughTitles.map((_, i) => [0, Math.max(0, last - i - 1)]);
  for (const [direction, index] of [[0, 0], ...forward, ...back]) {
    nodes(HowItWorks(), (node) => node.type === "button")[direction].props.onClick();
    const tree = HowItWorks();
    const controls = nodes(tree, (node) => node.type === "button");
    assert.deepEqual(controls.map((button) => button.props["aria-disabled"]), [index === 0, index === last]);
    const positions = nodes(tree, (node) => node.props?.["data-current"] !== undefined);
    assert.deepEqual(positions.map((node) => node.props["data-current"]), walkthroughTitles.map((_, i) => i === index));
    const cards = nodes(tree, (node) => node.type === "li");
    assert.deepEqual(cards.map((card) => card.props["data-depth"]),
      walkthroughTitles.map((_, i) => i > index ? "next" : index - i));
    const visible = cards.filter((card) => !card.props["aria-hidden"]);
    assert.equal(visible.length, 1);
    assert.equal(visible[0].props["data-active"], true);
    const [step] = nodes(visible[0], (node) => node.props?.className === "how-step");
    assert.equal(text(nodes(step, (node) => node.type === "span")[0]), "0" + (index + 1));
    assert.equal(text(nodes(step, (node) => node.type === "h3")[0]), walkthroughTitles[index]);
    assert.ok(text(nodes(step, (node) => node.type === "p")[0]));
  }
});

test("the walkthrough holds each step through small scrolls and releases on reduced motion", (t) => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  let frame, effect, selected = null;
  const browser = Object.assign(new EventTarget(), {
    innerHeight: 720,
    matchMedia: () => motion,
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame() { frame = undefined; },
  });
  const previous = globalThis.window;
  globalThis.window = browser;
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const style = new Map();
  let distance = 0;
  const track = {
    getBoundingClientRect: () => ({ top: 140 - distance }),
    style: { setProperty: style.set.bind(style), removeProperty: style.delete.bind(style) },
  };
  const refs = [track, { offsetHeight: 440 }];
  t.mock.method(React, "useEffect", (fn) => { effect = fn; });
  t.mock.method(React, "useRef", () => ({ current: refs.shift() }));
  t.mock.method(React, "useState", () => [selected, (next) => {
    selected = typeof next === "function" ? next(selected) : next;
  }]);
  HowItWorks();
  const dispose = effect();
  assert.equal(selected, 0);
  const travel = parseFloat(style.get("--how-travel"));
  const stride = travel / (walkthroughTitles.length - 1);
  assert.ok(stride >= browser.innerHeight * 0.55 && stride <= browser.innerHeight * 0.65);
  const centers = walkthroughTitles.map((_, i) => [i * stride, i]);
  for (const [pixels, step] of [[200, 0], [240, 1], ...centers.slice(1), ...centers.toReversed()]) {
    distance = pixels;
    browser.dispatchEvent(new Event("scroll"));
    frame();
    assert.equal(selected, step);
  }
  // An arrow selection can put the reader ahead of the scroll position.
  selected = 2;
  for (const [pixels, step] of [[stride, 2], [2 * stride, 2], [stride, 1], [0, 0]]) {
    distance = pixels;
    browser.dispatchEvent(new Event("scroll"));
    frame();
    assert.equal(selected, step);
  }
  browser.dispatchEvent(new Event("scroll"));
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  assert.equal(frame, undefined);
  assert.equal(style.size, 0);
  assert.equal(selected, 0);
  selected = 2;
  browser.dispatchEvent(new Event("resize"));
  assert.equal(selected, 2);
  dispose();
});

test("motion is scoped, progressive and removable for reduced motion", () => {
  const css = readFileSync(new URL("../src/features/landing/landing.css", import.meta.url), "utf8");
  const enabled = cssBlock(css, "@media (prefers-reduced-motion: no-preference)");
  const reduced = cssBlock(css, "@media (prefers-reduced-motion: reduce)");
  for (const name of ["how-arrive", "how-open", "how-select-slide"]) {
    const frames = cssBlock(enabled.content, `@keyframes ${name}`);
    assert.match(frames.content, /translateY\(/);
    assert.doesNotMatch(frames.content, /translateX?\(/);
  }
  assert.match(enabled.content, /\.present-landing \.landing-stage-slide/);
  for (const selector of [".how-file", ".how-deck", ".how-tide", ".how-signal", ".how-link", ".how-select", ".how-muted", ".how-line"]) {
    assert.ok(enabled.content.includes(selector), selector);
  }
  assert.match(reduced.content, /animation: none/);
  assert.match(reduced.content, /opacity: 1/);
  assert.match(reduced.content, /transition: none/);
  const resting = css.slice(0, enabled.start);
  assert.doesNotMatch(resting, /\banimation:|\btransition:|opacity:\s*0(?:;|\s)/);
  assert.doesNotMatch(css, /\binfinite\b|animation-timeline|scroll-timeline|will-change/);
  for (const name of ["landing-hero-enter", "landing-slide-handoff", "landing-quote-handoff"]) {
    const frames = cssBlock(css, `@keyframes ${name}`);
    const properties = [...frames.content.matchAll(/([a-z-]+)\s*:/g)];
    assert.ok(properties.every((match) => ["opacity", "transform"].includes(match[1])));
  }
});
