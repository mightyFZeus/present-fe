"use client";

import { useEffect, type Ref } from "react";
import { Layers, Pause, Play } from "lucide-react";
import { DemoMicButton, DemoMicNotice, type DemoMic } from "./DemoMicrophone";
import { LightingArt } from "./LightingArt";

export const stageTopics = [
  {
    title: "Architectural", accent: "Lighting", art: "facade", dark: true,
    quote: "Let’s look at the way light changes how a building feels.",
    cue: "Light changes how a building feels.",
    match: "how a building feels", points: [],
  },
  {
    title: "The Role of", accent: "Daylight", art: "daylight", dark: true,
    quote: "Start with the windows. Where does daylight enter the room?",
    cue: "The daylight comes through the windows.",
    match: "daylight",
    points: [
      ["Orientation", "Trace the path of the sun across the building."],
      ["Openings", "Place windows where the light can reach the work area."],
      ["Reflection", "Light surfaces carry daylight deeper into the room."],
    ],
  },
  {
    title: "Fundamentals of Lighting", accent: "Design", art: "lamp", dark: false,
    quote: "We can give a room more depth by combining different layers of light.",
    cue: "Let’s combine different layers of light.",
    match: "layers of light",
    points: [
      ["Layers of light", "Combine ambient, task and accent lighting to add depth."],
      ["Lighting controls", "Use dimmers and sensors to adjust the light throughout the day."],
      ["Light quality", "Color, intensity and direction set the mood of a space."],
    ],
  },
  {
    title: "Working with", accent: "Shadow", art: "shadow", dark: true,
    quote: "Look at how the shadows bring out the shape of each curve.",
    cue: "The shadows reveal the shape of each curve.",
    match: "shadows",
    points: [
      ["Form", "Shadows reveal changes in direction and depth."],
      ["Texture", "Light from the side brings out details in the surface."],
      ["Contrast", "Balance bright openings with quieter areas of shade."],
    ],
  },
  {
    title: "Sustainable Lighting", accent: "Solutions", art: "bulb", dark: false,
    quote: "Finally, we can save energy by tuning the lights to the time of day.",
    cue: "We can save energy by dimming the lights.",
    match: "save energy",
    points: [
      ["Daylight integration", "Use natural light wherever possible."],
      ["Adaptive controls", "Dim lamps as daylight increases."],
      ["Efficient fixtures", "Choose long-lasting lamps that use less power."],
    ],
  },
] as const;

export type Demo = { index: number; status: "idle" | "playing" | "held" | "ended" };
export const initialDemo: Demo = { index: 2, status: "idle" };
const waveform = [7, 12, 16, 20, 16, 26, 19, 21, 14, 10, 17, 24, 19, 16, 11,
  6, 9, 12, 17, 10, 15, 8, 16, 19, 21, 19, 17, 12, 8, 5];
const duration = 5200;

function SampleSlide({ topic }: { topic: typeof stageTopics[number] }) {
  return <div className={`sample-slide${topic.dark ? " dark" : ""}${topic.points.length ? "" : " cover"}`}>
    <div className="sample-title">{topic.title} <span>{topic.accent}</span></div>
    <div className="sample-points">
      {topic.points.map(([name, text], i) => <div key={name}>
        <span>{i + 1}</span><div><strong>{name}</strong><p>{text}</p></div>
      </div>)}
    </div>
    <LightingArt subject={topic.art} />
    <span className="sample-imprint"><Layers />Forma Studio</span>
  </div>;
}

export function LandingStage({ demo, onChange, ref, mic }: {
  mic: DemoMic;
  demo: Demo;
  onChange: (state: Demo) => void;
  ref?: Ref<HTMLElement>;
}) {
  const { index, status } = demo;
  const topic = stageTopics[index];
  const next = (index + 1) % stageTopics.length;
  const listening = mic.status === "listening";
  const prompt = listening ? stageTopics[next] : topic;
  const [start, end] = topic.quote.split(topic.match);
  const playing = status === "playing" && !mic.active;

  // Manual playback and voice input never drive the stage at the same time.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      onChange(index === stageTopics.length - 1
        ? { index, status: "ended" }
        : { index: index + 1, status: "playing" });
    }, duration);
    return () => window.clearTimeout(timer);
  }, [index, playing, onChange]);

  function toggle() {
    mic.stop();
    onChange({ index: status === "ended" ? 0 : index, status: playing ? "held" : "playing" });
  }
  return <figure className="landing-stage" id="slide-demo" ref={ref} tabIndex={-1}
    aria-labelledby="landing-stage-caption">
    <div className="demo-console">
      <button type="button" className="demo-play" onClick={toggle}
        aria-label={playing ? "Pause demo" : "Play demo"}>
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <div key={index} className="demo-wave" data-state={listening ? "listening" : status} aria-hidden="true">
        {waveform.map((height, i) => <i key={i} style={{ height }} />)}
      </div>
      {(playing || status === "held") && (
        <button type="button" className="demo-command" onClick={toggle}>
          {status === "held" ? "Resume" : "Hold"}
        </button>
      )}
      {status !== "idle" && (
        <button type="button" className="demo-command" onClick={() => onChange(initialDemo)}>Stop</button>
      )}
      <DemoMicButton mic={mic} noticeId="stage-mic-notice" />
    </div>
    <div className={mic.active || mic.message ? "stage-mic-feedback" : "sr-only"}>
      <DemoMicNotice mic={mic} noticeId="stage-mic-notice" />
    </div>
    <div aria-live="polite" aria-atomic="true">
      <blockquote key={prompt.title} className="landing-stage-quote">
        {listening && <span className="stage-cue">Say this for slide {next + 1}</span>}
        “{listening ? <mark>{prompt.cue}</mark> : <>{start}<mark>{topic.match}</mark>{end}</>}”
      </blockquote>
    </div>
    <div className="demo-screen">
      <div id="landing-example-slide" className="landing-stage-projector">
        <div key={index} className="landing-stage-slide"><SampleSlide topic={topic} /></div>
      </div>
    </div>
    <div className="landing-stage-topics" role="group" aria-label="Example slides">
      {stageTopics.map((item, i) => <button type="button" key={item.title}
        aria-label={`Slide ${i + 1}: ${item.title} ${item.accent}`}
        title={item.title + " " + item.accent}
        aria-pressed={index === i} aria-controls="landing-example-slide"
        onClick={() => {
          if (mic.active) mic.stop();
          onChange({ index: i, status: "idle" });
        }}>
        <span className="demo-thumbnail" aria-hidden="true"><SampleSlide topic={item} /></span>
      </button>)}
    </div>
    <figcaption id="landing-stage-caption">
      <span>{mic.active ? "Voice demo · " + topic.title + " " + topic.accent : "Slide demo · No microphone needed"}</span>
      <span>{status === "held" ? "Paused · " : status === "ended" ? "Finished · " : ""}
        {index + 1} / {stageTopics.length}</span>
    </figcaption>
  </figure>;
}
