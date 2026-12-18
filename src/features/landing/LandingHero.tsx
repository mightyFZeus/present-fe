"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Files, Mic, Play } from "lucide-react";
import { useDemoMicrophone } from "./DemoMicrophone";
import { bindHeroFocus } from "./heroFocus";
import { LandingStage, initialDemo, stageTopics, type Demo } from "./LandingStage";

export function LandingHero() {
  const [demo, setDemo] = useState<Demo>(initialDemo);
  const stage = useRef<HTMLElement>(null);
  const hero = useRef<HTMLElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const focus = useRef<ReturnType<typeof bindHeroFocus> | null>(null);

  useEffect(() => {
    if (!hero.current || !slot.current) return;
    focus.current = bindHeroFocus(hero.current, slot.current);
    return () => focus.current?.dispose();
  }, []);

  function focusStage() {
    if (focus.current?.focus()) return;
    stage.current?.scrollIntoView({ block: "nearest", behavior:
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  const mic = useDemoMicrophone("hero", () => {
    setDemo((current) => ({ ...current, status: "idle" }));
    focusStage();
  }, (target) => {
    if (target === "hold") return;
    setDemo((current) => ({
      index: target === "next" ? (current.index + 1) % stageTopics.length : target - 1,
      status: "idle",
    }));
  });

  function showDemo() {
    mic.stop();
    setDemo({ index: 0, status: "playing" });
    stage.current?.focus({ preventScroll: true });
    focusStage();
  }

  return <section ref={hero} className="landing-hero" aria-labelledby="hero-title">
    <div className="hero-pin">
      <div className="landing-shell hero-layout">
        <div className="landing-hero-copy">
          <h1 id="hero-title">Speak <em>naturally.</em><br />Your slides <em>follow.</em></h1>
          <p className="landing-hero-description">
            Leave the clicker behind. Focus on your audience and explain the idea in your own words.
            Prezntly listens for the topic and brings up the right slide.
          </p>
          <div className="landing-hero-actions">
            <Link href="/login" className="landing-primary-link">
              Start presenting <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <button type="button" className="landing-secondary-link" onClick={showDemo} aria-controls="slide-demo">
              See how it works <Play size={15} fill="currentColor" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="hero-stage-slot" ref={slot}>
          <LandingStage mic={mic} demo={demo} onChange={setDemo} ref={stage} />
        </div>
        <div className="landing-hero-note">
          <span><Mic size={16} />Mic on only when you choose</span>
          <span><Files size={16} />PDF, PowerPoint and more</span>
        </div>
      </div>
    </div>
  </section>;
}
