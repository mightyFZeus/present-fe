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
const { LandingBenefits } = load("../src/features/landing/LandingBenefits.tsx");
const { LandingFaq } = load("../src/features/landing/LandingFaq.tsx");
const { bindHeroFocus } = load("../src/features/landing/heroFocus.ts");
const { PresenterControlsSection } = load("../src/features/landing/PresenterControlsSection.tsx");
const { HowItWorks, PrivacySection, UseCasesSection } = load("../src/features/landing/LandingSections.tsx");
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
  assert.deepEqual(sitemap().map(({ url }) => url), [
    "https://klydie.com/", "https://klydie.com/pricing", "https://klydie.com/support",
    "https://klydie.com/privacy", "https://klydie.com/terms", "https://klydie.com/resources",
    ...["founders", "educators", "speakers", "trainers"].map((name) => "https://klydie.com/for/" + name),
    ...["voice-control-powerpoint", "present-without-a-clicker", "phone-as-microphone",
      "automatic-slide-changes", "hands-free-pdf"].map((name) => "https://klydie.com/resources/" + name),
  ]);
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

test("the homepage pins the glass navigation and supports reduced transparency", () => {
  const css = readFileSync(new URL("../src/features/landing/landing.css", import.meta.url), "utf8");
  const nav = cssBlock(css, ".landing-navbar {").content;
  assert.match(nav, /position: sticky/);
  assert.match(nav, /top: 0;/);
  assert.match(nav, /background: var\(--studio-dark\)/);

  const glass = cssBlock(css, "@supports (backdrop-filter: blur(1px))").content;
  const overlay = cssBlock(glass, ".landing-navbar {").content;
  assert.match(overlay, /background: color-mix\([^;]*transparent\)/);
  assert.match(overlay, /backdrop-filter: blur\(/);
  const reduced = cssBlock(css, "@media (prefers-reduced-transparency: reduce)").content;
  assert.match(reduced, /background: var\(--studio-dark\)/);
  assert.match(reduced, /backdrop-filter: none/);

  const root = cssBlock(css, "html:has(.landing-navbar)").content;
  assert.match(root, /overscroll-behavior-y: none/);
  assert.match(root, /scroll-padding-top: /);
  for (const element of ["html", "body"]) {
    const canvas = cssBlock(css, `${element}:has(.landing-navbar)`).content;
    assert.match(canvas, /background-color: var\(--studio-dark\)/);
  }
});

test("mobile navigation starts collapsed and keeps the account link outside the menu", () => {
  const { LandingHeader } = load("../src/features/landing/LandingHeader.tsx");
  for (const workspace of [undefined, "/workspace"]) {
    const html = renderToStaticMarkup(React.createElement(LandingHeader, { workspace }));
    const controls = html.match(/aria-label="Open menu" aria-expanded="false" aria-controls="([^"]+)"/);
    assert.ok(controls);
    const panel = html.indexOf('<div class="landing-links" id="' + controls[1] + '">');
    const account = html.indexOf('class="landing-sign-in"');
    assert.ok(panel > 0 && account > panel);
    for (const href of ["/#how-it-works", "/#features", "/pricing", "/resources", "/support"]) {
      assert.ok(html.slice(panel, account).includes('href="' + href + '"'), href);
    }
    assert.ok(html.includes('href="' + (workspace ?? "/login") + '"'));
    assert.match(html, /<\/div><\/div><a [^>]*class="landing-sign-in"/);
  }
  const css = readFileSync(new URL("../src/features/landing/landing.css", import.meta.url), "utf8");
  const mobile = cssBlock(css, "@media (max-width: 760px)").content;
  assert.match(cssBlock(css, ".landing-menu-toggle {").content, /display: none/);
  assert.match(cssBlock(mobile, ".landing-menu-toggle {").content, /display: grid/);
  assert.match(cssBlock(mobile, "[aria-expanded=false] + .landing-links").content, /display: none/);
  assert.match(cssBlock(mobile, ".resource-menu-panel {").content, /position: static/);
});

test("menu controls close on a link or Escape and restore keyboard focus", (t) => {
  const { NavigationMenu } = load("../src/features/landing/NavigationMenu.tsx");
  let open = false;
  let focused = false;
  t.mock.method(React, "useState", () => [open, value => {
    open = typeof value === "function" ? value(open) : value;
  }]);
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(React, "useId", () => "nav");
  t.mock.method(React, "useRef", () => ({ current: { focus: () => { focused = true; } } }));
  const menu = () => NavigationMenu({ children: "Links" }).props;
  const toggle = () => menu().children[0].props;
  toggle().onClick();
  assert.equal(toggle()["aria-expanded"], true);
  assert.equal(toggle()["aria-label"], "Close menu");
  menu().onClick({ target: { closest: () => null } });
  assert.equal(toggle()["aria-expanded"], true);
  menu().onClick({ target: { closest: selector => selector === "a" } });
  assert.equal(toggle()["aria-expanded"], false);
  toggle().onClick();
  let stopped = false;
  menu().onKeyDown({ key: "Escape", stopPropagation() { stopped = true; } });
  assert.equal(stopped, true);
  assert.equal(focused, true);
  assert.equal(toggle()["aria-expanded"], false);
});

test("the hero keeps the recording and leaves the guest mic in the interactive demo", () => {
  const html = renderToStaticMarkup(React.createElement(LandingHero));
  assert.equal(html.match(/id="slide-demo"/g)?.length, 1);
  assert.equal(html.match(/aria-controls="slide-demo"/g)?.length, 2);
  assert.match(html, /Speak <em>naturally/);
  assert.match(html, /<video [^>]*playsInline=""[^>]*preload="none"/i);
  assert.match(html, /poster="\/landing\/noonpot-poster\.webp"/);
  assert.match(html, /src="\/landing\/noonpot-demo\.mp4"/);
  assert.match(html, /<track kind="captions"[^>]*src="\/landing\/noonpot-en\.vtt"/);
  assert.doesNotMatch(html, /autoPlay|muted|default=""|Fundamentals of Lighting/i);
  assert.match(html, /width="2304" height="1446"/);
  assert.match(html, /on-screen transcript/);
  assert.match(html, /hero-preview-caption.*One rider drops off all thirty lunches at reception/);
  const cover = html.match(/<button class="hero-video-play".*?<\/button>/)?.[0];
  assert.ok(cover);
  assert.match(cover, /aria-label="Play the Noonpot demo"/);
  assert.match(cover, /<svg /);
  assert.equal(cover.replace(/<[^>]+>/g, "").trim(), "");
  assert.match(html, /Start presenting free/);
  assert.match(html, /Watch the demo/);
  assert.doesNotMatch(html, /href="#off-script"|Try with (?:your )?mic|No sign-in needed/);
  assert.doesNotMatch(html, /Encrypted document storage|PDF, PowerPoint and more/);
  const demo = renderToStaticMarkup(React.createElement(AutomaticFollowingSection));
  assert.match(demo, /id="off-script"[^>]*tabIndex="-1"/i);
  assert.match(demo, /Try with mic/);
});

test("the hero links the dark Product Hunt badge to Klydie after the demo button", () => {
  const html = renderToStaticMarkup(React.createElement(LandingHero));
  const badge = html.match(/<a href="https:\/\/www\.producthunt\.com\/products\/klydie\?[^"]*"[^>]*>.*?<\/a>/)?.[0];
  assert.ok(badge && html.indexOf(badge) > html.indexOf("Watch the demo"));
  assert.match(badge, /target="_blank" rel="noopener noreferrer"/);
  assert.match(badge, /featured\.svg\?post_id=1389798&amp;theme=dark/);
  assert.match(badge, /alt="Klydie - Speak naturally\. Your slides follow\. \| Product Hunt"/);
});

test("both hero play buttons start the same player and hand it keyboard focus", (t) => {
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(React, "useRef", () => ({ current: null }));
  const setStatus = t.mock.fn();
  t.mock.method(React, "useState", (initial) => [initial, setStatus]);
  const tree = LandingHero();
  const video = nodes(tree, (node) => node.type === "video")[0];
  const controls = nodes(tree, (node) => node.props?.["aria-controls"] === video.props.id);
  const player = {
    play: t.mock.fn(async () => {}),
    focus: t.mock.fn(),
    scrollIntoView: t.mock.fn(),
  };
  video.props.ref.current = player;
  const previous = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const record = t.mock.method(load("../src/features/analytics/analytics.ts"), "milestone", () => {});
  for (const control of controls) control.props.onClick();
  assert.equal(record.mock.callCount(), 0);
  video.props.onPlaying();
  video.props.onPlaying();
  assert.deepEqual(record.mock.calls.map(call => call.arguments), [["demo_play"]]);
  assert.equal(player.play.mock.callCount(), 2);
  assert.equal(player.focus.mock.callCount(), 2);
  assert.equal(player.scrollIntoView.mock.calls[0].arguments[0].behavior, "instant");
  assert.equal(setStatus.mock.calls.at(-1).arguments[0], "active");
  video.props.onError();
  assert.equal(setStatus.mock.calls.at(-1).arguments[0], "failed");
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
  hero.clientWidth = 390;
  browser.dispatchEvent(new Event("resize"));
  assert.equal(style.size, 0);
  assert.equal(controller.focus(), false);
  hero.clientWidth = 1280;
  browser.dispatchEvent(new Event("resize"));
  assert.equal(controller.focus(), true);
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
  const html = renderToStaticMarkup(React.createElement(AutomaticFollowingSection));
  assert.match(html, /Try with mic/);
  assert.match(html, />Voice demo</);
  assert.doesNotMatch(html, /ElevenLabs/);
  assert.doesNotMatch(html, /Stop mic|Listening/);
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

test("Try it yourself applies one-based guest actions to the correct sample slides", async (t) => {
  const { sockets, tick, doc } = demoBrowser(t);
  const pause = t.mock.fn();
  doc.querySelector = (selector) => selector === "video#slide-demo" ? { pause } : null;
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
  const replies = await activate(AutomaticFollowingSection());
  assert.equal(pause.mock.callCount(), 1);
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
  assert.match(updates.at(-1).message, /voice demo has ended.*slide buttons/);
  assert.doesNotMatch(updates.at(-1).message, /(?:five|5)[ -]minute/i);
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

test("the microphone FAQ distinguishes the demo from saved presentation transcripts", () => {
  const html = renderToStaticMarkup(React.createElement(LandingFaq));
  assert.match(html, /Try with mic.*allow access.*Stop mic or scroll away/);
  assert.match(html, /don’t save demo audio or transcripts.*saves a transcript while following/);
  assert.match(html, /Hold pauses listening.*Stop ends the session/);
  assert.doesNotMatch(html, /ElevenLabs|(?:five|5)[ -]minute/i);
});

test("the phone preview explains pairing without opening a device or using the room photograph", () => {
  const html = renderToStaticMarkup(React.createElement(LandingBenefits));
  assert.match(html, /role="img"[^>]*aria-label="[^"]*phone screen/);
  assert.match(html, /Turn your phone <em>into a microphone\.<\/em>/);
  assert.match(html, /Klydie changes slides as you speak.*no app to install/);
  assert.match(html, /Scan the QR code.*Use phone as microphone.*tap “Connect phone/);
  assert.match(html, /Compare the four digits.*Approve phone.*only if both screens show the same code/);
  assert.match(html, /Enable microphone.*direct connection.*start, pause, resume or stop following from your phone/);
  assert.match(html, /Keep the Klydie tab open and your phone unlocked/);
  assert.doesNotMatch(html, /presentation-room|<audio|<video/);
  assert.equal(html.match(/aria-controls="pairing-preview"/g)?.length, 3);
  assert.match(html, /Scan to connect/);
});

test("phone walkthrough advances the illustrated devices together without pairing", (t) => {
  let step = 0;
  const previous = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  t.mock.method(React, "useState", () => [step, (next) => { step = next; }]);
  for (const [index, expected] of [
    /Scan to connect.*Connect phone/,
    /48 26.*Approve phone.*48 26.*Waiting for approval/,
    /Following.*Phone mic on/,
  ].entries()) {
    const controls = nodes(LandingBenefits(), (node) => node.type === "button");
    controls[index].props.onClick();
    const html = renderToStaticMarkup(LandingBenefits());
    assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
    assert.match(html.slice(html.indexOf('id="pairing-preview"')), expected);
  }
});

test("off-script replies jump by topic, hold an unclear match and return to the main slide", (t) => {
  const html = renderToStaticMarkup(React.createElement(AutomaticFollowingSection));
  assert.match(html, /Main slide 5/);
  assert.match(html, /lamp by the sofa/);
  assert.match(html, /In your own presentation,.*Go to slide three.*Next slide/);
  assert.match(html, /src="\/landing\/arches.jpg"/);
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
  assert.match(status(), /Still on slide 3. Task lighting. No new topic/);
  assert.equal(nodes(AutomaticFollowingSection(), (node) => node.props?.["data-current"] === true).length, 1);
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
  const scrolls = [];
  t.mock.method(React, "useRef", () => ({ current: {
    parentElement: { matches: () => false },
    scrollIntoView(options) { scrolls.push(options); },
  } }));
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
  assert.deepEqual(scrolls, []);
  globalThis.window.matchMedia = (query) => ({ matches: !query.includes("no-preference") });
  nodes(tree, (node) => node.type === "button" && text(node).includes("lamp"))[0].props.onClick();
  assert.deepEqual(scrolls, [{ block: "nearest", behavior: "instant" }]);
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

test("all three setup steps are readable without scrolling through a carousel", () => {
  const html = renderToStaticMarkup(React.createElement(HowItWorks));
  assert.equal(html.match(/<li>/g).length, 3);
  assert.match(html, /Upload your document.*30 MB and 50 pages or slides.*Start following.*Speak in your own words/);
  assert.doesNotMatch(html, /<button|<input|<audio|<video|hidden=""/);
});

test("the public page distinguishes access to personal documents from shared uploads", () => {
  const html = renderToStaticMarkup(React.createElement(PrivacySection));
  assert.match(html, /encrypts your documents in storage/);
  assert.match(html, /Personal workspace.*Only you.*Sign in/);
  assert.match(html, /Shared workspace.*Active members can preview new uploads.*assignments/);
  assert.doesNotMatch(html, /end.to.end/i);
  const examples = renderToStaticMarkup(React.createElement(UseCasesSection));
  assert.match(examples, /Business pitches.*Teaching.*Conferences.*Training/);
});

test("presenter demo resumes on the selected slide and replays from the start after ending", (t) => {
  const html = renderToStaticMarkup(React.createElement(PresenterControlsSection));
  assert.doesNotMatch(html, /Your microphone stays off|Demo only|End demo/);
  assert.match(html, /reading-light\.svg/);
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
  check("Following", 1, "Ask how the room feels");
  click("Pause");
  click("Next sample slide");
  check("Paused", 2, "where the sunlight falls");
  click("Resume");
  check("Following", 2, "where the sunlight falls");
  click("End demo");
  assert.ok(!text(render()).includes("End demo"));
  const group = nodes(render(), (node) => node.props?.role === "group")[0];
  group.props.onKeyDown({ key: "ArrowRight", preventDefault() {} });
  check("Demo ended", 3, "reading lamp");
  click("Show slide 2, Daylight");
  check("Demo ended", 2, "where the sunlight falls");
  click("Replay");
  check("Following", 1, "Ask how the room feels");
});

test("section entrances stagger a row and skip content already in view", (t) => {
  const { LandingMotion } = load("../src/features/landing/LandingMotion.tsx");
  const preference = Object.assign(new EventTarget(), { matches: false });
  const delays = [];
  const observed = new Set();
  let effect, notify;
  class Target extends EventTarget {
    matches() { return false; }
    contains(target) { return target === this; }
    animate(_, { delay }) {
      delays.push(delay);
      return { finished: new Promise(() => {}), cancel: () => { this.cancelled = true; } };
    }
  }
  class Observer {
    constructor(callback) { notify = callback; }
    observe(target) { observed.add(target); }
    unobserve(target) { observed.delete(target); }
    disconnect() { observed.clear(); }
  }
  const row = [new Target(), new Target(), new Target()];
  const jump = new Target();
  const next = new Target();
  const doc = Object.assign(new Target(), {
    getElementById: (id) => id === "main-content",
    querySelectorAll: () => [...row, jump, next],
  });
  const browser = { matchMedia: () => preference, innerHeight: 800, IntersectionObserver: Observer };
  const globals = { window: browser, document: doc, IntersectionObserver: Observer, Element: Target, Node: Target };
  for (const [name, value] of Object.entries(globals)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else delete globalThis[name];
    });
  }
  t.mock.method(React, "useEffect", (fn) => { effect = fn; });
  LandingMotion();
  const dispose = effect();
  const entry = (target, top) => ({ target, isIntersecting: true, boundingClientRect: { top } });
  notify([entry(jump, 120), ...row.map((target) => entry(target, 790))]);
  assert.deepEqual(delays, [0, 55, 110]);
  assert.deepEqual([...observed], [next]);
  const focus = new Event("focusin");
  Object.defineProperty(focus, "target", { value: row[1] });
  doc.dispatchEvent(focus);
  assert.equal(row[1].cancelled, true);
  assert.ok(!row[2].cancelled);
  preference.matches = true;
  preference.dispatchEvent(new Event("change"));
  assert.ok(row.every((target) => target.cancelled));
  notify([entry(next, 790)]);
  assert.equal(delays.length, 3);
  dispose();
  assert.equal(observed.size, 0);
});

test("motion is scoped, progressive and removable for reduced motion", () => {
  const css = readFileSync(new URL("../src/features/landing/landing.css", import.meta.url), "utf8");
  const enabled = cssBlock(css, "@media (prefers-reduced-motion: no-preference)");
  const reduced = cssBlock(css, "@media (prefers-reduced-motion: reduce)");
  assert.match(enabled.content, /\.following-deck \.lighting-slide, \.presenter-page/);
  assert.match(enabled.content, /\.present-landing \.landing-stage-slide/);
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
