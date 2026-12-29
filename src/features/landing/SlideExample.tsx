"use client";

import { useState } from "react";
import { AudioLines, Check, CloudRain, LampDesk, MessagesSquare, Sun, UsersRound } from "lucide-react";
import type { Audience } from "./resourceContent";

const illustrations = {
  sun: Sun,
  cloud: CloudRain,
  pairs: UsersRound,
  discussion: MessagesSquare,
  lamp: LampDesk,
};

function Diagram({ art }: { art: Audience["slides"][number]["art"] }) {
  if (art === "growth" || art === "retention" || art === "window") {
    return <svg viewBox="0 0 120 120" fill="currentColor" aria-hidden="true">
      {art === "growth" && <>
        <rect x="17" y="60" width="36" height="46" rx="4" opacity=".45" />
        <rect x="65" y="14" width="36" height="92" rx="4" />
      </>}
      {art === "retention" && <g fill="none" stroke="currentColor" strokeWidth="22">
        <circle cx="60" cy="60" r="44" opacity=".2" />
        <circle cx="60" cy="60" r="44" pathLength="100" strokeDasharray="75 25" transform="rotate(-90 60 60)" />
      </g>}
      {art === "window" && <path d="M18 110V51a42 42 0 0 1 84 0v59zM60 9v101M18 56h84"
        fill="none" stroke="currentColor" strokeWidth="6" />}
    </svg>;
  }
  const Icon = illustrations[art];
  return <Icon strokeWidth={1.3} aria-hidden="true" />;
}

export function SlideExample({ name, slides }: { name: string; slides: Audience["slides"] }) {
  const [selected, setSelected] = useState(0);
  const slide = slides[selected];
  return <div className="slide-example">
    <div className="example-frame" aria-live="polite" aria-atomic="true">
      <span>{name}</span><span>Slide 0{slide.page}</span>
      <div key={slide.page}><strong>{slide.title}</strong><p>{slide.point}</p></div>
      <Diagram key={slide.art} art={slide.art} />
    </div>
    <fieldset>
      <legend>Select a sentence to see its matching slide.</legend>
      {slides.map(({ line }, index) => <button key={line} type="button"
        aria-pressed={selected === index} onClick={() => setSelected(index)}>
        <AudioLines size={19} aria-hidden="true" /><span>“{line}”</span>
        {selected === index && <Check size={18} aria-hidden="true" />}
      </button>)}
    </fieldset>
  </div>;
}
