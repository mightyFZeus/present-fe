"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Files, LockKeyhole, Mic, Play } from "lucide-react";
import { bindHeroFocus } from "./heroFocus";

export function LandingHero() {
  const [status, setStatus] = useState<"ready" | "active" | "failed">("ready");
  const player = useRef<HTMLVideoElement>(null);
  const hero = useRef<HTMLElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const focus = useRef<ReturnType<typeof bindHeroFocus> | null>(null);

  useEffect(() => {
    const video = player.current;
    if (!hero.current || !slot.current || !video) return;
    const controller = bindHeroFocus(hero.current, slot.current);
    focus.current = controller;
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && document.pictureInPictureElement !== video) video.pause();
    }) : null;
    observer?.observe(video);
    return () => {
      observer?.disconnect();
      controller.dispose();
    };
  }, []);

  function showDemo() {
    const video = player.current;
    if (!video) return;
    setStatus("active");
    video.focus({ preventScroll: true });
    if (!focus.current?.focus()) {
      video.scrollIntoView({ block: "center", behavior:
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
    if (video.error) video.load();
    void video.play().catch(() => {
      // If the browser blocks scripted playback, its own play button still works.
      if (video.error) setStatus("failed");
    });
  }

  return <section ref={hero} className="landing-hero" aria-labelledby="hero-title">
    <div className="hero-pin">
      <div className="landing-shell hero-layout">
        <div className="landing-hero-copy">
          <h1 id="hero-title">Speak <em>naturally.</em><br />Your slides <em>follow.</em></h1>
          <p className="landing-hero-description">
            Klydie is a voice-controlled presentation app. Explain an idea in your own words and Klydie shows the slide that matches.
          </p>
          <div className="landing-hero-actions">
            <Link href="/login" className="landing-primary-link">
              Start presenting free <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <button type="button" className="landing-secondary-link" onClick={showDemo} aria-controls="slide-demo">
              Watch the demo <Play size={16} fill="currentColor" aria-hidden="true" />
            </button>
            <div className="hero-try">
              <a href="#off-script" onClick={() => player.current?.pause()}>
                <Mic size={17} aria-hidden="true" />Try with your mic
              </a>
              <span>No sign-in needed</span>
            </div>
          </div>
          <div className="landing-hero-note">
            <span><LockKeyhole size={16} aria-hidden="true" />Encrypted document storage</span>
            <span><Files size={16} aria-hidden="true" />PDF, PowerPoint and more</span>
          </div>
        </div>
        <div className="hero-stage-slot" ref={slot}>
          <div className="hero-video">
            <video
              id="slide-demo"
              ref={player}
              aria-label="Sample Noonpot pitch with Klydie’s on-screen transcript"
              controls={status !== "ready"}
              tabIndex={status === "ready" ? -1 : 0}
              playsInline
              preload="none"
              width={2304}
              height={1446}
              poster="/landing/noonpot-poster.webp"
              src="/landing/noonpot-demo.mp4"
              onError={() => setStatus("failed")}
              onPlaying={() => setStatus("active")}
            >
              <track kind="captions" srcLang="en" label="English" src="/landing/noonpot-en.vtt" />
            </video>
            {status === "ready" && <button
              className="hero-video-play"
              type="button"
              aria-label="Play the Noonpot demo"
              aria-controls="slide-demo"
              onClick={showDemo}
            >
              <span><Play size={19} fill="currentColor" aria-hidden="true" /></span>
            </button>}
            {status === "ready" && <span className="hero-preview-caption" aria-hidden="true">
              <AudioLines aria-hidden="true" />Staff pay the kitchen directly for their food.
            </span>}
            {status === "failed" && <p role="alert">
              The demo couldn’t load. <a href="/landing/noonpot-demo.mp4">Open the video directly</a>.
            </p>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
