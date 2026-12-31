import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

function counts() {
  return { total: 0, correct: 0, wrong: 0, missed: 0, late: 0 };
}

const percent = (value, total) => total ? +(100 * value / total).toFixed(2) : null;
function timing(times) {
  times.sort((a, b) => a - b);
  const percentile = (p) => times[Math.ceil(times.length * p) - 1] ?? null;
  return { samples: times.length, p50Ms: percentile(.5), p95Ms: percentile(.95) };
}

function validate({ cues, events }) {
  const end = events?.at(-1);
  if (!Array.isArray(events) || events[0]?.type !== "start" || events[0].atMs !== 0 ||
      end.type !== "end" || !(end.atMs > 0) || !Array.isArray(cues) || !cues.length) {
    throw new Error("Supply one complete Following run and at least one labelled cue.");
  }
  let last = 0;
  for (const event of events.slice(1)) {
    if (!Number.isFinite(event.atMs) || event.atMs < last ||
        (!["auto", "manual", "interrupted", "resumed"].includes(event.type) && event !== end) ||
        (["auto", "manual"].includes(event.type) && (!Number.isInteger(event.slide) || event.slide < 1))) {
      throw new Error("Expected ordered events and positive slide numbers.");
    }
    last = event.atMs;
  }
  last = -1;
  for (const cue of cues) {
    if (!Number.isFinite(cue.atMs) || cue.atMs < 0 || cue.atMs <= last || cue.atMs >= end.atMs ||
        !["command", "speech", "stay"].includes(cue.kind) ||
        (cue.kind !== "stay" && (!Number.isInteger(cue.slide) || cue.slide < 1))) {
      throw new Error("Check cue times, kinds and expected slide numbers.");
    }
    last = cue.atMs;
  }
  return end;
}

// Labels come from the speaker or an independent reviewer, never the selector.
export function score(runs) {
  const groups = { speech: counts(), command: counts(), stay: counts() };
  const delays = [], display = [];
  let duration = 0, unwanted = 0, manual = 0, uninterrupted = 0, interruptions = 0;
  let droppedMs = 0, transitionDroppedMs = 0, offlineMs = 0, recovered = 0;
  for (const run of runs) {
    const end = validate(run);
    duration += end.atMs;
    if (end.uninterrupted) uninterrupted++;
    droppedMs += end.droppedMs ?? 0;
    transitionDroppedMs += end.transitionDroppedMs ?? 0;
    offlineMs += end.offlineMs ?? 0;
    const actual = run.events.filter((event) => {
      if (event.type === "interrupted") interruptions++;
      if (event.type === "resumed") recovered++;
      if (event.type === "manual") manual++;
      if (event.type === "auto" && Number.isFinite(event.finalToDisplayMs)) display.push(event.finalToDisplayMs);
      return event.type === "auto" || event.type === "manual";
    });
    let cursor = 0;
    for (const [i, cue] of run.cues.entries()) {
      const bucket = groups[cue.kind];
      const until = run.cues[i+1]?.atMs ?? end.atMs;
      bucket.total++;
      while (cursor < actual.length && actual[cursor].atMs < cue.atMs) {
        if (actual[cursor++].type === "auto") unwanted++;
      }
      const first = actual[cursor];
      const moved = first?.type === "auto" && first.atMs < until;
      const correct = moved && cue.kind !== "stay" && first.slide === cue.slide;
      let autos = 0;
      while (cursor < actual.length && actual[cursor].atMs < until) {
        if (actual[cursor++].type === "auto") autos++;
      }
      unwanted += autos - Number(correct);
      if (cue.kind === "stay") {
        if (autos) bucket.wrong++;
        else bucket.correct++;
      } else if (!moved) bucket.missed++;
      else if (!correct) bucket.wrong++;
      else {
        bucket.correct++;
        const delay = first.atMs - cue.atMs;
        delays.push(delay);
        if (delay >= 2000) bucket.late++;
      }
    }
  }
  for (const group of Object.values(groups)) group.correctPercent = percent(group.correct, group.total);
  return {
    runs: runs.length, durationMs: duration, ...groups, cueToDisplay: timing(delays),
    finalToDisplay: timing(display), manual, unwanted,
    unwantedPer30Min: duration ? +(unwanted * 1800000 / duration).toFixed(3) : null,
    interruptions, recovered, offlineMs, droppedMs, transitionDroppedMs,
    uninterruptedPercent: percent(uninterrupted, runs.length),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error("Pass one or more labelled rehearsal JSON files.");
  console.log(JSON.stringify(score(files.map((file) => JSON.parse(readFileSync(file, "utf8")))), null, 2));
}
