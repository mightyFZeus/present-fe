"use client";

import { useState } from "react";
import { Check, Mic, QrCode, ScanLine, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

const steps = [
  {
    title: "Scan the QR code",
    detail: "Tap Connect phone.",
    laptop: "Scan to connect",
    phone: "Connect phone",
    Icon: ScanLine,
  },
  {
    title: "Check the four digits",
    detail: "Approve only if both screens match.",
    laptop: "Approve phone",
    phone: "Waiting for approval",
    Icon: ShieldCheck,
  },
  {
    title: "Enable your microphone",
    detail: "When connected directly, start, pause, resume or stop following from your phone.",
    laptop: "Following",
    phone: "Phone mic on",
    Icon: Mic,
  },
];

function PhonePreview({ step }: { step: number }) {
  const { laptop, phone, Icon } = steps[step];
  return <div className="phone-preview" id="pairing-preview" role="img"
    aria-live="polite" aria-label={`Sample laptop and phone screens. ${laptop}. ${phone}.`}>
    <div className="pair-devices" aria-hidden="true">
      <div className="pair-laptop">
        <span className="phone-preview-brand"><BrandMark />Klydie</span>
        <div className="pair-device-content" key={step}>
          {step === 0 && <QrCode strokeWidth={1.3} />}
          {step === 1 && <strong>48 26</strong>}
          {step === 2 && <span className="phone-preview-signal">
            {[5, 12, 7, 15, 24, 12, 28, 41, 20, 11, 16, 30, 21, 12, 19, 9, 5].map((height, i) =>
              <i key={i} style={{ height: height / 4 + "cqi" }} />)}
          </span>}
          <span>{step === 2 && <Check size={15} />} {laptop}</span>
        </div>
      </div>
      <div className="phone-preview-screen">
        <Icon strokeWidth={1.6} />
        {step === 1 && <strong>48 26</strong>}
        <span>{phone}</span>
      </div>
    </div>
    <span className="pair-preview-caption" aria-hidden="true">Pairing preview · {step + 1} of 3</span>
  </div>;
}

export function LandingBenefits() {
  const [step, setStep] = useState(0);
  function preview(index: number) {
    setStep(index);
    if (window.matchMedia("(max-width: 760px)").matches) {
      document.getElementById("pairing-preview")?.scrollIntoView({
        block: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  }

  return <section id="features" className="landing-shell landing-benefits" aria-labelledby="benefits-title">
    <div className="landing-feature-copy">
      <h2 id="benefits-title">Present from anywhere <em>in the room.</em></h2>
      <p>Use your phone as a microphone while you move around. There’s no app to install.</p>
      <ol className="pair-steps" aria-label="Preview phone setup">
        {steps.map(({ title, detail }, index) => <li key={title}>
          <button type="button" aria-pressed={index === step} aria-controls="pairing-preview"
            aria-describedby={`pair-step-${index}`} onClick={() => preview(index)}>
            <span aria-hidden="true">{index + 1}</span>{title}
          </button>
          <p id={`pair-step-${index}`}>{detail}</p>
        </li>)}
      </ol>
      <p className="phone-preview-tip">Keep the phone page open and the screen unlocked.</p>
    </div>
    <PhonePreview step={step} />
  </section>;
}
