import Link from "next/link";
import { Contact } from "@/features/landing/Contact";
import { GuidePage, Policy } from "@/features/landing/GuidePage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/terms",
  "Terms of use | Klydie",
  "Read the terms for using Klydie, including accounts, content ownership, microphone use, plan credits, payments and cancellations.",
);

export default function TermsPage() {
  return <GuidePage page="terms" title={<>Klydie Terms of <em>Use</em></>}>
    <Policy sections={[
      ["agreement", "Agreement", <>
        <p>These terms are a contract between you and Klydie (“we”, “us”), based in Nigeria. They govern klydie.com, its demos and the Klydie presentation service. By creating an account or using Klydie, you accept them. Our <Link href="/privacy">Privacy Policy</Link> explains how we handle personal data. If you do not agree, do not use Klydie.</p>
        <p>If you use Klydie for an organisation, you confirm that you may accept these terms for it, and “you” includes that organisation.</p>
      </>],
      ["accounts", "Eligibility and accounts", <>
        <p>You must be at least 18, or use Klydie with the consent and supervision of a parent or guardian who accepts these terms. Give accurate account details, keep your sign-in details private and tell us promptly about unauthorised use. You are responsible for activity on your account that results from your failure to protect it.</p>
      </>],
      ["service", "The service", <>
        <p>Klydie prepares your documents as slides, listens while you present and moves to matching slides. Subject to these terms, we give you a limited, non-exclusive, non-transferable right to use it. Features and plan limits, including file size and page limits, are described on our <Link href="/pricing">pricing page</Link>.</p>
      </>],
      ["content", "Your content", <>
        <p>You keep all rights in your presentations, speech, transcripts and other content. You give us a non-exclusive, worldwide, royalty-free permission to store, copy, convert, analyse, transcribe and display it only as needed to provide, secure and support the service, including through our service providers. This permission ends when the content is deleted, except for backup copies until they expire and records we must keep by law.</p>
        <p>You confirm that you have the right to upload and present your content and that doing so does not break the law or infringe anyone’s rights. Keep your own copy of important files. Klydie is not a backup or archive service.</p>
      </>],
      ["workspaces", "Workspaces", <>
        <p>Workspace owners control membership, roles and assignments. Active members can preview new shared uploads, and owners can access original files and saved transcript history. An organisation that runs a workspace is responsible for its members’ use, for telling them what owners can see and for removing access that is no longer needed. An administrator may change or remove your access.</p>
      </>],
      ["presenting", "Recording, microphones and consent", <>
        <p>Before you start following, tell people whose speech the microphone may capture and obtain any consent the law requires. Keep pairing codes private and approve a phone only if the numbers on both screens match. Do not use Klydie to record or monitor anyone secretly.</p>
      </>],
      ["accuracy", "Accuracy of automated features", <>
        <p>Transcripts, summaries, commands and slide matches are produced by automated tools and can be wrong or late. Poor connections, background noise or a locked phone can interrupt following. Review important material before presenting, keep your original file available and be ready to change slides manually. Do not rely on Klydie where an error could cause injury or serious loss.</p>
      </>],
      ["billing", "Plans, credits and payments", <>
        <p>Prices are in Nigerian naira in Nigeria and US dollars elsewhere. Check the amount, credit allowance and billing period before paying. Your payment is also subject to the payment processor’s terms.</p>
        <ul>
          <li><strong>No automatic renewal.</strong> A monthly plan needs a new payment for each cycle. To stop, do not make the next payment.</li>
          <li><strong>Credit use.</strong> You use credits to prepare documents and for live following. Reopening a prepared deck is free. Trial rates may differ.</li>
          <li><strong>Expiry.</strong> Unused plan credits expire at the end of the billing cycle. Separately purchased credits expire 12 months after purchase. Plan credits are used first.</li>
          <li><strong>Running out.</strong> Paid preparation or live following may stop when your credits run out, including during a presentation. Check your balance beforehand.</li>
          <li><strong>Plan changes.</strong> You may upgrade during a cycle after reviewing the price and added credits. A downgrade can be made after the cycle ends.</li>
          <li><strong>Price changes.</strong> New prices apply only to purchases made after they are published. Custom plans follow their written agreement.</li>
        </ul>
        <p>Credits have no cash value and cannot be transferred, except where the law requires otherwise.</p>
      </>],
      ["refunds", "Refunds", <>
        <p>Contact <Contact purpose="support" /> with the payment reference and date. We will refund duplicate or incorrect charges. Where a fault on our side uses credits without delivering the service, we will restore them or refund their value.</p>
        <p>We review other requests fairly, taking into account how many credits have been used. If we permanently discontinue the service, we will refund the unused part of what you paid.</p>
        <p>Nothing in this section limits your rights under the Federal Competition and Consumer Protection Act 2018 (FCCPA) or other consumer law.</p>
      </>],
      ["conduct", "Acceptable use", <>
        <p>You must not:</p>
        <ul>
          <li>break the law, harass or impersonate anyone, or infringe intellectual property or privacy rights;</li>
          <li>upload malware, unlawful material or content that sexually exploits children or incites violence or hatred;</li>
          <li>access another person’s account, workspace or documents without permission;</li>
          <li>bypass credit, plan or security limits, or create accounts in bulk;</li>
          <li>probe, scrape, overload or disrupt the service;</li>
          <li>copy, resell or reverse engineer the service, except where the law permits it.</li>
        </ul>
      </>],
      ["property", "Our intellectual property and feedback", <>
        <p>Klydie, including its software, design, name and logos, belongs to us or our licensors. These terms give you no ownership of it. If you send suggestions, we may use them without payment or obligation. This does not give us rights in your presentations or other content.</p>
      </>],
      ["beta", "Beta features", <>
        <p>Features marked “beta” or “preview” may change, fail or be withdrawn.</p>
      </>],
      ["access", "Suspension, termination and closure", <>
        <p>You may stop using Klydie at any time and request account closure at <Contact purpose="support" />.</p>
        <p>We may restrict or close an account for a serious or repeated breach, nonpayment, a security risk or a legal requirement. Where practical and lawful, we will give notice, explain why and let you respond.</p>
        <p>Where it is safe and lawful, we will give you a reasonable opportunity to retrieve your content. Sections that by their nature should continue, including sections <a href="#content">4</a>, <a href="#property">11</a> and <a href="#warranties">14</a> to <a href="#questions">17</a>, survive closure.</p>
      </>],
      ["warranties", "Availability and warranties", <>
        <p><strong>PLEASE READ THIS SECTION.</strong> We will provide Klydie with reasonable care and skill. We may interrupt it for maintenance, security or reasons outside our control. <strong>To the extent the law allows, Klydie is provided “as is” and “as available”, and we do not promise that it will be uninterrupted or error-free, or that automated results will be accurate.</strong> This does not remove any warranty or right that the law does not allow us to exclude.</p>
      </>],
      ["liability", "Limitation of liability", <>
        <p><strong>PLEASE READ THIS SECTION.</strong></p>
        <p><strong>To the extent the law allows, we are not liable for indirect or consequential loss, or for loss of profit, business, goodwill or opportunity.</strong></p>
        <p>These limits do not apply to liability for fraud, gross negligence, wilful misconduct, death or personal injury, breach of data protection law, or anything else that cannot legally be limited.</p>
      </>],
      ["indemnity", "Indemnity", <>
        <p>To the extent the law allows, you will compensate us for reasonable losses and costs from a third-party claim caused by your content, your unlawful recording or your breach of these terms. This does not cover losses caused by our own breach or negligence. We will tell you about the claim promptly and let you take part in the response.</p>
      </>],
      ["questions", "Disputes and governing law", <>
        <p>Contact <Contact purpose="support" /> first and give us 30 days to resolve the matter. Nigerian law governs these terms, and the courts of Nigeria have jurisdiction, subject to any mandatory rights and courts available to you where you live. You may complain to the Federal Competition and Consumer Protection Commission, the Nigeria Data Protection Commission or another competent authority at any time.</p>
      </>],
      ["general", "General", <>
        <p>We will post changes here and update the date. We will give at least 14 days’ notice of a change that materially reduces your rights, unless the law or security requires faster action. Changes do not apply retroactively. If you disagree, you may stop using Klydie and ask for a refund of unused paid value affected by the change.</p>
        <p>If part of these terms is unenforceable, the rest remains in effect. Delay in enforcing a term does not waive it. You may not transfer this agreement without our consent. We may transfer it to a successor to our business, without reducing your rights. These terms, the price and plan details shown at purchase and any signed custom agreement form the whole agreement. A signed custom agreement prevails if they conflict.</p>
      </>],
      ["contact", "Contact", <>
        <p><Contact purpose="support" /> · Klydie, Nigeria · <Link href="/support">Support centre</Link></p>
      </>],
    ]} />
  </GuidePage>;
}
