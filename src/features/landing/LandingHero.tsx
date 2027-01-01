"use client";

import { milestone } from "@/features/analytics/analytics";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Play } from "lucide-react";
import { bindHeroFocus } from "./heroFocus";

export function LandingHero() {
  const [status, setStatus] = useState<"ready" | "active" | "failed">("ready");
  const played = useRef(false);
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
            Keep your eyes on the audience. Klydie brings up the slide that matches what you say, even when you go off script.
          </p>
          <div className="landing-hero-actions">
            <a href="/login" className="landing-primary-link">
              Start presenting free <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            <button type="button" className="landing-secondary-link" onClick={showDemo} aria-controls="slide-demo">
              Watch the demo <Play size={16} fill="currentColor" aria-hidden="true" />
            </button>
            <div className="landing-product-hunt">
              <a
                href="https://www.producthunt.com/products/klydie?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-klydie"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Image
                  unoptimized
                  src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1389798&theme=dark&t=1798559461104"
                  alt="Klydie - Speak naturally. Your slides follow. | Product Hunt"
                  width={250}
                  height={54}
                />
              </a>
            </div>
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
              onPlaying={() => {
                setStatus("active");
                if (!played.current) milestone("demo_play");
                played.current = true;
              }}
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
              <AudioLines aria-hidden="true" />One rider drops off all thirty lunches at reception.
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
