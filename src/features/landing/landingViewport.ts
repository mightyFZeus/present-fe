/** Visible area below the homepage's single- or double-row navigation. */
export function landingViewport() {
  const top = window.document.querySelector<HTMLElement>(".landing-navbar")?.offsetHeight ?? 0;
  return { top, height: window.innerHeight - top };
}
