import { ArrowDown } from "lucide-react";
import { PresentationScene } from "./PresentationScene";

export function LandingBenefits() {
  return <section id="features" className="landing-shell landing-benefits" aria-labelledby="benefits-title">
    <PresentationScene />
    <div className="landing-feature-copy">
      <h2 id="benefits-title">Eyes on <em>the room.</em></h2>
      <p className="landing-lead">You know the story. You don’t have to memorize the slide numbers.</p>
      <p>Explain a chart, answer a question, or circle back to an earlier point. Prezntly
        follows the conversation through the slides you already made.</p>
      <a href="#how-it-works">How it works <ArrowDown size={16} aria-hidden="true" /></a>
    </div>
  </section>;
}
