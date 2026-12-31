# Phase 1 rehearsal checks

Use prepared decks with consent from each speaker. Live rehearsals use the
normal speech service and credits. The local scorer needs no API key. It
does not upload anything. Keep audio, slide text, names and IDs out of
the score files.

## Collect one interval

1. Open a ready presentation. Before Start, run this in the browser console.

```js
const run = { cues: [], events: [] };
let start;
const collect = ({ detail }) => {
  if (detail.type === "start") start = performance.now();
  run.events.push(detail);
  if (detail.type === "end") window.removeEventListener("klydie:following", collect);
};
window.addEventListener("klydie:following", collect);
function cue(kind, slide) {
  run.cues.push({ atMs: Math.round(performance.now() - start), kind, slide });
}
```

2. Start Following. An observer marks the first words that identify a
   destination with `cue("speech", 2)`, a direct request with
   `cue("command", 3)`, or a passage that must keep the current slide with
   `cue("stay")`. Use one-based slide positions. Label independently of the
   result. For timing comparisons, use reviewed elapsed times from a consented
   rehearsal. Hand timing adds observer delay. Space cues at least five seconds
   apart and allow the last cue the same time to settle.
3. Stop. Save `JSON.stringify(run)` locally as a JSON file. Reload before
   the next run. One file covers one continuous Start to Stop attempt.
   Hold ends an interval. Test intentional pauses and outages separately
   from the uninterrupted baseline. Include failures in the baseline even
   when the person resumes. Discard a truncated trace only after recording
   the failure separately. Check for missing end events before reporting rates.
4. Run `node scripts/score-following.mjs /path/to/runs/*.json`. Keep the files
   outside source control. The app emits local events and keeps no history.

## What counts

Each cue ends at the next cue or Stop. The first visible move must be automatic
and correct. A manual rescue counts as missed. A wrong first move stays wrong
even after correction. Wrong moves, extra moves and automatic moves before the
first cue or during a stay count as unwanted. The scorer reports speech and
commands separately. A correct move that takes at least two seconds also counts
as late. Empty samples have no rate. The 50th and 95th percentiles use only
correct moves. Review misses and delays together.

The display time is an estimate from image load and two browser animation
frames. Measure the projector separately when it matters. Final-to-display
starts at receipt of final text, so it omits speech recognition. A manual
change within three seconds of an automatic move is a review hint. It cannot
establish accuracy. Dropped audio counts discarded frames at the presenter
browser. Offline time measures the reconnect interval. Neither measures words
lost before the audio reaches that browser.

## First 50 presentations

Run five different decks in each row. Start with Architecture, Noonpot and
the community book fair. Rotate speakers, devices and rooms. Include Nigerian
English and other accents, different speech rates, quiet speech and jargon.
For the book fair, start at 1, stay for the first passage, then expect
2, 3, 4, 5, 1, 3 and 5. The backend has the PDF and script in `output/pdf`.
Use the other 47 talks to cover new speakers and material. For each run,
include clear speech, an ambiguous passage, a revisit and direct commands.

| Room and microphone | Five talks per row |
| --- | --- |
| Quiet, laptop | Short pitch decks |
| Quiet, phone | Training decks |
| Audience noise, laptop | Similar adjacent slides |
| Audience noise, phone | Questions and returns |
| Quiet, laptop | Financial tables |
| Quiet, phone | Product demonstrations |
| Large room, laptop | Quiet speakers |
| Large room, phone | Quick speakers |
| Shared office, laptop | Technical talks |
| Shared office, phone | Mixed topics |

Treat 95% correct speech moves, 99% correct commands, a 95th percentile below
two seconds, fewer than one unwanted move per 30 minutes and 99% uninterrupted
runs as targets. Fifty runs are an initial sample. Report raw counts, sample
sizes and failures with every rate. Check the credit ledger for duplicate
settlement and verify zero transition drops on a healthy connection.

In separate fault tests, interrupt the network during a manual slide change.
Verify the new slide stays in view and old audio never plays back. Repeat
with Hold, Stop, a muted mic, revoked access and an exhausted balance.
Do not include intentional outages in normal network results.
