import { Plus } from "lucide-react";

const questions = [
  {
    title: "Can I try Klydie for free?",
    answer: "Yes. Try the sample slides here without signing in. For your own documents, sign in to see your credit balance. You can buy credits without a subscription.",
  },
  {
    title: "What can I upload?",
    answer: "Upload PDF, PowerPoint (PPTX or PPT), Word (DOCX or DOC), OpenDocument (ODT or ODP), RTF, TXT or Markdown (MD) files. Each file can be up to 30 MB and 50 pages or slides.",
  },
  {
    title: "Are my documents secure?",
    answer: "Klydie encrypts stored documents. Only your signed-in account can open files in your personal workspace. Shared workspace permissions control access to shared files. Klydie and its service providers process content to prepare your slides and match them to your speech.",
  },
  {
    title: "Do I need to read the slides word for word?",
    answer: "No. Explain the idea in your own words. If the match is unclear, Klydie stays on the current slide. You can give a voice command or choose a slide yourself.",
  },
  {
    title: "Can I use my phone as a microphone?",
    answer: "Yes. Choose Use phone as microphone on your laptop. Scan the QR code and approve only if the numbers match. With a direct connection, you can control following from your phone too.",
  },
  {
    title: "When is my microphone on?",
    answer: "The sample listens only after you select Try with mic and allow access. It sends audio to ElevenLabs for up to five minutes. Klydie saves no demo recording or transcript. Select Stop mic or scroll away to stop. In your own presentation, Klydie saves a transcript while following. Hold pauses listening and Stop ends the session.",
  },
  {
    title: "Does Klydie need an internet connection?",
    answer: "Yes. Stay connected while Klydie uploads and prepares your document and while it follows your speech.",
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
