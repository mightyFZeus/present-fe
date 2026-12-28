"use client";

import { useState } from "react";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { Contact } from "./Contact";
import { PublicIntro } from "./PublicIntro";

const topics = [
  {
    title: "Getting started",
    questions: [
      ["How do I present my first document?", "Sign in and upload a file to your workspace. When it shows Ready, open the presentation, choose a microphone and select Start following. Allow microphone access when the browser asks."],
      ["Which files can I upload?", "Use PDF, PowerPoint (PPT or PPTX), Word (DOC or DOCX), OpenDocument (ODT or ODP), RTF, TXT or Markdown (MD). Each file can contain up to 50 pages or slides and must be 30 MB or smaller."],
      ["Why did my upload fail?", "Check the size, format and page count. Open the file on your device to make sure it works. If it needs a password, export a copy without one before uploading. For a long document, split it into smaller files."],
    ],
  },
  {
    title: "Slide matching and controls",
    questions: [
      ["Do I have to read the slide word for word?", "No. Describe a point in your own words. Klydie compares your speech with the deck and can return to an earlier slide. If the topic is unclear, Klydie can stay on the current slide."],
      ["How can I move to a specific slide or pause?", "Say “Next slide” or “Go to slide three.” To take a question, select Hold. Use the arrow keys or thumbnails to choose a slide, then select Resume. Stop ends the session."],
      ["What if the slides stop moving?", "Make sure following is active, your microphone shows a signal and your internet connection is working. Move closer to the mic, reduce background noise or switch inputs. Use the slide controls to keep presenting."],
      ["Where can I find the transcript?", "If you own the workspace, open the presentation and look under Session transcripts. Choose View transcript or Download transcript. Hold and Resume keep the same transcript."],
    ],
  },
  {
    title: "Phone and laptop microphones",
    questions: [
      ["How do I connect my phone?", "Before sharing your screen, select Use phone as microphone. Scan the QR code or open klydie.com/mic and enter the six-digit code. Tap Connect phone. Approve only if both screens show the same four digits. Tap Enable microphone and allow access."],
      ["Can I control following from my phone?", "Yes. On a direct connection, use Start following, Hold, Resume or Stop on your phone. If those controls don’t appear, use your laptop."],
      ["Why does the microphone stop when my phone locks?", "The browser can pause the microphone when you lock your phone or switch apps. Keep the page open and the screen unlocked. If the connection ends, select Reconnect phone for a fresh code or Use laptop microphone to continue."],
      ["What if the browser blocks microphone access?", "In your browser’s site settings, allow microphone access for Klydie. Make sure the device also allows the browser to use the microphone. Close other apps that use it, then retry."],
    ],
  },
  {
    title: "Accounts and workspaces",
    questions: [
      ["Why am I asked for my name after Google sign-in?", "New Google accounts and accounts with a missing name need a first and last name. Review the names, correct them if needed and save to open your workspace."],
      ["Who can view my documents?", "Your personal workspace is private to your signed-in account. Active members of a shared workspace can preview new uploads. Roles and assignments control who can present or edit. Invitations are available in shared workspaces."],
    ],
  },
  {
    title: "Payments and credits",
    questions: [
      ["How much time do my credits cover?", "Paid credits cover one prepared page per credit and one live minute per five credits. For example, after you prepare 20 pages with 100 credits, 80 credits remain for 16 live minutes. You can reuse the prepared deck."],
      ["Do plans renew automatically?", "No. You pay by bank transfer through Paystack for each month. Unused plan credits expire when that billing period ends. Extra credits bought separately expire 12 months after purchase."],
      ["I paid but my balance hasn’t changed. What do I do?", "Check the payment status and make sure you signed in to the account you used to pay. If the transfer succeeded but the balance is still missing, email support with the payment reference, amount and date before you pay again."],
    ],
  },
];

export function SupportTopics() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const words = search.toLowerCase().trim().split(/\s+/);
  const results = topics.filter(({ title }) => !selected || title === selected)
    .map(({ title, questions }) => ({
      title,
      questions: questions.filter(([question, answer]) => {
        const text = `${title} ${question} ${answer}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    })).filter(({ questions }) => questions.length > 0);
  const count = results.reduce((sum, topic) => sum + topic.questions.length, 0);

  function selectTopic(title: string, control: HTMLButtonElement | HTMLSelectElement) {
    setSearch("");
    setSelected(title);
    const layout = control.closest(".guide-layout");
    if (layout && layout.getBoundingClientRect().top < 0) {
      layout.scrollIntoView({ block: "start" });
    }
  }

  return <>
    <PublicIntro page="support" title={<>How can we <em>help?</em></>}>
      <label className="support-search">
        <Search size={20} aria-hidden="true" />
        <input type="search" aria-label="Search support" placeholder="Search questions and answers"
          value={search} onChange={(event) => {
            setSelected("");
            setSearch(event.currentTarget.value);
          }} />
      </label>
      <Contact purpose="support" className="support-direct">
        Email support <ArrowUpRight size={17} aria-hidden="true" />
      </Contact>
    </PublicIntro>
    <div className="landing-paper">
      <div className="landing-shell guide-layout">
        <div className="guide-index" role="group" aria-label="Filter by topic">
          <h2>Browse by <em>topic.</em></h2>
          {["", ...topics.map(({ title }) => title)].map((title) =>
            <button type="button" key={title} aria-controls="support-answers"
              aria-pressed={selected === title} onClick={(event) => selectTopic(title, event.currentTarget)}>
              {title || "All topics"}
            </button>
          )}
          <select className="guide-mobile" aria-label="Filter by topic"
            value={selected} onChange={(event) => selectTopic(event.currentTarget.value, event.currentTarget)}>
            <option value="">All topics</option>
            {topics.map(({ title }) => <option key={title}>{title}</option>)}
          </select>
        </div>
        <div className="support-topics" id="support-answers" data-filtered={!!selected}>
          <div role="status">
            {search.trim() && (count ? `${count} ${count === 1 ? "answer" : "answers"} found`
              : "No matching questions. Try another word or email support.")}
          </div>
          {results.map(({ title, questions }) => <section key={title}>
            <h2>{title}</h2>
            <div className="landing-faq-list">
              {questions.map(([question, answer]) => <details key={question}>
                <summary>{question}<Plus size={19} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>)}
            </div>
          </section>)}
        </div>
      </div>
    </div>
  </>;
}
