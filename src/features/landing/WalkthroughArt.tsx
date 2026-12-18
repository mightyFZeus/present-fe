import { Check, Download, FileText, Mic, MicOff, NotebookPen, Pause, Play, Square } from "lucide-react";

const ink = "var(--studio-ink)";
const mint = "var(--studio-mint)";
const cream = "var(--studio-cream)";
const pale = "var(--studio-pale)";
const teal = "var(--art-teal)";

// The same sea and tide illustrations carry the sample deck through the walkthrough.
function Sea() {
  return <>
    <circle cx="138" cy="95" r="46" fill={teal} />
    {Array.from({ length: 11 }, (_, i) => (
      <path key={i} d="M-5 103Q26 89 57 103T119 103T181 103T243 103V200H-5Z"
        transform={`translate(0 ${i * 9})`} stroke={mint} strokeWidth="2" fill={ink} />
    ))}
  </>;
}

function Tide() {
  return <>
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
      <path key={i} d="M-5 156C52 156 54 58 112 58S176 146 225 146" fill="none"
        stroke={ink} strokeWidth="4" transform={`translate(0 ${i * 10})`} />
    ))}
    <circle cx="112" cy="58" r="10" fill={teal} stroke={ink} strokeWidth="3" />
  </>;
}

function Port() {
  return <>
    <circle cx="116" cy="91" r="64" fill={cream} />
    <path d="M0 166V90H28V114H39V68L68 52V150H80V98H107V125H133V79H146V30H170V92H204V166Z" fill={ink} />
    <path d="M0 153H208V206H0Z" fill={mint} />
    {[0, 1, 2, 3, 4].map((i) => (
      <path key={i} d="M0 156H55M60 156H106M117 156H184M190 156H218" stroke={ink} strokeWidth="6"
        transform={`translate(${(i % 2) * -12} ${i * 11})`} />
    ))}
  </>;
}

const covers = [
  { format: "DOCX", color: pale, pose: "translate(204 52) scale(.84)" },
  { format: "PPTX", color: teal, pose: "translate(189 95) scale(.92)" },
  { format: "PDF", color: cream, pose: "translate(174 142)" },
];

export function UploadArt() {
  return <svg viewBox="0 0 720 480">
    {covers.map(({ format, color, pose }) => (
      <g key={format} transform={pose}>
        <g className="how-file">
          <rect width="372" height="210" rx="17" fill={color} stroke={ink} strokeWidth="7" />
          <FileText x={18} y={12} size={26} stroke={ink} strokeWidth={1.8} />
          <text x="54" y="34" fontSize="24" fontWeight="800" fill={ink}>{format}</text>
          {format === "PDF" && <svg x="16" y="48" width="340" height="146" viewBox="0 45 200 86">
            <Sea />
          </svg>}
        </g>
      </g>
    ))}
    <g className="how-receipt">
      <text x="200" y="394" fill={cream} fontSize="25" fontWeight="600">Coastal cities.pdf</text>
      <path d="M201 411H511" stroke={mint} strokeOpacity=".18" strokeWidth="5" strokeLinecap="round" />
      <path className="how-progress" d="M201 411H511" stroke={mint} strokeWidth="5" strokeLinecap="round" />
      <g className="how-check">
        <circle cx="497" cy="382" r="17" fill={mint} />
        <Check x={486} y={371} size={22} stroke={ink} strokeWidth={3} />
      </g>
    </g>
  </svg>;
}

export function CoastalCover() {
  return <svg viewBox="0 0 528 297" width="528" height="297" className="art-sticker">
    <rect x="4" y="4" width="520" height="289" rx="22" fill={cream} stroke={ink} strokeWidth="8" />
    <text x="26" y="39" fill={ink} fontSize="16" fontWeight="750" letterSpacing="2">FIELD NOTES</text>
    <text x="26" y="144" className="how-display" fill={ink}>Coastal</text>
    <text x="26" y="193" className="how-display" fill={ink}>cities</text>
    <text x="26" y="270" fill={ink} fontSize="16" fontWeight="650">Slide 1 of 3</text>
    <svg x="235" y="22" width="268" height="250" viewBox="0 0 200 200"><Sea /></svg>
  </svg>;
}

export function ShoreSlide() {
  return <svg viewBox="0 0 528 297" width="528" height="297" className="art-sticker">
    <rect x="4" y="4" width="520" height="289" rx="22" fill={mint} stroke={ink} strokeWidth="8" />
    <text x="26" y="39" fill={ink} fontSize="16" fontWeight="750" letterSpacing="2">COASTAL CITIES</text>
    <text x="26" y="144" className="how-display" fill={ink}>Along the</text>
    <text x="26" y="204" className="how-display" fill={ink}>shoreline</text>
    <text x="26" y="270" fill={ink} fontSize="16" fontWeight="650">Slide 3 of 3</text>
    <svg x="250" y="24" width="251" height="251" viewBox="0 0 200 200"><Port /></svg>
  </svg>;
}

export function TideSlide() {
  return <svg viewBox="0 0 528 297" width="528" height="297" className="art-sticker">
    <rect x="4" y="4" width="520" height="289" rx="22" fill={pale} stroke={ink} strokeWidth="8" />
    <text x="26" y="39" fill={ink} fontSize="16" fontWeight="750" letterSpacing="2">COASTAL CITIES</text>
    <text x="26" y="103" className="how-display" fill={ink}>Tide cycles</text>
    <text x="26" y="270" fill={ink} fontSize="16" fontWeight="650">Slide 2 of 3</text>
    <path d="M127 244H500M127 188H500M127 132H500M263 76H500" stroke={ink} strokeOpacity=".25" strokeDasharray="4 5" />
    <path className="how-tide" d="M128 226C238 226 225 100 330 100S410 213 499 213" fill="none"
      pathLength="1" stroke={ink} strokeWidth="7" strokeLinecap="round" />
    <circle cx="330" cy="100" r="10" fill={teal} stroke={ink} strokeWidth="3" />
    <text x="330" y="70" fill={ink} textAnchor="middle" fontSize="19" fontWeight="700">High tide</text>
  </svg>;
}

export function PreviewArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-deck">
      <rect x="128" y="30" width="464" height="262" rx="18" fill={cream} stroke={ink} strokeWidth="7" />
      <rect x="112" y="49" width="496" height="279" rx="18" fill={teal} stroke={ink} strokeWidth="7" />
      <g transform="translate(96 68)">
        <TideSlide />
      </g>
    </g>
    <g className="how-receipt">
      <NotebookPen x={107} y={397} size={29} stroke={mint} />
      <text x="154" y="420" fill={cream} fontSize="24" fontWeight="700">Cue</text>
      <text x="218" y="420" fill={cream} fontSize="24" fontWeight="600">Explain how high tide works.</text>
    </g>
  </svg>;
}

export function MicrophoneArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-deck">
      <rect x="46" y="102" width="380" height="240" rx="18" fill={ink} stroke={mint} strokeWidth="3" />
      <rect x="60" y="116" width="352" height="211" rx="8" fill={cream} />
      <svg x="222" y="130" width="178" height="178" viewBox="0 0 200 200"><Sea /></svg>
      <g fill={ink} fontWeight="800" fontSize="39" letterSpacing="-1.6">
        <text x="79" y="207">Coastal</text>
        <text x="79" y="254">cities</text>
      </g>
      <path d="M24 337H448V343Q448 359 426 359H46Q24 359 24 343Z" fill={mint} />
      <path d="M195 337H277Q276 346 265 346H207Q196 346 195 337Z" fill={ink} />
    </g>
    <path className="how-link" d="M336 101V85Q336 53 368 53H438Q470 53 470 85V177Q470 209 502 209"
      fill="none" stroke={mint} strokeWidth="4" strokeLinecap="round" strokeDasharray="2 13" />
    <g className="how-receipt">
      <rect x="505" y="52" width="164" height="306" rx="33" fill={ink} stroke={mint} strokeWidth="3" />
      <rect x="515" y="62" width="144" height="286" rx="25" fill={pale} />
      <rect x="561" y="72" width="52" height="12" rx="6" fill={ink} />
      <circle cx="587" cy="197" r="49" fill={ink} />
      <Mic x={559} y={169} size={56} stroke={mint} strokeWidth={1.8} />
      <path d="M559 331H615" stroke={ink} strokeWidth="5" strokeLinecap="round" />
    </g>
    <g fill={cream} fontSize="27" fontWeight="600" textAnchor="middle">
      <text x="236" y="414">This computer</text>
      <text x="587" y="414">Phone mic</text>
    </g>
  </svg>;
}

export function FollowArt() {
  return <svg viewBox="0 0 720 480">
    <g transform="translate(96 55)">
      <g className="how-deck"><ShoreSlide /></g>
    </g>
    <g className="how-receipt" transform="translate(-37 0)">
      <circle cx="130" cy="408" r="29" fill={mint} />
      <Mic x={115} y={393} size={30} stroke={ink} />
      {[12, 28, 46, 30, 17, 40, 26, 15].map((height, i) =>
        <rect className="how-signal" key={i} x={180 + i * 9} y={408 - height / 2}
          width="5" height={height} rx="2.5" fill={mint} />)}
      <text x="271" y="417" fill={cream} fontSize="27" fontWeight="600">
        “Let’s look at the <tspan fontWeight="700">shoreline.</tspan>”
      </text>
    </g>
  </svg>;
}

export function CommandArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-receipt" fill={cream} fontWeight="600" fontSize="46">
      <text x="360" y="106" textAnchor="middle">“Go to <tspan fontWeight="700">slide two.</tspan>”</text>
    </g>
    {[Sea, Tide, Port].map((Art, i) => (
      <g key={i} transform={`translate(${36 + 224 * i} 180)`}>
        <g className={i === 1 ? "how-target" : undefined}>
          <rect className="art-sticker" width="200" height="140" rx="14" stroke={ink} strokeWidth="7" fill={[cream, pale, mint][i]} />
          <svg x="7" y="7" width="186" height="126" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">
            <Art />
          </svg>
          <text x="100" y="196" textAnchor="middle" fontSize="25" fontWeight="650"
            fill={cream}>Slide {i + 1}</text>
        </g>
      </g>
    ))}
    <rect className="how-select" x="251" y="171" width="218" height="158" rx="18"
      fill="none" stroke={cream} strokeWidth="5" />
  </svg>;
}

export function ControlsArt() {
  return <svg viewBox="0 0 720 480">
    <g transform="translate(156 42) scale(.773)">
      <TideSlide />
      <rect width="528" height="297" rx="22" fill={ink} fillOpacity=".48" />
      <g className="how-muted">
        <circle cx="264" cy="149" r="68" fill={cream} />
        <MicOff x={229} y={114} size={70} stroke={ink} strokeWidth={1.8} />
      </g>
    </g>
    <g className="how-receipt" textAnchor="middle" fill={cream} fontWeight="600" fontSize="26">
      {[
        { label: "Hold", Icon: Pause, color: pale },
        { label: "Resume", Icon: Play, color: mint },
        { label: "Stop", Icon: Square, color: teal },
      ].map(({ label, Icon, color }, i) => (
        <g key={label} transform={`translate(${184 + i * 176} 352)`}>
          <circle className="art-sticker" r="40" fill={color} stroke={ink} strokeWidth="6" />
          <Icon x={-17} y={-17} size={34} fill={ink} stroke={ink} />
          <text y="81">{label}</text>
        </g>
      ))}
    </g>
  </svg>;
}

export function TranscriptArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-deck">
      <rect x="103" y="49" width="500" height="363" rx="22" fill={pale} stroke={ink} strokeWidth="8" transform="rotate(-5 353 230)" />
      <rect className="art-sticker" x="117" y="59" width="500" height="363" rx="22" fill={cream} stroke={ink} strokeWidth="8" />
      <FileText x={154} y={99} size={43} stroke={ink} strokeWidth={1.7} />
      <text x="211" y="134" fontSize="44" fontWeight="800" letterSpacing="-1.6" fill={ink}>Session transcript</text>
      <path d="M155 172H578" stroke={ink} strokeOpacity=".3" strokeWidth="2" />
      <g fill={ink} fontSize="26" fontWeight="550">
        <text className="how-line" x="155" y="230">Let’s look at the shoreline.</text>
        <text className="how-line" x="155" y="277">Go to slide two.</text>
      </g>
      <path className="how-progress" d="M157 320H537M157 346H440M157 372H478"
        stroke={ink} strokeOpacity=".2" strokeWidth="9" strokeLinecap="round" />
    </g>
    <g className="how-check">
      <circle cx="593" cy="368" r="58" fill={mint} stroke={ink} strokeWidth="4" />
      <Download x={566} y={341} size={54} stroke={ink} />
    </g>
  </svg>;
}
