import { AudioLines } from "lucide-react";

export function VoiceCommandsSection() {
  return <section className="landing-command-section" aria-labelledby="commands-title">
    <div className="landing-shell landing-command-layout">
      <div className="landing-feature-copy">
        <h2 id="commands-title">Know the slide?<br /><em>Just ask.</em></h2>
        <p>When Following is on, ask for a slide by number or topic. Speak one command at a time.</p>
      </div>
      <div className="landing-command-examples">
        <q><AudioLines />Go to slide three.</q>
        <q><AudioLines />Go to the slide about payments.</q>
      </div>
    </div>
  </section>;
}
