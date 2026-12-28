"use client";

import { ChevronLeft, ChevronRight, NotebookPen, Pause, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LightingSlide, lightingTitle } from "./LightingSlide";

const deck = [
  { page: 1, cue: "Ask how the room feels when the lights change." },
  { page: 2, cue: "Point out where the sunlight falls." },
  { page: 3, cue: "Explain why a reading lamp belongs by the sofa." },
] as const;
const modes = {
  ready: { label: "Ready", action: "Play demo", Icon: Play },
  playing: { label: "Following", action: "Pause", Icon: Pause },
  held: { label: "Paused", action: "Resume", Icon: Play },
  stopped: { label: "Demo ended", action: "Replay", Icon: RotateCcw },
};
type Mode = keyof typeof modes;

export function PresenterControlsSection() {
  const preview = useRef<HTMLDivElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<Mode>("ready");
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const { label, action, Icon } = modes[mode];
  const { page, cue } = deck[index];
  const title = lightingTitle(page);
  const canEnd = mode === "playing" || mode === "held";

  // The sample advances once through the deck. It never opens a microphone.
  useEffect(() => {
    if (!preview.current || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new window.IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.intersectionRatio >= 0.5 && !motion.matches) {
        setMode((current) => current === "ready" ? "playing" : current);
      }
    }, { threshold: [0, 0.5] });
    const hold = () => {
      if (motion.matches) setMode((current) => current === "playing" ? "held" : current);
    };
    motion.addEventListener("change", hold);
    observer.observe(preview.current);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", hold);
    };
  }, []);

  useEffect(() => {
    if (mode !== "playing" || !visible) return;
    const timer = window.setTimeout(() => {
      if (index === deck.length - 1) setMode("stopped");
      else setIndex(index + 1);
    }, 5600);
    return () => window.clearTimeout(timer);
  }, [index, mode, visible]);

  function toggle() {
    if (mode === "stopped") setIndex(0);
    setMode(mode === "playing" ? "held" : "playing");
  }

  function navigate(to: number) {
    if (to < 0 || to >= deck.length) return;
    setIndex(to);
    if (mode === "ready") setMode("held");
  }

  return <section id="stay-in-control" className="landing-control-section" aria-labelledby="control-title">
    <div className="landing-shell landing-control-layout">
      <div className="landing-feature-copy">
        <h2 id="control-title">Stay in <em>control.</em></h2>
        <p>Pause to take a question. Use the thumbnails or arrow keys to find a slide, then resume from there.</p>
        <div className="presenter-cue">
          <span><NotebookPen size={17} aria-hidden="true" />Private cue</span>
          <p key={index}>{cue}</p>
        </div>
      </div>
      <div ref={preview} className="presenter-demo" data-mode={mode} role="group"
        aria-label="Presenter demo" onKeyDown={(event) => {
          if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          navigate(index + (event.key === "ArrowLeft" ? -1 : 1));
        }}>
        <div className="presenter-screen">
          <div className="presenter-page" id="presenter-example" key={index}
            role="img" aria-label={`Slide ${index + 1} of ${deck.length}. ${title}`}>
            <LightingSlide page={page} />
          </div>
          <div className="presenter-nav">
            <button type="button" aria-label="Previous sample slide" aria-controls="presenter-example"
              aria-disabled={index === 0} onClick={() => navigate(index - 1)}><ChevronLeft /></button>
            {deck.map(({ page }, i) => (
              <button type="button" key={page} aria-controls="presenter-example" aria-pressed={index === i}
                aria-label={`Show slide ${i + 1}, ${lightingTitle(page)}`} onClick={() => navigate(i)}>
                <LightingSlide page={page} />
              </button>
            ))}
            <button type="button" aria-label="Next sample slide" aria-controls="presenter-example"
              aria-disabled={index === deck.length - 1} onClick={() => navigate(index + 1)}><ChevronRight /></button>
          </div>
        </div>
        <div className="presenter-toolbar">
          <span role="status" aria-atomic="true">
            <span className="presenter-meter" key={index} aria-hidden="true">
              {[10, 17, 24, 14, 19, 9].map((height) => <i key={height} style={{ height }} />)}
            </span>
            {label}
            <span className="sr-only">. Slide {index + 1} of {deck.length}. {title}.</span>
          </span>
          <button ref={playButton} type="button" onClick={toggle}>
            <Icon size={16} fill={mode === "stopped" ? "none" : "currentColor"} aria-hidden="true" />{action}
          </button>
          {canEnd && <button type="button" onClick={() => {
            setMode("stopped");
            playButton.current?.focus({ preventScroll: true });
          }}>
            <Square size={14} fill="currentColor" aria-hidden="true" />End demo
          </button>}
        </div>
      </div>
    </div>
  </section>;
}
