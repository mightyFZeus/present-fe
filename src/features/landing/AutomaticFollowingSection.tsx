"use client";

import { ArrowRight, AudioLines, Check, CornerUpLeft, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DemoMicButton, DemoMicNotice, useDemoMicrophone } from "./DemoMicrophone";
import { LightingArt } from "./LightingArt";

const slides = {
  2: { title: "Daylight", art: "daylight" },
  3: { title: "Task lighting", art: "lamp" },
  5: { title: "Saving energy", art: "bulb" },
} as const;

const replies = [
  { line: "I’d let in more sun.", slide: 2 },
  { line: "I’d put a lamp by the sofa.", slide: 3 },
  { line: "That’s a good question.", slide: null },
] as const;
type Reply = typeof replies[number];
type Slide = keyof typeof slides;
type Demo = { from: Slide; slide: Slide; reply: Reply | null };
const main = 5;
const firstExample = { from: main, slide: replies[0].slide, reply: replies[0] } as const;

export function AutomaticFollowingSection() {
  const preview = useRef<HTMLElement>(null);
  const [demo, setDemo] = useState<Demo | null>(null);
  const slide = demo?.slide ?? main;
  const current = slides[slide];
  const from = demo?.from ?? main;
  const status = demo?.reply?.slide === null
    ? `No match. Still on slide ${slide}.`
    : slide === main ? "Main slide 5" : `Slide ${slide}`;
  const untouched = demo === null;

  const mic = useDemoMicrophone("replies", (button) => {
    setDemo({ from: main, slide: main, reply: null });
    if (window.matchMedia("(max-width: 760px)").matches) {
      button.scrollIntoView({ block: "center", behavior:
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }, (target) => {
    const reply = replies.find((item) => item.slide === (target === "hold" ? null : target));
    if (!reply) return;
    setDemo((previous) => {
      const from = previous?.slide ?? main;
      return { from, slide: reply.slide ?? from, reply };
    });
  });

  // Show one example in view. A visitor's own choice always takes precedence.
  useEffect(() => {
    if (!untouched || !preview.current || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!motion.matches) return;
    let timer: number;
    const observer = new window.IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.intersectionRatio < 0.6) return;
      timer = window.setTimeout(() => {
        if (motion.matches && !preview.current?.parentElement?.matches(":focus-within")) {
          setDemo((previous) => previous ?? firstExample);
        }
      }, 1600);
    }, { threshold: 0.6 });
    observer.observe(preview.current);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [untouched]);

  function choose(reply: Reply) {
    if (mic.active) mic.stop();
    if (reply !== demo?.reply) setDemo({ from: slide, slide: reply.slide ?? slide, reply });
  }

  return <section id="off-script" className="landing-shell landing-following-section" aria-labelledby="following-title">
    <div className="landing-feature-copy">
      <h2 id="following-title">Go <em>off script.</em></h2>
      <p>You’re on slide 5 when someone asks, <strong>“How would you light this room?”</strong> Say a reply into your mic or tap one to see where it takes you.</p>
      <div className="following-replies" role="group" aria-label="Sample replies">
        {replies.map((reply) => (
          <button type="button" key={reply.line} aria-pressed={demo?.reply === reply}
            aria-controls="following-slide" onClick={() => choose(reply)}>
            <AudioLines size={20} aria-hidden="true" />
            <span>“{reply.line}”</span>
            {demo?.reply === reply
              ? <Check size={18} aria-hidden="true" />
              : <ArrowRight size={18} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="following-mic">
        <DemoMicButton mic={mic} noticeId="reply-mic-notice" />
        <DemoMicNotice mic={mic} noticeId="reply-mic-notice" />
      </div>
    </div>
    <figure className="following-demo" ref={preview} aria-label="Slide matching demo">
      <div className="following-deck" id="following-slide">
        <div className="following-sheet" key={slide}>
          <span>Slide 0{slide}</span>
          <strong>{current.title}<span>.</span></strong>
          <LightingArt subject={current.art} />
          <div className="following-progress" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((page) => <i key={page} data-filled={page <= slide} />)}
          </div>
        </div>
      </div>
      <figcaption>
        <span role="status" aria-atomic="true">
          {from !== slide && slide !== main && <>
            Slide {from} <ArrowRight size={16} aria-hidden="true" />
            <span className="sr-only"> to </span>
          </>}
          {status}
          <span className="sr-only"> {current.title}</span>
        </span>
        <button type="button" aria-controls="following-slide"
          onClick={() => {
            if (mic.active) mic.stop();
            setDemo(slide === main ? firstExample : { from: slide, slide: main, reply: null });
          }}>
          {slide === main
            ? <><Play size={15} fill="currentColor" aria-hidden="true" />Show example</>
            : <><CornerUpLeft size={17} aria-hidden="true" />Return to main</>}
        </button>
      </figcaption>
    </figure>
  </section>;
}
