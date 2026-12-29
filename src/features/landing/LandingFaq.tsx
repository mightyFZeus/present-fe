import { Plus } from "lucide-react";

const questions = [
  {
    title: "Can I try Klydie for free?",
    answer: "Yes. Try the sample slides without signing in, or create a free account to rehearse with your own deck.",
  },
  {
    title: "What can I upload?",
    answer: "Upload PDF, PowerPoint (PPTX or PPT), Word (DOCX or DOC), OpenDocument (ODT or ODP), RTF, TXT or Markdown (MD) files. Each file can be up to 30 MB and 50 pages or slides.",
  },
  {
    title: "Are my documents secure?",
    answer: "Klydie encrypts your stored documents. Only you can open files in your personal workspace when you sign in. In a shared workspace, access depends on each member’s role and assignments. Klydie and its service providers process content to prepare your slides and match them to your speech.",
  },
  {
    title: "Do I need to read the slides word for word?",
    answer: "No. Explain the idea in your own words. If the match is unclear, Klydie stays on the current slide. You can give a voice command or choose a slide yourself.",
  },
  {
    title: "Can I use my phone as a microphone?",
    answer: "Yes. Select Use phone as microphone on your laptop and scan the QR code. Approve the phone if the numbers match, then enable its microphone. With a direct connection, you can also start, pause and resume following from your phone.",
  },
  {
    title: "When is my microphone on?",
    answer: "The demo listens only after you select Try with mic and allow access. Select Stop mic or scroll away to stop. We don’t save demo audio or transcripts. In your own presentation, Klydie saves a transcript while following. Hold pauses listening and Stop ends the session.",
  },
  {
    title: "Does Klydie need an internet connection?",
    answer: "Yes. Stay online while you upload your document and while Klydie follows your voice.",
  },
];

export function LandingFaq({
  items = questions,
  heading = "Common",
}: {
  items?: typeof questions;
  heading?: string;
} = {}) {
  return <section id="questions" className="landing-shell landing-faq-section" aria-labelledby="faq-title">
    <div><h2 id="faq-title" aria-label={`${heading} questions`}>{heading} <em>questions.</em></h2></div>
    <div className="landing-faq-list">
      {items.map((question) => <details key={question.title}>
        <summary>{question.title}<Plus size={19} aria-hidden="true" /></summary>
        <p>{question.answer}</p>
      </details>)}
    </div>
  </section>;
}
