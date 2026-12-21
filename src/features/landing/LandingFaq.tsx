import { Plus } from "lucide-react";

const questions = [
  {
    title: "What is Klydie?",
    answer: "Klydie is a web app for presenting documents and slide decks. It listens when you start Following and can show the slide that matches what you say. You can also ask for a slide by voice or change it manually.",
  },
  {
    title: "Can I try Klydie for free?",
    answer: "Yes. Try the sample slides on this page without signing in, or choose the Free plan to upload your own document and try voice following.",
  },
  {
    title: "Can I use my phone as a microphone?",
    answer: "Yes. Choose “Use phone as microphone” on your presentation device. Scan the QR code with your phone, connect and approve the matching number on your presentation device. Allow microphone access and start Following. Keep the phone page open because some browsers pause the microphone when you lock the screen.",
  },
  { title: "What can I upload?", answer: "Upload a PDF, PowerPoint (PPTX or PPT), Word (DOCX or DOC), OpenDocument (ODT or ODP), RTF, TXT or Markdown (MD) file. Each file can be up to 30 MB and contain up to 50 pages or slides." },
  { title: "Do I need to read my slides word for word?", answer: "No. Klydie prepares context from the content of your deck and matches your speech to the topic. You can explain an idea in your own words without writing a separate script or recording a rehearsal. Clear context helps the matching." },
  { title: "Which voice commands can I use?", answer: "Try “Go to slide three,” “Go to slide number 5,” or “Go to the slide about payments.” Use one complete command at a time while Following is active. Numbers refer to the slide’s position in your deck, and the requested slide or topic needs to exist in that presentation." },
  { title: "Can I still change slides myself?", answer: "Yes. Use the slide thumbnails, Previous and Next controls, or the viewer’s arrow keys. Manual navigation takes priority. Hold pauses Following, Resume starts it again, and Stop ends the live session." },
  { title: "What happens if a command or match is unclear?", answer: "Klydie keeps the current slide when a request is missing a target, out of range or ambiguous. You can repeat a clear command, continue explaining the topic, or choose a slide manually. Conservative checks also help avoid acting on quoted, negated or deferred commands." },
  { title: "How quickly do slides change?", answer: "Following responds to finalized speech and a clear slide match. Timing depends on your speech, connection and processing." },
  { title: "When is my microphone on?", answer: "The demos only listen when you select Try with mic and allow access. Klydie sends audio to ElevenLabs for up to five minutes. The demo only controls the sample slides. Klydie saves no recording or transcript. Select Stop mic or scroll away to stop. In a presentation, Start or Resume following turns the mic on with your permission. Hold or Stop turns it off." },
  { title: "Does Klydie need an internet connection?", answer: "Yes. This web version uses online services to prepare the deck, transcribe speech and match slides. You need a connection while uploading, preparing and Following." },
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
