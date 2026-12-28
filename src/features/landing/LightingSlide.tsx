import Image from "next/image";

const slides = {
  1: { title: "Lighting design", text: "How light shapes a space", image: "facade.jpg" },
  2: { title: "Daylight", text: "Bring sunlight into the room.", image: "daylight.jpg" },
  3: { title: "Task lighting", text: "A reading lamp puts light where you need it.", image: "reading-light.svg" },
  5: { title: "Saving energy", text: "Dim the lights when the sun comes out.", image: "arches.jpg" },
} as const;

type LightingPage = keyof typeof slides;

export function lightingTitle(page: LightingPage) {
  return slides[page].title;
}

export function LightingSlide({ page }: { page: LightingPage }) {
  const { title, text, image } = slides[page];
  return <div className="lighting-slide">
    <div>
      <span>Design studies</span>
      <strong>{title}</strong>
      <p>{text}</p>
      <span>0{page}</span>
    </div>
    <Image unoptimized src={`/landing/${image}`} alt="" width={800} height={960} loading="lazy" decoding="async" />
  </div>;
}
