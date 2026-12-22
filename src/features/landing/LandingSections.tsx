"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { landingViewport } from "./landingViewport";
import {
  CommandArt, ControlsArt, FollowArt, MicrophoneArt, PreviewArt, TranscriptArt, UploadArt,
} from "./WalkthroughArt";

const steps = [
  {
    title: "Upload your presentation",
    detail: "Choose a file of up to 30 MB and 50 pages from your device.",
    art: <UploadArt />,
  },
  {
    title: "Preview your slides",
    detail: "Klydie reads each page. When the deck is ready, open it to review the slides and your cues.",
    art: <PreviewArt />,
  },
  {
    title: "Choose your microphone",
    detail: "Use your computer’s mic or choose “Use phone as microphone”. Scan the QR code, confirm the matching number and enable the phone mic.",
    art: <MicrophoneArt />,
  },
  {
    title: "Start following",
    detail: "Select “Start following” and allow mic access if asked. Talk about the shoreline in your own words. Klydie brings up the matching slide.",
    art: <FollowArt />,
  },
  {
    title: "Use voice commands",
    detail: "Say “Go to slide two” or “Go to the slide about high tide.” Both take you to the same slide in this deck.",
    art: <CommandArt />,
  },
  {
    title: "Pause for questions",
    detail: "Select “Hold” to turn off your mic. You can still change slides with the arrow keys. Choose “Resume following” when you’re ready.",
    art: <ControlsArt />,
  },
  {
    title: "Review your transcript",
    detail: "After you stop following, open Session transcripts in your own workspace. Read the transcript there or download it as a text file.",
    art: <TranscriptArt />,
  },
];

export function HowItWorks() {
  const track = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pinned = useRef<{ top: number; stride: number } | null>(null);
  const [selected, select] = useState<number | null>(null);

  useEffect(() => {
    const container = track.current!;
    const panel = panelRef.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    let lastStep = -1;

    function updateStep() {
      frame = 0;
      if (!pinned.current) return;
      const { top, stride } = pinned.current;
      const distance = top - container.getBoundingClientRect().top;
      const step = Math.max(0, Math.min(steps.length - 1, Math.round(distance / stride)));
      if (lastStep === step) return;
      lastStep = step;
      select(step);
    }

    function followScroll() {
      if (!frame) frame = window.requestAnimationFrame(updateStep);
    }

    function stopFollowing() {
      window.removeEventListener("scroll", followScroll);
      window.cancelAnimationFrame(frame);
      frame = 0;
    }

    function layout() {
      stopFollowing();
      const bottom = container.getBoundingClientRect().bottom;
      const viewport = landingViewport();
      const gap = Math.min(160, (viewport.height - panel.offsetHeight) / 2);
      if (!motion.matches || gap < 24) {
        container.style.removeProperty("--how-top");
        container.style.removeProperty("--how-travel");
        select((current) => current ?? 0);
        pinned.current = null;
        lastStep = -1;
      } else {
        // Pin between step centers, leaving time to read the first and last steps.
        const top = viewport.top + gap;
        const stride = Math.min(window.innerHeight * 0.6, 495);
        pinned.current = { top, stride };
        container.style.setProperty("--how-travel", stride * (steps.length - 1) + "px");
        container.style.setProperty("--how-top", top + "px");
        window.addEventListener("scroll", followScroll, { passive: true });
      }
      // Preserve deep links below the walkthrough when its scroll space changes.
      if (bottom <= 0) {
        const shift = container.getBoundingClientRect().bottom - bottom;
        if (shift) window.scrollBy({ top: shift, behavior: "instant" });
      }
      updateStep();
    }

    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(layout);
    resize?.observe(panel);
    layout();
    window.addEventListener("resize", layout);
    motion.addEventListener("change", layout);
    return () => {
      resize?.disconnect();
      window.removeEventListener("resize", layout);
      stopFollowing();
      motion.removeEventListener("change", layout);
    };
  }, []);

  const active = selected ?? 0;
  function moveTo(index: number) {
    if (index < 0 || index >= steps.length) return;
    // Keep the next wheel or touch gesture on the same step as the arrows.
    if (pinned.current && track.current) {
      const { top, stride } = pinned.current;
      const delta = track.current.getBoundingClientRect().top - top + index * stride;
      window.scrollBy({ top: delta, behavior: "instant" });
    }
    select(index);
  }

  return <section id="how-it-works" className="landing-shell landing-how-section" aria-labelledby="how-title">
    <div className="landing-how-heading">
      <h2 id="how-title">From file to <em>first slide.</em></h2>
      <p>Follow a sample deck from upload to transcript. Your mic stays off in this demo.</p>
    </div>
    <div className="how-track" ref={track}>
      <div className="how-panel" ref={panelRef}>
        <ol className="landing-steps" id="how-steps" aria-live="polite" aria-atomic="true">
          {steps.map(({ title, detail, art }, index) => (
            <li key={title} data-active={active === index} data-depth={index > active ? "next" : active - index}
              aria-current={active === index ? "step" : undefined}
              aria-hidden={selected !== null && active !== index}>
              <div className="how-art" aria-hidden="true">{art}</div>
              <div className="how-step">
                <span className="sr-only">Step {index + 1} of {steps.length}</span>
                <span className="how-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="how-controls" role="group" aria-label="Walkthrough steps">
          <button type="button" aria-label="Previous step" aria-controls="how-steps"
            aria-disabled={active === 0} onClick={() => moveTo(active - 1)}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next step" aria-controls="how-steps"
            aria-disabled={active === steps.length - 1} onClick={() => moveTo(active + 1)}>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
          <div className="how-progress-steps" aria-hidden="true">
            {steps.map(({ title }, index) => <i key={title} data-current={index === active} data-reached={index <= active} />)}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
