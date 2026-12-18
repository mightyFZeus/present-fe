"use client";

import { ChevronLeft, ChevronRight, MicOff, NotebookPen, Pause, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CoastalCover, ShoreSlide, TideSlide } from "./WalkthroughArt";

const deck = [
  { title: "Coastal cities", cue: "Open with a city your audience knows.", Art: CoastalCover },
  { title: "Tide cycles", cue: "Point out when the water reaches its peak.", Art: TideSlide },
  { title: "Along the shoreline", cue: "Show how the harbor changes at high tide.", Art: ShoreSlide },
];
const modes = {
  ready: { label: "Ready", action: "Play demo", Icon: Play },
  playing: { label: "Following", action: "Hold", Icon: Pause },
  held: { label: "On hold", action: "Resume", Icon: Play },
  stopped: { label: "Stopped", action: "Replay", Icon: RotateCcw },
};
type Mode = keyof typeof modes;

export function PresenterControlsSection() {
  const preview = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("ready");
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const { label, action, Icon } = modes[mode];
  const { title, cue, Art } = deck[index];
  const canStop = mode === "playing" || mode === "held";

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
        <h2 id="control-title">Your presentation.<br /><em>Your call.</em></h2>
        <p>Select Hold to take a question. Use the thumbnails or arrow keys to change slides, then resume when you’re ready.</p>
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
            <Art />
          </div>
          <div className="presenter-nav">
            <button type="button" aria-label="Previous sample slide" aria-controls="presenter-example"
              aria-disabled={index === 0} onClick={() => navigate(index - 1)}><ChevronLeft /></button>
            {deck.map(({ title, Art }, i) => (
              <button type="button" key={title} aria-controls="presenter-example" aria-pressed={index === i}
                aria-label={`Show slide ${i + 1}, ${title}`} onClick={() => navigate(i)}>
                <Art />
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
          <button type="button" onClick={toggle}>
            <Icon size={16} fill={mode === "stopped" ? "none" : "currentColor"} aria-hidden="true" />{action}
          </button>
          <button type="button" aria-disabled={!canStop} onClick={() => { if (canStop) setMode("stopped"); }}>
            <Square size={14} fill="currentColor" aria-hidden="true" />Stop
          </button>
        </div>
        <p className="presenter-note"><MicOff size={15} aria-hidden="true" />
          {mode === "stopped" ? "Demo ended. You can still change slides." : "Demo only. Your microphone stays off."}
        </p>
      </div>
    </div>
  </section>;
}
