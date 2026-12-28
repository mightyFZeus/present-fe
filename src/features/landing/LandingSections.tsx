import { AudioLines, FileUp, LockKeyhole, Mic, UserRound, UsersRound } from "lucide-react";

const steps = [
  {
    Icon: FileUp,
    title: "Upload your document",
    body: "Use a PDF, PowerPoint deck or Word document up to 30 MB and 50 pages or slides.",
  },
  {
    Icon: Mic,
    title: "Choose your microphone",
    body: "Use your laptop or connect your phone. Select Start following when you’re ready.",
  },
  {
    Icon: AudioLines,
    title: "Speak in your own words",
    body: "Explain a point or revisit an earlier idea. Klydie looks for the slide that matches what you say.",
  },
];

export function HowItWorks() {
  return <section id="how-it-works" className="landing-paper" aria-labelledby="how-title">
    <div className="landing-shell landing-how-section">
      <h2 id="how-title">How it <em>works.</em></h2>
      <ol className="landing-steps">
        {steps.map(({ Icon, title, body }, index) => <li key={title}>
          <div className="step-marker" aria-hidden="true">
            <span>0{index + 1}</span><Icon size={25} strokeWidth={1.6} />
          </div>
          <h3>{title}</h3>
          <p>{body}</p>
        </li>)}
      </ol>
    </div>
  </section>;
}

export function PrivacySection() {
  return <section id="privacy" className="landing-paper" aria-labelledby="privacy-title">
    <div className="landing-shell landing-privacy">
      <div className="landing-feature-copy">
        <h2 id="privacy-title">Your work <em>stays yours.</em></h2>
        <p><LockKeyhole size={20} aria-hidden="true" />Klydie encrypts your documents in storage.</p>
      </div>
      <dl>
        <dt><UserRound aria-hidden="true" />Personal workspace</dt>
        <dd>Only you can view these documents in Klydie. Sign in to your account to open them.</dd>
        <dt><UsersRound aria-hidden="true" />Shared workspace</dt>
        <dd>Active members can preview new uploads. Roles and assignments control who can present them.</dd>
      </dl>
    </div>
  </section>;
}

const occasions = [
  ["Business pitches", "When an investor asks about revenue, go back to the numbers as you explain them."],
  ["Teaching", "Return to a diagram when a student asks how the parts fit together."],
  ["Conferences", "Walk across the stage with your phone as your mic. Keep your eyes on the audience."],
  ["Training", "Hold a slide during an exercise and resume when everyone is ready."],
];

export function UseCasesSection() {
  return <section className="landing-shell landing-uses" aria-labelledby="uses-title">
    <h2 id="uses-title">Built for the way <em>you present.</em></h2>
    <ul>
      {occasions.map(([title, body]) => <li key={title}>
        <h3>{title}</h3>
        <p>{body}</p>
      </li>)}
    </ul>
  </section>;
}
