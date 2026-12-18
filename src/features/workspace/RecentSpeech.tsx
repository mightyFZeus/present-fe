"use client";

import { useEffect, useRef } from "react";
import { useAppSelector } from "@/store/hooks";

export function RecentSpeech({ presentation = false }: { presentation?: boolean }) {
  const { segments, interim } = useAppSelector((state) => state.live);
  const overlay = useRef<HTMLDivElement>(null);
  const latest = interim || segments.at(-1)?.text;
  const followLatest = useRef(true);

  useEffect(() => {
    const panel = overlay.current;
    if (panel && (presentation || followLatest.current)) panel.scrollTop = panel.scrollHeight;
  }, [latest, presentation, segments]);

  if (presentation) {
    return latest ? (
      <div className="presentation-transcript" ref={overlay} role="region" aria-label="Live transcript" aria-live="off">
        <p>{latest}</p>
      </div>
    ) : null;
  }

  return (
    <section className="speech-panel" aria-labelledby="speech-title">
      <h2 id="speech-title">Recent speech</h2>
      <div className="speech-content" aria-live="off" ref={overlay}
        onScroll={({ currentTarget: panel }) => {
          followLatest.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight <= 8;
        }}>
        {segments.length || interim ? (
          <p>{segments.map((item) => item.text).join(" ")} {interim && <span className="interim">{interim}</span>}</p>
        ) : <p className="muted">Your recent words appear here when following starts.</p>}
      </div>
    </section>
  );
}
