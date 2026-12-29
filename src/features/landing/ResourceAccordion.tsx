"use client";

import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

type Item = {
  title: string;
  paragraphs: readonly string[];
  href?: string;
};

export function ResourceAccordion({ items, steps = false }: {
  items: Item[];
  steps?: boolean;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(0);

  const selected = useRef<HTMLElement>(null);
  const previous = useRef(active);

  // Keep links to a specific step working on arrival and on browser navigation.
  useEffect(() => {
    if (!steps) return;
    function showTarget() {
      const index = Number(/^#step-(\d+)$/.exec(window.location.hash)?.[1]) - 1;
      if (index >= 0 && index < items.length) setActive(index);
    }
    showTarget();
    window.addEventListener("hashchange", showTarget);
    return () => window.removeEventListener("hashchange", showTarget);
  }, [steps, items.length]);

  // Closing an earlier section can move the new heading behind the sticky header.
  useEffect(() => {
    if (previous.current === active) return;
    previous.current = active;
    const row = selected.current;
    if (!row) return;
    const transitions = row.querySelector(".resource-panel")?.getAnimations() ?? [];
    void Promise.allSettled(transitions.map((motion) => motion.finished)).then(() => {
      if (row !== selected.current) return;
      const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
      const bounds = row.getBoundingClientRect();
      if (bounds.top < top || bounds.top > window.innerHeight - 150) {
        row.scrollIntoView({
          block: "start",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      }
    });
  }, [active]);

  return <div className="resource-accordion">
    {items.map(({ title, paragraphs, href }, index) => {
      const expanded = index === active;
      const panel = `${id}-panel-${index}`;
      return <section key={title} ref={expanded ? selected : null} id={steps ? `step-${index + 1}` : undefined}>
        <h3>
          <button type="button" aria-controls={panel} aria-expanded={expanded}
            onClick={() => setActive(expanded ? null : index)}>
            {steps && <em aria-hidden="true">0{index + 1}</em>}
            <span>{title}</span>
            <ChevronDown size={22} aria-hidden="true" />
          </button>
        </h3>
        <div id={panel} className="resource-panel" inert={!expanded} aria-hidden={!expanded}>
          <div>
            {paragraphs.map((text) => <p key={text}>{text}</p>)}
            {href && <Link href={href} aria-label={`Read the full guide. ${title}`}>
              Read the full guide
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>}
          </div>
        </div>
      </section>;
    })}
  </div>;
}
