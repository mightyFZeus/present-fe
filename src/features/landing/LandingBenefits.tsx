import { Mic, MicOff } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

function PhonePreview() {
  return <div className="phone-preview" role="img"
    aria-label="Sample Klydie phone screen showing the microphone level and mute control">
    <div className="phone-preview-screen" aria-hidden="true">
      <span className="phone-preview-brand"><BrandMark />Klydie</span>
      <span className="phone-preview-title">Phone microphone</span>
      <span className="phone-preview-mic"><Mic size={34} strokeWidth={1.6} /></span>
      <span className="phone-preview-signal">
        {[5, 12, 7, 15, 24, 12, 28, 41, 20, 11, 16, 30, 21, 12, 19, 9, 5].map((height, i) =>
          <i key={i} style={{ height }} />)}
      </span>
      <span>Phone mic preview</span>
      <span className="phone-preview-mute"><MicOff size={16} />Mute microphone</span>
    </div>
  </div>;
}

export function LandingBenefits() {
  return <section id="features" className="landing-shell landing-benefits" aria-labelledby="benefits-title">
    <div className="landing-feature-copy">
      <h2 id="benefits-title">Present from anywhere <em>in the room.</em></h2>
      <p>Use your phone as a microphone while you move around. There’s no app to install.</p>
      <p>Scan the QR code on your laptop. If the numbers match, approve the connection.
        Enable the microphone on your phone, then start following on your laptop.</p>
      <p className="phone-preview-tip">For a steady connection, keep the phone page open and the screen unlocked.</p>
    </div>
    <PhonePreview />
  </section>;
}
