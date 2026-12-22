import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
const { AutomaticFollowingSection } = load("../src/features/landing/AutomaticFollowingSection.tsx");
const { listenToDemo } = load("../src/features/landing/demoSpeech.ts");
const { LandingHero } = load("../src/features/landing/LandingHero.tsx");
const { PresentationScene } = load("../src/features/landing/PresentationScene.tsx");
const { bindHeroFocus } = load("../src/features/landing/heroFocus.ts");
const { PresenterControlsSection } = load("../src/features/landing/PresenterControlsSection.tsx");
const { HowItWorks } = load("../src/features/landing/LandingSections.tsx");
const { LandingStage, stageTopics, initialDemo } = load("../src/features/landing/LandingStage.tsx");

const idleMic = { active: false, status: "off", message: "", stop() {} };

test("Klydie uses the new public domain and logo for search and sharing", () => {
  const { siteOrigin, siteName, siteMarkPath, homepageStructuredData, publicPageMetadata } =
    load("../src/lib/siteMetadata.ts");
  const { default: sitemap } = load("../src/app/sitemap.ts");
  const { default: robots } = load("../src/app/robots.ts");
  assert.equal(siteOrigin, "https://klydie.com");
  assert.equal(siteName, "Klydie");
  assert.equal(publicPageMetadata("/", "Home", "Demo").openGraph.siteName, siteName);
  assert.equal(homepageStructuredData["@graph"][0].logo.url, "https://klydie.com/logos/klydie-mark.png");
  assert.ok(readFileSync(new URL("../public" + siteMarkPath, import.meta.url)).length);
  assert.equal(robots().sitemap, "https://klydie.com/sitemap.xml");
  assert.deepEqual(sitemap().map(({ url }) => url), ["https://klydie.com/", "https://klydie.com/pricing"]);
});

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

test("the homepage keeps navigation pinned and covers the scroll boundaries", () => {
  const css = readFileSync(new URL("../src/features/landing/landing.css", import.meta.url), "utf8");
  const nav = cssBlock(css, ".landing-navbar {").content;
  assert.match(nav, /position: sticky/);
  assert.match(nav, /top: 0;/);
  assert.match(nav, /background: var\(--studio-dark\)/);

  const root = cssBlock(css, "html:has(.landing-navbar)").content;
  assert.match(root, /overscroll-behavior-y: none/);
  assert.match(root, /scroll-padding-top: /);
  for (const element of ["html", "body"]) {
    const canvas = cssBlock(css, `${element}:has(.landing-navbar)`).content;
    assert.match(canvas, /background-color: var\(--studio-dark\)/);
  }
});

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
    document: { querySelector: () => ({ offsetHeight: 96 }) },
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
  assert.equal(style.get("--pin"), "96px");
  assert.equal(style.get("--nav-height"), "96px");
  assert.equal(style.get("--stage-top"), "-54px");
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
    mic: idleMic,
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

test("the voice demo cues each next slide without starting speech on render", () => {
  for (const [index, topic] of stageTopics.entries()) {
    const next = stageTopics[(index + 1) % stageTopics.length];
    const html = renderToStaticMarkup(React.createElement(LandingStage, {
      demo: { index, status: "idle" },
      mic: { ...idleMic, active: true, status: "listening" },
      onChange() {},
    }));
    assert.ok(html.includes("Say this for slide " + ((index + 1) % stageTopics.length + 1)));
    assert.ok(html.includes("“<mark>" + next.cue + "</mark>”"));
    assert.ok(html.includes("Voice demo · " + topic.title + " " + topic.accent));
    assert.ok(html.includes("Stop mic"));
  }
  for (const component of [LandingHero, AutomaticFollowingSection]) {
    const html = renderToStaticMarkup(React.createElement(component));
    assert.match(html, /Try with mic/);
    assert.match(html, />Voice demo</);
    assert.doesNotMatch(html, /ElevenLabs/);
    assert.doesNotMatch(html, /Stop mic|Listening/);
  }
});

function demoBrowser(t) {
  const timers = new Map();
  const observers = new Set();
  const sockets = [];
  const tracks = [];
  const nodes = [];
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const mediaDevices = {
    async getUserMedia() {
      const track = { readyState: "live", stop() { this.stopped = true; } };
      tracks.push(track);
      return { getTracks: () => [track], getAudioTracks: () => [track] };
    },
  };
  class AudioContext {
    audioWorklet = { async addModule(path) { assert.equal(path, "/audio/present-capture-worklet.mjs"); } };
    async resume() {}
    async close() { this.closed = true; }
    createMediaStreamSource() { return { connect() {} }; }
    createGain() { return { gain: {}, connect() {} }; }
  }
  class AudioWorkletNode {
    constructor(context, name) {
      assert.equal(name, "present-capture");
      this.context = context;
      nodes.push(this);
    }
    port = { postMessage: (message) => { this.enabled = message.enabled; } };
    connect() {}
    disconnect() { this.disconnected = true; }
    frame(buffer) { this.port.onmessage({ data: { type: "pcm", revision: "demo", buffer } }); }
  }
  class WebSocket {
    static OPEN = 1;
    sent = [];
    readyState = 1;
    bufferedAmount = 0;
    constructor(url) { this.url = url; sockets.push(this); }
    send(data) { this.sent.push(data); }
    close() { this.closed = true; }
    event(type, fields) { this.onmessage({ data: JSON.stringify({ type, ...fields }) }); }
    start() {
      this.onopen();
      this.event("session", { token: "a".repeat(64), remainingMs: 300000, expiresAt: new Date(Date.now() + 300000).toISOString() });
    }
  }
  const browser = Object.assign(new EventTarget(), {
    document: { querySelector: () => ({ offsetHeight: 110 }) },
    isSecureContext: true, AudioContext, AudioWorkletNode,
    matchMedia() { return { matches: false }; },
    IntersectionObserver: class {
      constructor(callback, options) {
        assert.equal(options.rootMargin, "-110px 0px 0px");
        this.callback = callback;
      }
      observe() { observers.add(this.callback); }
      disconnect() { observers.delete(this.callback); }
    },
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  });
  const globals = { window: browser, document: doc, navigator: { mediaDevices }, WebSocket, AudioContext, AudioWorkletNode };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (!previous) delete globalThis[name];
      else Object.defineProperty(globalThis, name, previous);
    });
  }
  const original = process.env.NEXT_PUBLIC_API_BASE_URL;
  process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example";
  t.after(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
    else process.env.NEXT_PUBLIC_API_BASE_URL = original;
  });
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  return { sockets, nodes, tracks, mediaDevices, browser, doc, timers, observers, tick };
}

test("the guest mic waits for ready and shares one session across both demos", async (t) => {
  const { sockets, nodes, tracks, timers, observers, tick } = demoBrowser(t);
  const updates = [], moves = [];
  const start = (scene) => listenToDemo(scene, {}, (state) => updates.push(state), (move) => moves.push(move));
  const stop = start("hero");
  await tick();
  const hero = sockets[0];
  assert.equal(hero.url, "wss://api.example/v1/demo/hero/stream");
  assert.equal(nodes[0].enabled, undefined);
  hero.start();
  assert.equal(hero.sent[0], "new");
  assert.ok(nodes[0].enabled);
  const buffer = new ArrayBuffer(1600);
  nodes[0].frame(buffer);
  nodes[0].frame(buffer);
  assert.deepEqual(hero.sent, ["new", buffer]);
  assert.equal(updates.at(-1).status, "starting");
  hero.event("ready");
  nodes[0].frame(buffer);
  assert.equal(hero.sent.length, 3);
  assert.equal(updates.at(-1).status, "listening");
  hero.event("speech");
  hero.event("miss");
  assert.deepEqual(moves, []);
  hero.event("slide", { slide: 4 });
  hero.event("next");
  const end = start("replies");
  await tick();
  assert.ok(hero.closed && tracks[0].stopped && nodes[0].context.closed && nodes[0].disconnected);
  hero.event("slide", { slide: 5 });
  stop();
  sockets[1].onopen();
  sockets[1].onclose({ reason: "demo busy" });
  const retry = [...timers].find(([, delay]) => delay === 250)[0];
  timers.delete(retry);
  retry();
  const replies = sockets[2];
  assert.equal(replies.url, "wss://api.example/v1/demo/replies/stream");
  replies.start();
  assert.equal(replies.sent[0], "a".repeat(64));
  replies.event("ready");
  replies.event("slide", { slide: 3 });
  replies.event("hold");
  replies.event("slide", { slide: 4 });
  assert.deepEqual(moves, [4, "next", 3, "hold"]);
  assert.equal(updates.at(-1).status, "off");
  end();
  assert.ok(tracks[1].stopped && replies.closed);
  assert.equal(timers.size + observers.size, 0);
});

test("the page applies one-based guest actions to the correct sample slides", async (t) => {
  const { sockets, tick } = demoBrowser(t);
  let state;
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(React, "useRef", () => ({ current: null }));
  t.mock.method(React, "useState", (value) => {
    if (value?.message === "") return [value, () => {}];
    state = value;
    return [state, (next) => { state = typeof next === "function" ? next(state) : next; }];
  });
  async function activate(tree) {
    const mic = nodes(tree, (node) => node.props?.mic)[0].props.mic;
    mic.toggle({});
    await tick();
    const socket = sockets.at(-1);
    socket.start();
    socket.event("ready");
    return { mic, socket };
  }
  const hero = await activate(LandingHero());
  hero.socket.event("slide", { slide: 4 });
  assert.equal(stageTopics[state.index].accent, "Shadow");
  hero.socket.event("next");
  assert.equal(state.index, 4);
  hero.socket.event("next");
  assert.equal(state.index, 0);
  hero.mic.stop();
  const replies = await activate(AutomaticFollowingSection());
  replies.socket.event("slide", { slide: 3 });
  assert.equal(state.slide, 3);
  assert.match(state.reply.line, /lamp/);
  replies.socket.event("hold");
  assert.equal(state.slide, 3);
  replies.mic.stop();
});

test("guest demo releases audio on exit, silence, expiry, mute, denial and late permission", async (t) => {
  const { sockets, tracks, mediaDevices, browser, doc, timers, observers, tick } = demoBrowser(t);
  const updates = [];
  const start = () => listenToDemo("hero", {}, (state) => updates.push(state), () => assert.fail("stale move"));
  for (const end of [
    () => observers.forEach((notify) => notify([{ isIntersecting: false }])),
    () => { doc.hidden = true; doc.dispatchEvent(new Event("visibilitychange")); doc.hidden = false; },
    () => browser.dispatchEvent(new Event("pagehide")),
    () => [...timers].find(([, delay]) => delay === 30000)[0](),
    () => {
      const deadline = [...timers].find(([, delay]) => delay === 300000)[0];
      sockets.at(-1).event("speech");
      assert.ok(timers.has(deadline));
      deadline();
      sockets.at(-1).event("next");
    },
    () => tracks.at(-1).onmute(),
    () => sockets.at(-1).onclose({ reason: "demo expired" }),
  ]) {
    start();
    await tick();
    const ws = sockets.at(-1);
    ws.start();
    ws.event("ready");
    end();
    assert.ok(tracks.at(-1).stopped && ws.closed);
    assert.equal(updates.at(-1).status, "off");
    assert.equal(observers.size + timers.size, 0);
  }
  assert.match(updates.at(-1).message, /five-minute/);
  const stop = start();
  stop();
  await tick();
  assert.ok(tracks.at(-1).stopped);
  mediaDevices.getUserMedia = async () => { throw new DOMException("denied", "NotAllowedError"); };
  start();
  await tick();
  assert.match(updates.at(-1).message, /allow the microphone/);
  assert.equal(sockets.length, 7);
});

test("each lighting topic uses its own drawing in the preview and filmstrip", () => {
  const thumbnails = stageTopics.map((_, index) => {
    const html = renderToStaticMarkup(React.createElement(LandingStage, {
      mic: idleMic,
      demo: { index, status: "idle" },
      onChange: () => {},
    }));
    const [preview, ...strip] = html.match(/<svg [^>]*class="sample-art"[^>]*>.*?<\/svg>/gs) ?? [];
    assert.equal(strip.length, stageTopics.length);
    assert.equal(preview, strip[index]);
    assert.doesNotMatch(html, /\.jpg|<image |<img /);
    return preview;
  });
  assert.equal(new Set(thumbnails).size, stageTopics.length);
});

test("the audience scene has an accessible description and a local mascot", () => {
  const scene = renderToStaticMarkup(React.createElement(PresentationScene));
  assert.match(scene, /role="img" aria-label="[^"]*audience/);
  assert.match(scene, /href="\/landing\/pip\.svg"/);
  assert.doesNotMatch(scene, /\.jpg/);
});

test("off-script replies jump by topic, hold an unclear match and return to the main slide", (t) => {
  const html = renderToStaticMarkup(React.createElement(AutomaticFollowingSection));
  assert.match(html, /Main slide 5/);
  assert.match(html, /Saving energy/);
  let state = null;
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(React, "useRef", () => ({ current: null }));
  t.mock.method(React, "useState", (initial) => [initial ?? state, (next) => { state = next; }]);
  const buttons = () => nodes(AutomaticFollowingSection(), (node) => node.type === "button");
  const status = () => text(nodes(AutomaticFollowingSection(), (node) => node.props?.role === "status")[0])
    .replace(/ +/g, " ");
  function click(label) {
    buttons().find((node) => text(node).includes(label)).props.onClick();
    assert.ok(buttons().filter((node) => node.props["aria-pressed"]).length <= 1);
  }
  click("good question");
  assert.match(status(), /Still on slide 5/);
  assert.doesNotMatch(status(), /No match/);
  click("more sun");
  assert.equal(buttons()[0].props["aria-pressed"], true);
  assert.match(status(), /Slide 5 to Slide 2 Daylight/);
  click("lamp");
  assert.match(status(), /Slide 2 to Slide 3 Task lighting/);
  click("good question");
  assert.match(status(), /Still on slide 3. Task lighting/);
  click("Return to main");
  assert.match(status(), /Main slide 5 Saving energy/);
  assert.ok(buttons().every((node) => !node.props["aria-pressed"]));
  click("Show example");
  assert.match(status(), /Slide 5 to Slide 2 Daylight/);
});

test("off-script preview runs only in view and respects reduced motion and manual choices", (t) => {
  const previous = globalThis.window;
  let effect, observe, timer, state = null;
  const motion = { matches: false };
  globalThis.window = {
    matchMedia: () => motion,
    IntersectionObserver: class {
      constructor(callback) { observe = callback; }
      observe() {}
      disconnect() { observe = null; }
    },
    setTimeout(fn) { timer = fn; return 1; },
    clearTimeout() { timer = null; },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  t.mock.method(React, "useEffect", (fn) => { effect = fn; });
  t.mock.method(React, "useRef", () => ({ current: { parentElement: { matches: () => false } } }));
  t.mock.method(React, "useState", (initial) => [initial ?? state, (next) => {
    state = typeof next === "function" ? next(state) : next;
  }]);
  const tree = AutomaticFollowingSection();
  assert.equal(effect(), undefined);
  motion.matches = true;
  const dispose = effect();
  observe([{ intersectionRatio: 1 }]);
  assert.equal(typeof timer, "function");
  observe([{ intersectionRatio: 0 }]);
  assert.equal(timer, null);
  observe([{ intersectionRatio: 1 }]);
  motion.matches = false;
  timer();
  assert.equal(state, null);
  motion.matches = true;
  timer();
  assert.equal(state.slide, 2);
  nodes(tree, (node) => node.type === "button" && text(node).includes("lamp"))[0].props.onClick();
  timer();
  assert.equal(state.slide, 3);
  dispose();
  assert.equal(timer, null);
  assert.equal(observe, null);
  AutomaticFollowingSection();
  assert.equal(effect(), undefined);
});

test("topic choices update the quote and slide together in any order", (t) => {
  t.mock.method(React, "useEffect", () => {});
  let demo = initialDemo;
  const render = () => LandingStage({ mic: idleMic, demo, onChange: (next) => { demo = next; } });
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
    const tree = LandingStage({ mic: idleMic, demo, onChange: (next) => { demo = next; } });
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
    "Slide 2 of 3", "Slide 3 of 3", "PDF", "PPTX", "DOCX", "Coastal cities.pdf", "High tide", "Explain how high tide works.", "shoreline",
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
    assert.equal(visible[0].props["aria-current"], "step");
    const [label] = nodes(step, (node) => node.props?.className === "sr-only");
    const [badge] = nodes(step, (node) => node.props?.className === "how-number");
    assert.equal(text(label), `Step ${index + 1} of ${last + 1}`);
    assert.equal(badge.props["aria-hidden"], "true");
    assert.equal(text(badge), String(index + 1).padStart(2, "0"));
    assert.equal(positions.filter((node) => node.props["data-reached"]).length, index + 1);
    assert.equal(text(nodes(step, (node) => node.type === "h3")[0]), walkthroughTitles[index]);
    assert.ok(text(nodes(step, (node) => node.type === "p")[0]));
  }
});

test("the walkthrough holds each step through small scrolls and releases on reduced motion", (t) => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  let frame, effect, selected = null;
  const browser = Object.assign(new EventTarget(), {
    document: { querySelector: () => ({ offsetHeight: 92 }) },
    innerHeight: 720,
    scrollBy({ top }) { distance += top; },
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
    getBoundingClientRect: () => ({
      top: 186 - distance,
      bottom: 626 - distance + (parseFloat(style.get("--how-travel")) || 0),
    }),
    style: { setProperty: style.set.bind(style), removeProperty: style.delete.bind(style) },
  };
  const refs = [{ current: track }, { current: { offsetHeight: 440 } }, { current: null }];
  let refIndex = 0;
  t.mock.method(React, "useEffect", (fn) => { effect = fn; });
  t.mock.method(React, "useRef", () => refs[refIndex++ % refs.length]);
  t.mock.method(React, "useState", () => [selected, (next) => {
    selected = typeof next === "function" ? next(selected) : next;
  }]);
  HowItWorks();
  const dispose = effect();
  assert.equal(selected, 0);
  assert.equal(style.get("--how-top"), "186px");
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
  const nextStep = () => nodes(HowItWorks(), (node) => node.props?.["aria-label"] === "Next step")[0].props.onClick();
  distance = 3 * stride;
  browser.dispatchEvent(new Event("scroll"));
  frame();
  nextStep();
  nextStep();
  assert.equal(selected, 5);
  assert.equal(distance, 5 * stride);
  distance -= stride;
  browser.dispatchEvent(new Event("scroll"));
  frame();
  assert.equal(selected, 4);
  distance = 0;
  browser.dispatchEvent(new Event("scroll"));
  frame();
  browser.dispatchEvent(new Event("scroll"));
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  assert.equal(frame, undefined);
  assert.equal(style.size, 0);
  assert.equal(selected, 0);
  nextStep();
  nextStep();
  assert.equal(distance, 0);
  browser.dispatchEvent(new Event("resize"));
  assert.equal(selected, 2);
  // A visitor who opened the presenter demo stays there after pinning starts.
  distance = 820;
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  assert.equal(distance, 820 + travel);
  assert.equal(selected, walkthroughTitles.length - 1);
  dispose();
});

test("presenter demo keeps the private cue and thumbnails in sync through hold, stop and replay", (t) => {
  const html = renderToStaticMarkup(React.createElement(PresenterControlsSection));
  assert.match(html, /Your microphone stays off/);
  assert.doesNotMatch(html, /<audio|<video|<input/);
  const state = [];
  let slot;
  t.mock.method(React, "useRef", () => ({ current: null }));
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(React, "useState", (initial) => {
    const key = slot++;
    if (!(key in state)) state[key] = initial;
    return [state[key], (next) => { state[key] = next; }];
  });
  function render() {
    slot = 0;
    return PresenterControlsSection();
  }
  function click(label) {
    const buttons = nodes(render(), (node) => node.type === "button");
    buttons.find((node) => (node.props["aria-label"] ?? text(node)) === label).props.onClick();
  }
  function check(mode, number, cue) {
    const tree = render();
    const active = nodes(tree, (node) => node.props?.["aria-pressed"] === true);
    assert.equal(active.length, 1);
    assert.ok(active[0].props["aria-label"].startsWith("Show slide " + number));
    assert.ok(text(nodes(tree, (node) => node.props?.role === "status")[0]).startsWith(mode + ". Slide " + number));
    assert.ok(text(tree).includes(cue));
  }
  click("Play demo");
  check("Following", 1, "Open with a city");
  click("Hold");
  click("Next sample slide");
  check("On hold", 2, "water reaches its peak");
  click("Resume");
  check("Following", 2, "water reaches its peak");
  click("Stop");
  const group = nodes(render(), (node) => node.props?.role === "group")[0];
  group.props.onKeyDown({ key: "ArrowRight", preventDefault() {} });
  check("Stopped", 3, "harbor changes");
  click("Show slide 2, Tide cycles");
  check("Stopped", 2, "water reaches its peak");
  click("Replay");
  check("Following", 1, "Open with a city");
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
  assert.match(enabled.content, /@keyframes following-deal/);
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
