import type { ReactNode } from "react";
import { LandingHeader } from "./LandingHeader";
import { LandingFooter } from "./LandingFooter";
import { landingSans } from "./landingFont";
import { LandingMotion } from "./LandingMotion";
import { PublicIntro } from "./PublicIntro";
import "./landing.css";
import "./guides.css";

type ShellProps = {
  page: "resources" | "audience" | "support" | "pricing" | "privacy" | "terms";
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

export function GuidePage({ page, title, children }: {
  page: "privacy" | "terms";
  title: ReactNode;
  children: ReactNode;
}) {
  return <PublicPage page={page}>
    <PublicIntro page={page} title={title}>
      <p>Effective <time dateTime="2027-01-01">1 January 2027</time></p>
    </PublicIntro>
    <div className="landing-paper">{children}</div>
  </PublicPage>;
}

export function PolicyTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return <table>
    <thead>
      <tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr>
    </thead>
    <tbody>
      {rows.map(([label, ...cells]) => <tr key={label}>
        <th scope="row">{label}</th>
        {cells.map((cell, i) => <td key={columns[i + 1]} data-label={columns[i + 1]}>{cell}</td>)}
      </tr>)}
    </tbody>
  </table>;
}

type PolicySection = [id: string, title: string, content: ReactNode];

export function Policy({ sections }: { sections: PolicySection[] }) {
  const links = sections.map(([id, heading], index) =>
    <a href={`#${id}`} key={id}><span>{index + 1}.</span> {heading}</a>
  );
  return <div className="landing-shell guide-layout">
    <nav className="guide-index policy-index" aria-label="On this page">
      <h2>On this <em>page.</em></h2>
      {links}
      <details className="guide-mobile">
        <summary>On this page</summary>
        {links}
      </details>
    </nav>
    <article className="guide-copy">
      {sections.map(([id, heading, content], index) => <section key={id} id={id}>
        <h2>{index + 1}. {heading}</h2>
        {content}
      </section>)}
    </article>
  </div>;
}
