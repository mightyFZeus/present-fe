import { AnalyticsSettings } from "@/features/analytics/AnalyticsConsent";
import { Contact } from "@/features/landing/Contact";
import { GuidePage, Policy, PolicyTable } from "@/features/landing/GuidePage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/privacy",
  "Privacy policy | Klydie",
  "How Klydie handles uploaded documents, live speech, transcripts, cookies and payments, and how to exercise your privacy rights.",
);

export default function PrivacyPage() {
  return <GuidePage page="privacy" title={<>Klydie Privacy <em>Policy</em></>}>
    <Policy sections={[
      ["about", "Who we are", <>
        <p>Klydie (“we”, “us”) operates from Nigeria. This policy explains how we handle personal data when you visit klydie.com, try the voice demo, create an account or present a document. We process personal data under the Nigeria Data Protection Act 2023 (NDPA) and other data protection laws that apply to you.</p>
        <p>We decide how account, payment, security and website data is used. Where an organisation uploads documents or records speech in its workspace, that organisation may be the data controller for the content and we process it on its behalf.</p>
      </>],
      ["account", "Data we collect", <>
        <ul>
          <li><strong>Account data:</strong> your name, email address and sign-in details. Password sign-in uses a stored password hash. Google sign-in gives us your Google account identifier and profile information, including your verified email and any name Google provides.</li>
          <li><strong>Workspace data:</strong> invitations, membership, roles and presentation assignments. A workspace administrator may give us your email address.</li>
          <li><strong>Content:</strong> uploaded files, page images, text, speaker notes, summaries, and numerical representations of content used to match your words to slides.</li>
          <li><strong>Speech and transcripts:</strong> audio sent for transcription while you follow a presentation, and the finalised transcript passages saved with it.</li>
          <li id="payments"><strong>Payment data:</strong> billing email, amount, payment reference, status, plan and credit usage.</li>
          <li><strong>Technical data:</strong> IP address, browser information, request times, connection errors and actions on presentations.</li>
          <li><strong>Support data:</strong> your messages and contact details.</li>
        </ul>
        <p>Please do not upload sensitive personal data (such as health, religious belief, biometric or political information) unless you have a lawful basis to do so. We do not use your voice to identify you.</p>
      </>],
      ["audio", "Microphones and transcripts", <>
        <p>Your browser asks for permission before we can use a microphone. A phone and a presentation device may exchange network addresses to connect, and audio may travel directly between them or through a Klydie relay. Pairing alone does not start transcription.</p>
        <p>When you start following, we send your speech to a transcription service. We use the text to choose slides, recognise commands and keep a presentation transcript. Hold pauses listening, Resume continues the same transcript and Stop ends the session. You can also withdraw microphone access in your browser.</p>
        <p>The public voice demo sends audio for transcription. Klydie does not save the demo recording or transcript. Choosing a written example does not turn on your microphone.</p>
        <p>Your microphone may capture other people. You are responsible for telling them and obtaining any consent the law requires.</p>
      </>],
      ["data-use", "How and why we use data", <>
        <PolicyTable
          columns={["Purpose", "Data", "Lawful basis"]}
          rows={[
            ["Creating and managing accounts and workspaces", "Account and workspace data", "Contract"],
            ["Preparing, displaying and following presentations", "Content, speech, transcripts", "Contract"],
            ["Taking payments and tracking credits", "Payment data", "Contract and legal obligation"],
            ["Security, abuse prevention and troubleshooting", "Technical data", "Legitimate interests"],
            ["Measuring visits and feature use", "Page views and actions you choose to share", "Consent"],
            ["Answering support requests", "Support data", "Contract and legitimate interests"],
            ["Meeting legal duties", "Data the law requires", "Legal obligation"],
          ]}
        />
        <p>Matching your speech to slides is automated and can be wrong. You can override it at any time, and it does not produce legal or similarly significant effects on you.</p>
        <p>We do not use your content, audio or transcripts to train AI models.</p>
      </>],
      ["documents", "Who can see your content", <>
        <p>In Klydie, only your signed-in account can open your personal documents. In shared workspaces, active members can preview new uploads. Roles and assignments control who can present or edit. Workspace owners can access original files and saved transcript history. Removing someone’s access cannot recall copies they have already downloaded.</p>
      </>],
      ["providers", "When we may disclose data", <>
        <p>We do not sell your documents, audio or transcripts.</p>
        <p>We may disclose data when the law or a valid court order requires it, to protect users or the public, or to a buyer or successor if our business is merged or sold. If our business is merged or sold, this policy continues to apply until you are told otherwise.</p>
      </>],
      ["transfers", "International transfers", <>
        <p>Some of your data may be processed outside Nigeria. We transfer personal data only where the NDPA allows it, for example to a recipient with adequate protection, under appropriate contractual safeguards, or where another lawful ground in the Act applies. Contact us for details of destinations and safeguards.</p>
      </>],
      ["security", "Security", <>
        <p>We encrypt stored files, prepared slides, extracted content, numerical representations and saved transcript passages. Our servers decrypt content when needed to prepare, display and match slides, so this is not end-to-end encryption. No online service is completely secure. Keep your password and pairing codes private.</p>
        <p>If a personal data breach is likely to put people’s rights at risk, we will notify the Nigeria Data Protection Commission (NDPC) within 72 hours of becoming aware of it. Where the risk to you is high, we will tell you immediately.</p>
      </>],
      ["retention", "Retention and deletion", <>
        <p>When you delete a presentation, it disappears from your workspace along with its transcript history. We schedule the stored files for deletion. This does not remove copies people have already downloaded or received by email.</p>
        <p>To close your account, email <Contact purpose="privacy" />.</p>
      </>],
      ["cookies", "Cookies and analytics", <>
        <p>We use essential cookies to keep you signed in and renew your session. Blocking them can stop your workspace from working.</p>
        <p>If you allow analytics, Google Analytics uses cookies to measure visits and returning visitors. Cloudflare Web Analytics measures public page visits and performance without cookies. These tools help us understand which sites send visitors here and which pages they use.</p>
        <p>We also count actions such as playing the demo, completing your profile, uploading a file, starting live following and subscribing. We don’t send these tools your name, email, file names, slide content, audio, transcripts or payment details.</p>
        <p>We remember your choice in this browser. You can change it here at any time. Declining analytics won’t affect your presentations.</p>
        <AnalyticsSettings />
      </>],
      ["children", "Children", <>
        <p>Klydie accounts are for people aged 18 or over. A younger person may use Klydie only with the consent and supervision of a parent or guardian. If you believe a child has given us personal data without that consent, contact us and we will delete it.</p>
      </>],
      ["rights", "Your rights", <>
        <p>Depending on the law that applies, you can ask to access, correct or delete your data, receive a portable copy, restrict or object to processing, challenge an automated decision, or withdraw consent. Withdrawing consent does not affect earlier processing.</p>
        <p>Email <Contact purpose="privacy" /> with your request and the account or workspace involved. We may need to confirm your identity. We aim to respond within 30 days and will tell you if we need longer. Do not send passwords or pairing codes. If your request concerns content controlled by an organisation’s workspace, we may refer you to that organisation.</p>
        <p>You may complain to the <a href="https://ndpc.gov.ng/">NDPC</a> or your local data protection authority.</p>
      </>],
      ["changes", "Changes", <>
        <p>We will post changes here and update the date above. If a change materially affects your rights, we will notify you by email or in Klydie before it takes effect, and ask for consent where the law requires it.</p>
      </>],
      ["contact", "Contact", <>
        <p>For privacy questions or requests, email <Contact purpose="privacy" />.</p>
        <p>Klydie, Nigeria</p>
      </>],
    ]} />
  </GuidePage>;
}
