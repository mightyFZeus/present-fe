"use client";

import { useState } from "react";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { Contact } from "./Contact";
import { PublicIntro } from "./PublicIntro";

const topics = [
  {
    title: "Getting started",
    questions: [
      [
        "How do I present my first document?",
        "Sign in and open the workspace where you want to keep the presentation. Select Choose a file or drag your document into the upload area. If you’re using a shared workspace, check who can preview the file before you upload it.",
        "Wait until the presentation shows Ready, then open it. Look through the slide previews and select the slide where you want to begin. Choose your laptop microphone or connect your phone before you share your screen.",
        "Select Start following and allow microphone access if prompted. Explain a point from another slide in your own words. Klydie can bring up that slide as you speak. Try a short rehearsal before you invite the audience in.",
      ],
      [
        "Which files can I upload?",
        "Klydie accepts PDF, PowerPoint (PPT or PPTX), Word (DOC or DOCX), OpenDocument (ODT or ODP), RTF, TXT and Markdown (MD) files. Each upload can be up to 30 MB and contain up to 50 pages or slides.",
        "For a report with precise page breaks, export a PDF first. Open it on your device and check that headings, charts and captions appear together. For a PowerPoint deck, make sure that each point makes sense as a still slide.",
        "If you only plan to discuss a few sections of a long document, save those pages in a separate file. Include the cover or section titles you need to give the audience context.",
      ],
      [
        "Why did my upload fail?",
        "Open the file on your device first. Make sure it contains content, uses a supported format and fits both limits of 30 MB and 50 pages or slides. If the filename is unusually long, shorten it and keep its extension.",
        "If the file requires a password, export an unlocked copy that you’re authorized to share. If it’s too large, compress large images or split the document into sections. Changing the filename extension alone won’t convert the document.",
        "Try the new copy. If it still fails, tell support the file type, size, page count and exact error. Mention whether the failure happened during upload or while Klydie prepared the slides. Leave private documents out of the email.",
      ],
    ],
  },
  {
    title: "Slide matching and controls",
    questions: [
      [
        "Do I have to read the slide word for word?",
        "No. Klydie compares the meaning of your explanation with the ideas in your slides. You can tell a story, give an example or answer a question in your own words. You don’t need to pause between sentences for a slide to change.",
        "For example, the title might be “Repeat buyers.” Saying “Three in four customers came back to place a second order” gives Klydie a reason to show that chart, even if you’re several slides ahead.",
        "If two slides make a similar point, mention the date, place or result that sets them apart. When the match is unclear, Klydie can stay on the current slide. You can always name the slide number.",
      ],
      [
        "How can I move to a specific slide or pause?",
        "While following is active, say “Next slide” to move forward once or “Go to slide three” to jump to a particular slide. Use the number in the presentation preview. A cover or title slide counts as slide one.",
        "Select Hold when you want a slide to stay visible during a question or group discussion. Klydie pauses listening. You can still use the arrow keys or choose a thumbnail to show another slide.",
        "Select Resume following on the laptop or Resume on a connected phone to continue the same session. If you’re finished, select Stop. Starting again after Stop begins a new session.",
      ],
      [
        "What if the slides stop moving?",
        "First, check whether you see Resume following. If you do, following is paused. Resume it, then say a full sentence and watch the microphone level. If the level stays flat, move closer to the microphone or check which input is active.",
        "If your speech appears on screen but the slide stays put, describe a detail that belongs to the slide you want. For example, say “Online orders doubled in June” instead of “Let’s look at the next result.”",
        "Try “Next slide” to test a direct command. If Klydie still doesn’t respond, check your internet connection and microphone permissions. Use the slide thumbnails or arrow keys to keep presenting while you resolve the issue.",
      ],
      [
        "Where can I find the transcript?",
        "If you own the workspace, open the presentation and look for Session transcripts. Choose the session by date and time. Select View to read the transcript in Klydie or Download to save a text file.",
        "Hold and Resume keep your speech in the same transcript. Stop ends that session. If you ran a rehearsal before the talk, look for the later start time so you download the talk you intended to share.",
        "If a session is missing, refresh the list or select Load more sessions to find an older one. Only finalized speech appears in the transcript, so a session that ended before Klydie captured a passage can be empty.",
      ],
    ],
  },
  {
    title: "Phone and laptop microphones",
    questions: [
      [
        "How do I connect my phone?",
        "Open the presentation on your laptop and choose Use phone as microphone before sharing your screen. Scan the QR code with your phone, or open klydie.com/mic in its browser and enter the six-digit code.",
        "Tap Connect phone. Both screens then show four digits. Compare them and approve the request on the laptop only if they match. If they differ, reject the request and start again with a fresh code.",
        "On the phone, tap Enable microphone and allow access. Speak at your normal volume and check the level before you start following. Leave the phone page open so your browser can keep sending audio.",
      ],
      [
        "Can I control following from my phone?",
        "Yes. With a direct connection, you can start following, pause, resume and stop from your phone. After pairing, enable the microphone and speak briefly to check the level. Tap Start following when you’re ready to begin.",
        "Tap Hold when you want to leave a slide up for discussion. Tap Resume when you’re ready to speak again. If you see Test microphone, use it to check the input before you continue.",
        "If the controls don’t appear on your phone, use the presentation controls on your laptop. You can keep using your phone for audio while it’s connected. Use Stop when you want to end the session.",
      ],
      [
        "Why does the microphone stop when my phone locks?",
        "Some phone browsers pause microphone access when you lock the screen or switch to another app. The phone can still look connected while audio has stopped. For the most reliable results, keep the microphone page visible and the screen unlocked.",
        "Unlock the phone and return to the microphone page. If following is on hold, tap Resume. If you see Test microphone, speak and check the level before you continue.",
        "If the connection ended, pause screen sharing and select Reconnect phone on your laptop to get a fresh code. If you need to continue right away, choose Use laptop microphone and allow access when prompted.",
      ],
      [
        "What if the browser blocks microphone access?",
        "Open the site permissions for Klydie in the browser on the device you’re using as a microphone. Set microphone access to Allow. If you’re using a phone for audio, check the phone’s browser first.",
        "Your device also controls whether the browser can use the microphone. Check the browser’s microphone permission in your device settings. Close any call or recording app that’s using the same input.",
        "Return to Klydie and try again. If you can choose an input, select the one you’re speaking into and check the level. A connected headset can have its own microphone, so test it before you present.",
      ],
    ],
  },
  {
    title: "Accounts and workspaces",
    questions: [
      [
        "Why am I asked for my name after Google sign-in?",
        "Klydie asks for a first and last name when you create an account with Google. You can also see this screen on an existing account if one of those names is missing.",
        "Review both fields. If Google supplied a name, you can correct it before you continue. Fill in any missing name and select Save and continue to open your workspace.",
        "If you leave before saving, Klydie asks again when you return. If the suggested name belongs to a different account, select Sign out and choose the Google account you intended to use.",
      ],
      [
        "Who can view my documents?",
        "Only you can view documents in your personal workspace when you’re signed in. Use it for private drafts, notes or presentations that you don’t want other people in your team to see.",
        "In a shared workspace, active members can preview new uploads. Assignments determine which presentations a Member can present. Leaving someone off the presenter list still allows them to preview the file.",
        "Before you upload, check the workspace name and the privacy message beside the file picker. If a document is private, switch to your personal workspace first. You can invite people only in a shared workspace.",
      ],
    ],
  },
  {
    title: "Payments and credits",
    questions: [
      [
        "How do I use my 75 free credits?",
        "Upload a document to your personal workspace. Once it’s ready, open it and select Start following to rehearse with your own slides.",
        "Your welcome credits cover both preparing new documents and following your voice. You can use them across several presentations.",
        "Open your profile and check Credits remaining to see your balance. Signing in again or accepting a workspace invitation won’t add more welcome credits.",
      ],
      [
        "Can I rehearse with the same slides more than once?",
        "Yes. Open the saved deck in your workspace each time you practice. Reopening it is free.",
        "Klydie uses credits while it follows your voice, even during rehearsal. Select Hold when you take a break and Resume following when you’re ready.",
        "If you edit the original file, upload the revised version. Klydie will use credits to prepare the new slides.",
      ],
      [
        "Do plans renew automatically?",
        "No. To renew, choose a plan and pay for the next month.",
        "Your monthly credits last until the end of the billing period. You can check the date in Billing.",
        "If you need more credits before then, select Add credits in your profile. Those credits last 12 months from the date of purchase.",
      ],
      [
        "I paid but my balance hasn’t changed. What do I do?",
        "Check your payment status. If the payment is pending, Klydie checks for confirmation automatically. If the status won’t load, select Try again.",
        "Once Klydie confirms payment, make sure you’re in the account and workspace you paid for. In your profile, select Refresh credit balance beside Credits remaining.",
        "If your credits are still missing, contact support before paying again. Include the payment reference, amount and date. Leave out bank details, passwords and verification codes.",
      ],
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
      questions: questions.filter((entry) => {
        const text = [title, ...entry].join(" ").toLowerCase();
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
              {questions.map(([question, ...answer]) => <details key={question} name="support-question"
                onToggle={({ currentTarget }) => {
                  if (!currentTarget.open) return;
                  const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
                  if (currentTarget.getBoundingClientRect().top < top) {
                    currentTarget.scrollIntoView({ block: "start" });
                  }
                }}>
                <summary>{question}<Plus size={19} aria-hidden="true" /></summary>
                {answer.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </details>)}
            </div>
          </section>)}
        </div>
      </div>
    </div>
  </>;
}
