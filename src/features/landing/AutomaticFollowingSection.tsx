"use client";

import { ArrowRight, AudioLines, Check, CornerUpLeft, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DemoMicButton, DemoMicNotice, useDemoMicrophone } from "./DemoMicrophone";
import { LightingSlide, lightingTitle } from "./LightingSlide";

const replies = [
  { line: "I’d let in more sun.", slide: 2 },
  { line: "I’d put a lamp by the sofa.", slide: 3 },
  { line: "That’s a good question.", slide: null },
] as const;
type Reply = typeof replies[number];
type Slide = 2 | 3 | 5;
type Demo = { from: Slide; slide: Slide; reply: Reply | null; voice?: boolean };
const main = 5;
const firstExample = { from: main, slide: replies[0].slide, reply: replies[0] } as const;

export function AutomaticFollowingSection() {
  const preview = useRef<HTMLElement>(null);
  const [demo, setDemo] = useState<Demo | null>(null);
  const slide = demo?.slide ?? main;
  const from = demo?.from ?? main;
  const status = demo?.reply?.slide === null
    ? `Still on slide ${slide}.`
    : slide === main ? "Main slide 5" : `Slide ${slide}`;
  const untouched = demo === null;
  const match = !demo?.reply ? "Starting slide"
    : demo.reply.slide === null ? "No new topic" : "Topic matched";

  const mic = useDemoMicrophone("replies", (button) => {
    document.querySelector<HTMLVideoElement>("video#slide-demo")?.pause();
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
      return { from, slide: reply.slide ?? from, reply, voice: true };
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
    if (demo?.voice || reply !== demo?.reply) setDemo({ from: slide, slide: reply.slide ?? slide, reply });
    if (preview.current && window.matchMedia("(max-width: 760px)").matches) {
      preview.current.scrollIntoView({
        block: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  }

  return <section id="off-script" className="landing-shell landing-following-section"
    tabIndex={-1} aria-labelledby="following-title">
    <div className="landing-feature-copy">
      <h2 id="following-title">Try it <em>yourself.</em></h2>
      <p>How would you light a room? Choose a reply or turn on your mic and say it. Watch which slide Klydie picks.</p>
      <div className="following-replies" role="group" aria-label="Sample replies">
        {replies.map((reply) => (
          <button type="button" key={reply.line} aria-pressed={demo?.reply === reply}
            aria-controls="following-slide" onClick={() => choose(reply)}>
            <AudioLines size={18} aria-hidden="true" />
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
      <div className="match-preview">
        <AudioLines size={18} aria-hidden="true" />
        <span>{!demo?.reply ? "How would you light a room?"
          : demo.voice ? "Voice demo" : `“${demo.reply.line}”`}</span>
        <span>{match}</span>
      </div>
      <div className="following-deck" id="following-slide">
        <LightingSlide key={slide} page={slide} />
      </div>
      <div className="match-slides" aria-hidden="true">
        {([2, 3, 5] as const).map((page) => <span key={page} data-current={slide === page}>
          <span>0{page}</span> {lightingTitle(page)}
        </span>)}
      </div>
      <figcaption>
        <span role="status" aria-atomic="true">
          {from !== slide && slide !== main && <>
            Slide {from} <ArrowRight size={16} aria-hidden="true" />
            <span className="sr-only"> to </span>
          </>}
          {status}
          <span className="sr-only"> {lightingTitle(slide)}. {match}.</span>
        </span>
        <button type="button" aria-controls="following-slide"
          onClick={() => {
            if (mic.active) mic.stop();
            setDemo(slide === main ? firstExample : { from: slide, slide: main, reply: null });
          }}>
          {slide === main
            ? <><Play size={16} fill="currentColor" aria-hidden="true" />Show example</>
            : <><CornerUpLeft size={16} aria-hidden="true" />Return to main</>}
        </button>
      </figcaption>
    </figure>
    <p className="following-commands">
      In your own presentation, you can also say <strong>“Go to slide three”</strong> or <strong>“Next slide.”</strong>
    </p>
  </section>;
}
