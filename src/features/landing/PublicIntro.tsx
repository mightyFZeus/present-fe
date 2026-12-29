import type { ReactNode } from "react";
import { BookOpen, Clock3, LockKeyhole, PenLine } from "lucide-react";

type Page = "resources" | "pricing" | "support" | "privacy" | "terms";

// The waveform frames the illustration without placing lines under the text.
const levels = [4, 9, 5, 13, 21, 11, 28, 40, 19, 31, 52, 74, 38, 54, 35, 19, 46, 68, 42, 28, 51, 59, 39, 24];
const wave = [...levels, ...levels.slice().reverse()]
  .map((height, i) => `M${i * 12 + 8} ${120 - height}v${height * 2}`).join("");

function SlideArtwork({ page }: { page: Exclude<Page, "support"> }) {
  const Badge = { resources: BookOpen, pricing: Clock3, privacy: LockKeyhole, terms: PenLine }[page];
  return <>
    <g transform="rotate(-7 278 120)">
      <rect x="177" y="54" width="195" height="136" rx="15" fill="currentColor" />
      <rect x="171" y="48" width="195" height="136" rx="15" fill="var(--studio-mint)" />
    </g>
    <g transform="rotate(5 290 116)">
      <rect x="198" y="51" width="195" height="136" rx="15" fill="currentColor" />
      <rect x="192" y="45" width="195" height="136" rx="15" fill="var(--studio-cream)" />
      <path d="M215 70h60m-60 14h34" />
      {page === "pricing" ? <g fill="var(--studio-mint)" strokeWidth="4">
        <rect x="219" y="130" width="22" height="29" rx="4" />
        <rect x="255" y="111" width="22" height="48" rx="4" />
        <rect x="291" y="89" width="22" height="70" rx="4" fill="var(--art-teal)" />
        <path d="M213 160h110" />
      </g> : <path d="M215 111h126m-126 18h91m-91 18h64" strokeWidth="4" />}
    </g>
    <g transform="rotate(9 377 157)">
      <circle cx="381" cy="162" r="49" fill="currentColor" />
      <circle cx="376" cy="156" r="49" fill="var(--studio-pale)" />
      <Badge x={344} y={124} size={64} strokeWidth={2.1} />
    </g>
    <path d="M402 31l9 -15m4 28l19 -7" stroke="var(--studio-mint)" />
  </>;
}

function SupportArtwork() {
  return <>
    <g transform="rotate(-8 223 94)">
      <path d="M167 50h119q21 0 21 21v60q0 21 -21 21h-46l-35 28v-28h-38q-21 0 -21 -21V71q0 -21 21 -21" fill="currentColor" transform="translate(5 6)" />
      <path d="M167 50h119q21 0 21 21v60q0 21 -21 21h-46l-35 28v-28h-38q-21 0 -21 -21V71q0 -21 21 -21" fill="var(--studio-cream)" />
      <path d="M184 95v9m17 -19v29m17 -41v53m17 -43v33m17 -25v17" stroke="var(--art-green)" strokeWidth="10" />
    </g>
    <image href="/landing/pip.svg" x="262" y="52" width="185" height="167" transform="rotate(6 354 136)" />
    <path d="M353 33l2 -17m17 20l10 -14m6 22l15 -7" stroke="var(--studio-mint)" />
  </>;
}

export function PublicIntro({ page, title, children }: {
  page: Page;
  title: ReactNode;
  children: ReactNode;
}) {
  return <div className="public-intro" data-page={page}>
    <div className="landing-shell public-intro-layout">
      <h1>{title}</h1>
      <div className="public-intro-body">{children}</div>
      <svg className="public-art" viewBox="0 0 580 240" aria-hidden="true" focusable="false"
        fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <path d={wave} stroke="var(--studio-mint)" strokeWidth="5" className="public-wave" />
        {page === "support" ? <SupportArtwork /> : <SlideArtwork page={page} />}
      </svg>
    </div>
  </div>;
}
