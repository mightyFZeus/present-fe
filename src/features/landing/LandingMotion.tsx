"use client";

import { useEffect } from "react";

export function LandingMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!("IntersectionObserver" in window)) return;
    const animations = new Set<Animation>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target.matches(".how-art")) {
          entry.target.classList.toggle("how-visible", entry.isIntersecting);
          continue;
        }
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (preference.matches) continue;
        const animation = entry.target.animate([
          { opacity: 0.6, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], {
          duration: 240,
          fill: "backwards",
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        });
        animations.add(animation);
        animation.finished.then(() => animations.delete(animation)).catch(() => {});
      }
    }, { threshold: 0.12 });
    document.querySelectorAll(
      [
        ".present-landing main > section:not(.landing-hero, .pricing-plans-section, .landing-command-section, .landing-how-section)",
        ".landing-closing", ".pricing-plans", ".landing-how-heading", ".how-art",
        ".landing-command-examples", ".landing-command-section .landing-feature-copy",
      ].join(", "),
    ).forEach((element) => observer.observe(element));
    const cancel = () => {
      if (preference.matches) {
        animations.forEach((animation) => animation.cancel());
        animations.clear();
      }
    };
    preference.addEventListener("change", cancel);
    return () => {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
      preference.removeEventListener("change", cancel);
    };
  }, []);
  return null;
}
