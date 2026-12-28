import { landingViewport } from "./landingViewport";

/**
 * Measure the inline demo once per layout. Scrolling only changes its progress,
 * leaving video playback and the browser's native scrolling alone.
 */
export function bindHeroFocus(hero: HTMLElement, slot: HTMLElement) {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const actions = hero.querySelector<HTMLElement>(".landing-hero-actions")!;
  const layout = slot.parentElement!;
  let disposed = false;
  let start = 0;
  let distance = 0;
  let frame = 0;
  let last = -1;

  function paint() {
    frame = 0;
    const fraction = Math.min(1, Math.max(0, (window.scrollY - start) / distance));
    if (fraction === last) return;
    last = fraction;
    const progress = fraction * fraction * (3 - 2 * fraction);
    hero.style.setProperty("--focus", String(progress));
    actions.inert = progress >= 0.34;
  }

  function scroll() {
    if (!frame) frame = window.requestAnimationFrame(paint);
  }

  function reset(keepSpace = false) {
    window.removeEventListener("scroll", scroll);
    window.cancelAnimationFrame(frame);
    frame = distance = 0;
    last = -1;
    actions.inert = false;
    hero.removeAttribute("data-expand");
    if (!keepSpace) hero.style.removeProperty("--travel");
    for (const name of ["focus", "pin", "nav-height", "stage-top", "stage-left", "stage-width", "stage-height"]) {
      hero.style.removeProperty("--" + name);
    }
  }

  function measure() {
    if (disposed) return;
    if (!motion.matches) return reset();
    // Keep the scroll range intact when measuring near the bottom of the page.
    reset(true);
    const { top, height } = landingViewport();
    const width = hero.clientWidth;
    const box = slot.getBoundingClientRect();
    const grid = layout.getBoundingClientRect();
    // Keep the natural layout in short windows or when zoom leaves too little room.
    if (width <= 920 || height < 520 || !box.width || box.height > height) return reset();
    const pin = top + Math.min(0, height - grid.height);
    start = grid.top + window.scrollY - pin;
    distance = Math.min(height * 0.52, 540);
    const lengths = {
      pin,
      travel: distance + Math.min(height * 0.12, 120),
      "nav-height": top,
      "stage-top": grid.top - box.top - pin + top,
      "stage-left": hero.getBoundingClientRect().left - box.left,
      "stage-width": width,
      "stage-height": box.height,
    };
    for (const [key, value] of Object.entries(lengths)) {
      hero.style.setProperty("--" + key, value + "px");
    }
    hero.dataset.expand = "true";
    paint();
    window.addEventListener("scroll", scroll, { passive: true });
  }

  measure();
  if (hero.ownerDocument.fonts?.status === "loading") void hero.ownerDocument.fonts.ready.then(measure);
  window.addEventListener("resize", measure);
  motion.addEventListener("change", measure);
  return {
    focus() {
      if (!distance) return false;
      window.scrollTo({ top: start + distance + 1, behavior: "smooth" });
      return true;
    },
    dispose() {
      disposed = true;
      reset();
      window.removeEventListener("resize", measure);
      motion.removeEventListener("change", measure);
    },
  };
}
