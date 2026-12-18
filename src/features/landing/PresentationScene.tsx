const audience = [
  { x: 137, y: 392, color: "var(--art-teal)", turn: -8 },
  { x: 314, y: 375, color: "var(--studio-cream)", turn: 4 },
  { x: 492, y: 376, color: "var(--studio-pale)", turn: -5 },
  { x: 666, y: 392, color: "var(--art-teal)", turn: 9 },
  { x: 218, y: 508, color: "var(--studio-pale)", turn: 4 },
  { x: 400, y: 511, color: "var(--art-teal)", turn: -4 },
  { x: 582, y: 508, color: "var(--studio-cream)", turn: 5 },
];

function AudienceFace({ x, y, color, turn }: typeof audience[number]) {
  // Turn both pupils towards Pip, even on the far side of the room.
  const angle = Math.atan2(166 - y, 600 - x) - turn * Math.PI / 180;
  return <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <ellipse cx="7" cy="8" rx="89" ry="78" />
    <ellipse rx="89" ry="78" fill={color} />
    {[-27, 27].map((cx) => <g key={cx}>
      <ellipse cx={cx} cy="-13" rx="24" ry="29" fill="white" strokeWidth="6" />
      <ellipse cx={cx + Math.round(8 * Math.cos(angle))} cy={-13 + Math.round(8 * Math.sin(angle))}
        rx="11" ry="15" stroke="none" />
    </g>)}
    <path d="M-19 31q19 18 38 0" fill="none" strokeWidth="7" />
  </g>;
}

export function PresentationScene() {
  return <figure className="landing-scene">
    <svg className="landing-scene-image" viewBox="0 0 800 640" role="img"
      aria-label="Pip says hello, and the audience looks up at the speaker."
      fill="var(--studio-ink)" stroke="var(--studio-ink)" strokeWidth="11"
      strokeLinecap="round" strokeLinejoin="round">
      <g transform="translate(-12 0) rotate(-4 292 160)">
        <rect x="106" y="65" width="388" height="210" rx="34"
          fill="var(--studio-mint)" transform="rotate(8 300 170)" />
        <path d="M127 56H432Q469 56 469 93V157L508 206H469V225Q469 258 432 258H127Q90 258 90 225V93Q90 56 127 56Z"
          fill="var(--studio-cream)" className="art-sticker" />
        <g stroke="none">
          <text x="127" y="185" fontWeight="800" fontSize="115" letterSpacing="-6">Hello<tspan fill="var(--art-green)">.</tspan></text>
          {[0, 1, 2, 3].map((i) => <rect key={i} x={134 + i * 75} y="212" width="64" height="10" rx="5"
            fillOpacity={i ? .18 : 1} />)}
        </g>
      </g>
      <image href="/landing/pip.svg" x="518" y="64" width="228" height="205" />
      {audience.map((face) => <AudienceFace key={face.x} {...face} />)}
    </svg>
    <figcaption>Less looking down. <em>More being in the room.</em></figcaption>
  </figure>;
}
