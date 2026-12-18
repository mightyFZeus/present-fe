// Draw each example once for both the large slide and its thumbnail.
function Facade() {
  return <>
    <circle cx="181" cy="84" r="53" fill="var(--art-teal)" />
    <path d="M44 162V96l84-35v101" fill="var(--studio-mint)" />
    <path d="M63 100v35m23-45v42m22-51v42" fill="none" />
    <path d="M26 143L186 93v163H26Z" fill="var(--studio-cream)" />
    <path d="M186 93l60 41v122h-60z" fill="var(--studio-mint)" />
    {[48, 96, 144].map((x) => (
      <path key={x} d={`M${x} 256v-68a14 14 0 0 1 28 0v68Z`} fill="var(--art-teal)" />
    ))}
    <path d="M207 153v28m18-14v28M14 256h246" fill="none" />
  </>;
}

function Daylight() {
  return <>
    <path d="M37 242V133a99 99 0 0 1 198 0v109Z" fill="var(--studio-cream)" />
    <path d="M57 226v-93a79 79 0 0 1 158 0v93Z" fill="var(--studio-pale)" />
    <circle cx="171" cy="105" r="23" fill="var(--studio-cream)" />
    <path d="M57 156q46-7 88 34l70-23v59H57Z" fill="var(--studio-mint)" />
    <path d="M86 226q54-65 129-73v73Z" fill="var(--art-teal)" />
    <path d="M136 55v169M57 135h158" fill="none" />
    <rect x="21" y="232" width="230" height="26" rx="10" fill="var(--studio-mint)" />
  </>;
}

function TaskLamp() {
  return <>
    <path d="M81 245l-37-114q-2-6 4-11L145 53l12 19-87 64 35 109Z" fill="var(--studio-mint)" />
    <circle cx="56" cy="130" r="19" fill="var(--studio-cream)" />
    <circle cx="56" cy="130" r="5" stroke="none" />
    <path d="M26 259v-6q0-22 22-22h78q22 0 22 22v6Z" fill="var(--art-teal)" />
    <g transform="rotate(-27 173 100)">
      <rect x="156" y="23" width="34" height="36" rx="12" fill="var(--studio-mint)" />
      <circle cx="173" cy="128" r="30" fill="var(--studio-cream)" />
      <path d="M113 124l17-54q7-22 27-22h32q20 0 27 22l17 54Z" fill="var(--art-teal)" />
      <path d="M153 69q-7 0-11 13l-5 17" stroke="var(--studio-cream)" strokeWidth="8" fill="none" />
      <rect x="103" y="113" width="140" height="22" rx="11" fill="var(--studio-mint)" />
      <path d="M173 181v25m-41-35-13 20m94-20 14 20" fill="none" strokeWidth="10" />
    </g>
  </>;
}

function Shadow() {
  return <>
    <path d="M38 233V106a68 68 0 0 1 136 0v127Z" fill="var(--studio-cream)" />
    <path d="M65 233V106a41 41 0 0 1 82 0v127Z" fill="var(--studio-mint)" />
    <path d="M105 233v-82a68 68 0 0 1 136 0v82Z" fill="var(--art-teal)" />
    <path d="M132 233v-82a41 41 0 0 1 82 0v82Z" fill="var(--studio-cream)" />
    <path d="M105 233h27l82-91v42l-51 49h78v24H38v-24Z" fill="var(--studio-mint)" />
    <path d="M22 233h235" fill="none" />
  </>;
}

function EcoBulb() {
  return <>
    <path d="M106 222c0-40-53-53-53-109a83 83 0 0 1 166 0c0 56-53 69-53 109Z" fill="var(--studio-pale)" />
    <path d="M136 211v-74m0 0q-6-60 53-61 0 59-53 61Z" fill="var(--art-teal)" />
    <path d="M136 165q-49 4-54-47 50-1 54 47Z" fill="var(--studio-mint)" />
    <path d="M110 233v5a26 26 0 0 0 52 0v-5Z" fill="var(--studio-cream)" />
    {[204, 225].map((y) => (
      <rect key={y} x="97" y={y} width="78" height="21" rx="10.5" fill="var(--art-teal)" />
    ))}
    <path d="M35 57 22 47m3 66H11m23 56-13 11M237 57l13-10m-3 66h14m-23 56 13 11" fill="none" />
  </>;
}

const drawings = { facade: Facade, daylight: Daylight, lamp: TaskLamp, shadow: Shadow, bulb: EcoBulb };

export function LightingArt({ subject }: { subject: keyof typeof drawings }) {
  const Drawing = drawings[subject];
  return <svg viewBox="0 0 280 300" className="sample-art" aria-hidden="true"
    fill="var(--studio-ink)" stroke="var(--studio-ink)" strokeWidth="8"
    strokeLinejoin="round" strokeLinecap="round">
    <Drawing />
  </svg>;
}
