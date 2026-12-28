import Link from "next/link";
import { Contact } from "@/features/landing/Contact";
import { GuidePage, Policy } from "@/features/landing/GuidePage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/privacy",
  "Privacy policy | Klydie",
  "How Klydie handles uploaded documents, live speech, transcripts, cookies and payments, and how to exercise your privacy rights.",
);

export default function PrivacyPage() {
  return <GuidePage page="privacy" title={<>Privacy <em>policy</em></>}
    intro={<>Klydie operates this service from Nigeria. This policy explains how we use personal data when you visit our site, try the demo or present a document.</>}>
    <Policy sections={[
      ["account", "Accounts and workspaces", <>
        <p>We use your name, email address and sign-in details to create your account, identify you to other members and manage access. When you sign in with Google, we receive your Google account identifier and profile information, including your verified email and any name Google provides. We ask you to complete or confirm your name.</p>
        <p>If a workspace invites you, its administrator supplies your email address. We keep membership, role and assignment records. For password sign-in, we store a protected password hash. If you contact support, we use your message and contact details to respond.</p>
      </>],
      ["documents", "Documents and access", <>
        <p>We process uploaded files, page images, text, speaker notes and summaries. We also create numerical representations of the content so that we can match your words to slides. We encrypt stored files, prepared slides, extracted content, these numerical representations and saved transcript passages. Our servers decrypt content to prepare and display slides and run matching.</p>
        <p>Only your signed-in account can open your personal documents in Klydie. In shared workspaces, active members can preview new uploads. Roles and assignments control who can present or edit. Workspace owners can access original files and saved transcript history. Removing access cannot recall a copy someone already downloaded.</p>
      </>],
      ["audio", "Microphones and transcripts", <>
        <p>When you enable a microphone, your browser requests permission if needed. A phone and presentation device may exchange network addresses to connect. Audio can travel directly between them or through a Klydie relay. Pairing alone does not start transcription.</p>
        <p>When you start following, we send speech to ElevenLabs for transcription. We use the text to choose slides and recognize commands. We save finalized passages with your presentation. Hold pauses listening, Resume continues the same transcript and Stop ends the session. You can also revoke microphone access in your browser.</p>
        <p>The public voice demo sends audio for transcription for up to five minutes. Klydie does not save the demo recording or transcript. Selecting a written example does not turn on your microphone.</p>
        <p>Automatic matches can be wrong. You can pause following and choose the slide yourself. Avoid capturing other people’s speech without permission.</p>
      </>],
      ["payments", "Payments and service activity", <>
        <p>Paystack processes payments. We use your billing email, amount, payment reference, status, plan and credit usage to apply payments, track balances and resolve disputes.</p>
        <p>Our systems log technical details such as IP addresses, request times, connection errors and actions on presentations. We use them to keep the service running, investigate problems and protect accounts.</p>
      </>],
      ["providers", "Why we use and share data", <>
        <p>We use account, document, speech and payment data to provide services you request under our <Link href="/terms">terms of use</Link>. We rely on legitimate interests to prevent abuse and troubleshoot failures, subject to your rights. We keep records when the law requires it. Where we rely on consent, you can withdraw it at any time.</p>
        <p>Our providers help us host the site, store and convert documents, deliver workspace emails, authenticate users, process payments and transcribe speech. We use OpenAI to analyze slide content and help match relevant speech text. These providers can process the readable information needed for their tasks.</p>
        <p>Providers may process information outside Nigeria. You can contact us for information about transfer destinations and safeguards. We may disclose information to authorities when the law requires it.</p>
      </>],
      ["cookies", "Cookies and advertising", <>
        <p>We use cookies to keep you signed in and renew your session. Blocking them can prevent access to your workspace. You can remove cookies in your browser settings.</p>
        <p>Our site loads Google AdSense. Google and other advertising partners may receive your IP address, browser information and page address. They may use cookies and similar tools to serve and measure ads, including personalized ads based on visits to this and other sites.</p>
        <p>Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses data on partner sites</a>. You can manage personalization in <a href="https://adssettings.google.com/">Google Ad Settings</a> and control third-party cookies in your browser.</p>
      </>],
      ["retention", "Retention and deletion", <>
        <p>We keep documents and transcripts available while they remain in your workspace. Deleting a presentation removes its transcript history and schedules the associated files for cleanup. Temporary copies, backups and provider records may remain until their separate retention periods end.</p>
        <p>We keep account data while you use your account. After closure, we may retain transaction records, support correspondence and security logs as needed to meet legal obligations, resolve disputes or investigate misuse. To request account deletion, email <Contact purpose="privacy" />.</p>
      </>],
      ["rights", "Your rights and contact", <>
        <p>You can request access to your personal data, corrections, deletion, a portable copy or limits on processing. You can also object to processing, challenge an automated decision that affects you or withdraw consent. Some rights depend on the circumstances and applicable law.</p>
        <p>Contact Klydie in Nigeria at <Contact purpose="privacy" />. Describe the request and the account or workspace involved. We may need to confirm your identity. Please leave out passwords and pairing codes.</p>
        <p>You can also lodge a complaint with the <a href="https://ndpc.gov.ng/">Nigeria Data Protection Commission</a> or your local data protection authority. We will post changes to this policy here and update the date above.</p>
      </>],
    ]} />
  </GuidePage>;
}
