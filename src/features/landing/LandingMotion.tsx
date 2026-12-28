"use client";

import { useEffect } from "react";

// Observe the content, leaving section backgrounds, anchors and the pinned hero in place.
const homeTargets = [
  "#main-content .landing-feature-copy", "#main-content .following-demo",
  "#main-content .following-commands", "#main-content .phone-preview",
  "#main-content .presenter-demo", "#main-content .landing-privacy dl",
  "#main-content .landing-how-section > h2", "#main-content .landing-steps > li",
  "#main-content .landing-uses > h2", "#main-content .landing-uses li",
  "#main-content .landing-faq-section > *", "#main-content + footer .landing-closing > *",
].join(", ");

const pricingTargets = [
  ".pricing-page main > section:not(.pricing-plans-section)", ".pricing-plans", ".pricing-page .landing-closing",
].join(", ");

export function LandingMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;
    const home = !!document.getElementById("main-content");
    const entrance = home
      ? { opacity: 0.28, transform: "translateY(22px)" }
      : { opacity: 0.66, transform: "translateY(14px)" };
    const animations = new Map<Element, Animation>();
    const observer = new IntersectionObserver((entries) => {
      // Only stagger items that enter together. Stacked rows get no extra wait.
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (preference.matches || entry.target.matches(":focus-within")) continue;
        // Only reveal near the bottom edge. Don't shift content after a jump or scroll restoration.
        if (home && entry.boundingClientRect.top < window.innerHeight * 0.85) continue;
        const animation = entry.target.animate([
          entrance,
          { opacity: 1, transform: "translateY(0)" },
        ], {
          duration: home ? 540 : 420,
          delay: home ? Math.min(order++, 3) * 55 : 0,
          fill: "backwards",
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        });
        animations.set(entry.target, animation);
        const release = () => animations.delete(entry.target);
        animation.finished.then(release, release);
      }
    }, { rootMargin: home ? "0px 0px 12px" : "0px 0px -4% 0px" });
    document.querySelectorAll(home ? homeTargets : pricingTargets).forEach((element) => observer.observe(element));

    const onFocus = (event: FocusEvent) => {
      if (!(event.target instanceof Node)) return;
      for (const [element, animation] of animations) {
        if (element.contains(event.target)) animation.cancel();
      }
    };
    const cancel = () => {
      animations.forEach((animation) => animation.cancel());
      animations.clear();
    };
    document.addEventListener("focusin", onFocus);
    preference.addEventListener("change", cancel);
    return () => {
      observer.disconnect();
      cancel();
      preference.removeEventListener("change", cancel);
      document.removeEventListener("focusin", onFocus);
    };
  }, []);
  return null;
}
