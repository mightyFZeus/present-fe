import type { ReactNode } from "react";
import { LandingHeader } from "./LandingHeader";
import { LandingFooter } from "./LandingFooter";
import { landingSans } from "./landingFont";
import { LandingMotion } from "./LandingMotion";
import { PublicIntro } from "./PublicIntro";
import "./landing.css";
import "./guides.css";

type ShellProps = {
  page: "support" | "pricing" | "privacy" | "terms";
  children: ReactNode;
};

export function PublicPage({ page, children }: ShellProps) {
  const pricing = page === "pricing";
  const target = pricing ? "pricing-content" : "guide";
  return <div className={`present-landing public-page ${page}-page ${landingSans.variable}`}>
    <a className="landing-skip-link" href={`#${target}`}>Skip to content</a>
    {pricing && <LandingMotion />}
    <div className="landing-navbar"><LandingHeader /></div>
    <main id={target} tabIndex={-1}>{children}</main>
    <LandingFooter compact={!pricing} />
  </div>;
}

export function GuidePage({ page, title, intro, children }: {
  page: "privacy" | "terms";
  title: ReactNode;
  intro: ReactNode;
  children: ReactNode;
}) {
  return <PublicPage page={page}>
    <PublicIntro page={page} title={title}><p>{intro}</p></PublicIntro>
    <div className="landing-paper">{children}</div>
  </PublicPage>;
}

type PolicySection = [id: string, title: string, content: ReactNode];

export function Policy({ sections }: { sections: PolicySection[] }) {
  const links = sections.map(([id, heading]) => <a href={`#${id}`} key={id}>{heading}</a>);
  return <div className="landing-shell guide-layout">
    <nav className="guide-index" aria-label="On this page">
      <h2>On this <em>page.</em></h2>
      {links}
      <details className="guide-mobile">
        <summary>On this page</summary>
        {links}
      </details>
    </nav>
    <article className="guide-copy">
      <p>Last updated <time dateTime="2026-12-28">December 28, 2026</time></p>
      {sections.map(([id, heading, content]) => <section key={id} id={id}>
        <h2>{heading}</h2>
        {content}
      </section>)}
    </article>
  </div>;
}
