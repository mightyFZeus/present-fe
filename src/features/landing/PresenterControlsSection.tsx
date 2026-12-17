import { Pause, Play, Square } from "lucide-react";

export function PresenterControlsSection() {
  return <section id="stay-in-control" className="landing-control-section" aria-labelledby="control-title">
    <div className="landing-shell landing-control-layout">
      <div className="landing-feature-copy">
        <h2 id="control-title">Your presentation.<br /><em>Your call.</em></h2>
        <p>Choose a thumbnail or use the arrow keys to take over. Presentation view keeps
          your cues and next slide private.</p>
      </div>
      <dl className="landing-control-facts">
        <div><dt><Pause />Hold</dt><dd>Pause Following and turn off your microphone.</dd></div>
        <div><dt><Play />Resume</dt><dd>Start listening again when you’re ready.</dd></div>
        <div><dt><Square />Stop</dt><dd>End the session. You can still change slides by hand.</dd></div>
      </dl>
    </div>
  </section>;
}
