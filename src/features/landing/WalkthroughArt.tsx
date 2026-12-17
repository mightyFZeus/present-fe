import { Check, Download, FileText, Mic, MicOff, NotebookPen, Pause, Play, Square } from "lucide-react";

const ink = "#112f32";
const mint = "#a5dfc6";
const cream = "#fff2db";
const lilac = "#c8c0f7";
const coral = "#ff865b";

// The same sea and tide illustrations carry the sample deck through the walkthrough.
function Sea() {
  return <>
    <circle cx="138" cy="95" r="46" fill={coral} />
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
    <circle cx="112" cy="58" r="10" fill={coral} stroke={ink} strokeWidth="3" />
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
  { format: "DOCX", color: lilac, Art: Tide, pose: "translate(112 107) rotate(-16 100 120)" },
  { format: "PPTX", color: coral, Art: Port, pose: "translate(408 107) rotate(16 100 120)" },
  { format: "PDF", color: cream, Art: Sea, pose: "translate(260 57)" },
];

export function UploadArt() {
  return <svg viewBox="0 0 720 480">
    <rect x="47" y="35" width="626" height="410" rx="26" fill="none" stroke={mint}
      strokeOpacity=".35" strokeWidth="2" strokeDasharray="6 9" />
    {covers.map(({ format, color, Art, pose }) => (
      <g key={format} transform={pose}>
        <g className="how-file">
          <rect width="200" height="246" rx="10" fill={color} stroke={ink} strokeWidth="3" />
          <svg x="12" y="9" width="176" height="176" viewBox="0 0 200 200">
            <Art />
          </svg>
          {format === "PDF" && <FileText x={14} y={201} size={28} stroke={ink} strokeWidth={1.8} />}
          <text x={format === "DOCX" ? 16 : 184} y="226" textAnchor={format === "DOCX" ? "start" : "end"}
            fontSize="26" fontWeight="800" fill={ink}>{format}</text>
        </g>
      </g>
    ))}
    <g className="how-receipt">
      <text x="200" y="394" fill={cream} fontSize="25" fontWeight="600">Coastal cities.pdf</text>
      <path d="M201 411H511" stroke="#365650" strokeWidth="5" strokeLinecap="round" />
      <path className="how-progress" d="M201 411H511" stroke={mint} strokeWidth="5" strokeLinecap="round" />
      <g className="how-check">
        <circle cx="497" cy="382" r="17" fill={mint} />
        <Check x={486} y={371} size={22} stroke={ink} strokeWidth={3} />
      </g>
    </g>
  </svg>;
}

function ShoreSlide() {
  return <svg viewBox="0 0 528 297" width="528" height="297">
    <rect width="528" height="297" rx="8" fill={coral} />
    <text x="26" y="39" fill={ink} fontSize="14" fontWeight="750" letterSpacing="2">COASTAL CITIES</text>
    <text x="26" y="144" className="how-display" fill={ink}>Along the</text>
    <text x="26" y="204" className="how-display" fill={ink}><tspan fontStyle="italic">shoreline</tspan></text>
    <text x="26" y="270" fill={ink} fontSize="16" fontWeight="650">03 / 03</text>
    <svg x="245" y="14" width="269" height="269" viewBox="0 0 200 200"><Port /></svg>
  </svg>;
}

function TideSlide() {
  return <svg viewBox="0 0 528 297" width="528" height="297">
    <rect width="528" height="297" rx="8" fill={lilac} />
    <text x="26" y="39" fill={ink} fontSize="14" fontWeight="750" letterSpacing="2">COASTAL CITIES</text>
    <text x="26" y="103" className="how-display" fill={ink}>Tide <tspan fontStyle="italic">cycles</tspan></text>
    <text x="26" y="270" fill={ink} fontSize="16" fontWeight="650">02 / 03</text>
    <path d="M127 244H500M127 188H500M127 132H500M263 76H500" stroke={ink} strokeOpacity=".25" strokeDasharray="4 5" />
    <path className="how-tide" d="M128 226C238 226 225 100 330 100S410 213 499 213" fill="none"
      pathLength="1" stroke={ink} strokeWidth="7" strokeLinecap="round" />
    <circle cx="330" cy="100" r="10" fill={coral} stroke={ink} strokeWidth="3" />
    <text x="330" y="70" fill={ink} textAnchor="middle" fontSize="19" fontWeight="700">High tide</text>
  </svg>;
}

export function PreviewArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-deck">
      <g transform="translate(-402 85) scale(.89)">
        <rect width="528" height="297" rx="8" fill={cream} />
        <svg x="240" y="14" width="269" height="269" viewBox="0 0 200 200"><Sea /></svg>
      </g>
      <g transform="translate(652 85) scale(.89)">
        <rect width="528" height="297" rx="8" fill={coral} />
        <svg x="14" y="14" width="269" height="269" viewBox="0 0 200 200"><Port /></svg>
      </g>
      <g transform="translate(96 68)">
        <TideSlide />
      </g>
    </g>
    <g className="how-receipt">
      <NotebookPen x={107} y={397} size={29} stroke={mint} />
      <text x="154" y="420" fill={mint} fontSize="24" fontWeight="700">Cue</text>
      <text x="218" y="420" fill={cream} fontSize="24">Explain how high tide works.</text>
    </g>
  </svg>;
}

export function MicrophoneArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-deck">
      <rect x="46" y="102" width="380" height="240" rx="18" fill={ink} stroke={mint} strokeWidth="3" />
      <rect x="60" y="116" width="352" height="211" rx="8" fill={cream} />
      <svg x="222" y="130" width="178" height="178" viewBox="0 0 200 200"><Sea /></svg>
      <g fill={ink} fontFamily="var(--font-display)" fontSize="50">
        <text x="79" y="207">Coastal</text>
        <text x="79" y="254" fontStyle="italic">cities</text>
      </g>
      <path d="M24 337H448V343Q448 359 426 359H46Q24 359 24 343Z" fill={mint} />
      <path d="M195 337H277Q276 346 265 346H207Q196 346 195 337Z" fill={ink} />
    </g>
    <path className="how-link" d="M336 101V85Q336 53 368 53H438Q470 53 470 85V177Q470 209 502 209"
      fill="none" stroke={mint} strokeWidth="4" strokeLinecap="round" strokeDasharray="2 13" />
    <g className="how-receipt">
      <rect x="505" y="52" width="164" height="306" rx="33" fill={ink} stroke={mint} strokeWidth="3" />
      <rect x="515" y="62" width="144" height="286" rx="25" fill={lilac} />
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
    <g className="how-receipt">
      <circle cx="130" cy="408" r="29" fill={mint} />
      <Mic x={115} y={393} size={30} stroke={ink} />
      {[12, 28, 46, 30, 17, 40, 26, 15].map((height, i) =>
        <rect className="how-signal" key={i} x={180 + i * 9} y={408 - height / 2}
          width="5" height={height} rx="2.5" fill={mint} />)}
      <text x="271" y="419" fill={cream} fontSize="32" fontStyle="italic" fontFamily="var(--font-display)">
        “Let’s look at the <tspan fill={mint}>shoreline.</tspan>”
      </text>
    </g>
  </svg>;
}

export function CommandArt() {
  return <svg viewBox="0 0 720 480">
    <g className="how-receipt" fill={cream} fontFamily="var(--font-display)" fontSize="52" fontStyle="italic">
      <text x="360" y="106" textAnchor="middle">“Go to <tspan fill={mint}>slide two.</tspan>”</text>
    </g>
    {[Sea, Tide, Port].map((Art, i) => (
      <g key={i} transform={`translate(${36 + 224 * i} 180)`}>
        <g className={i === 1 ? "how-target" : undefined}>
          <rect width="200" height="140" rx="10" fill={[cream, lilac, coral][i]} />
          <svg x="7" y="7" width="186" height="126" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">
            <Art />
          </svg>
          <text x="100" y="196" textAnchor="middle" fontSize="25" fontWeight="650"
            fill={i === 1 ? mint : cream}>Slide {i + 1}</text>
        </g>
      </g>
    ))}
    <rect className="how-select" x="251" y="171" width="218" height="158" rx="18"
      fill="none" stroke={mint} strokeWidth="5" />
  </svg>;
}

export function ControlsArt() {
  return <svg viewBox="0 0 720 480">
    <g transform="translate(156 42) scale(.773)">
      <TideSlide />
      <rect width="528" height="297" rx="8" fill={ink} fillOpacity=".48" />
      <g className="how-muted">
        <circle cx="264" cy="149" r="68" fill={cream} />
        <MicOff x={229} y={114} size={70} stroke={ink} strokeWidth={1.8} />
      </g>
    </g>
    <g className="how-receipt" textAnchor="middle" fill={cream} fontWeight="600" fontSize="26">
      {[
        { label: "Hold", Icon: Pause, color: lilac },
        { label: "Resume", Icon: Play, color: mint },
        { label: "Stop", Icon: Square, color: coral },
      ].map(({ label, Icon, color }, i) => (
        <g key={label} transform={`translate(${184 + i * 176} 352)`}>
          <circle r="40" fill={color} />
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
      <rect x="103" y="49" width="500" height="363" rx="16" fill={lilac} transform="rotate(-5 353 230)" />
      <rect x="117" y="59" width="500" height="363" rx="16" fill={cream} stroke={ink} strokeWidth="3" />
      <FileText x={154} y={99} size={43} stroke={ink} strokeWidth={1.7} />
      <text x="211" y="134" fontSize="44" fontFamily="var(--font-display)" fill={ink}>Session transcript</text>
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
