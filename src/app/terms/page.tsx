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
  return <GuidePage page="terms" title={<>Terms of <em>use</em></>}
    intro="These terms govern your use of Klydie’s website, demos and presentation service. Klydie operates from Nigeria.">
    <Policy sections={[
      ["agreement", "Using Klydie", <>
        <p>By using Klydie, you agree to these terms. If you use Klydie for an organization, you must have permission to act for it. If you do not agree, please do not use the service.</p>
        <p>You must be able to enter into this agreement under the law that applies to you. Give us accurate account details, keep your sign-in information private and contact us if someone uses your account without permission.</p>
      </>],
      ["content", "Your content and team", <>
        <p>You keep your rights to your presentations and other content. You give Klydie permission to store, copy, convert, analyze, transcribe and display that content as needed to provide the service. This includes working with service providers as described in our <Link href="/privacy">privacy policy</Link>.</p>
        <p>Only upload or present material you have the right to use. Before uploading confidential information, choose the appropriate workspace. Active members can preview new shared uploads. Workspace owners can access saved transcripts and originals. If you manage a workspace, review membership and assignments regularly.</p>
      </>],
      ["presenting", "Live presentations", <>
        <p>Tell people when the microphone may capture their speech and obtain any permission the law requires. Keep pairing codes private. Approve a phone only if the numbers on both screens match.</p>
        <p>Transcripts, summaries and automatic slide matches can contain mistakes. Review important material before you present. You can pause following and select slides manually. A poor connection, background noise or a locked phone can interrupt following. Keep a copy of your original file available.</p>
      </>],
      ["billing", "Payments, credits and refunds", <>
        <p>Our <Link href="/pricing">pricing page</Link> lists prices in Nigerian naira. Review the amount, credit allowance and billing period at checkout. Paystack processes bank transfers. A monthly plan requires a new payment each cycle. We do not automatically charge you for another month.</p>
        <p>Paid preparation uses one credit per page. Live following uses five credits per minute of audio sent for transcription. Reusing a prepared deck costs no additional preparation credits. Trial credits can have different rates. When credits run out, paid processing or following may stop.</p>
        <p>Unused plan credits expire when that billing cycle ends. Credits purchased separately expire 12 months after purchase. Plan credits are used first. If you upgrade during a cycle, review the price and added credits before paying.</p>
        <p>To stop renewing, skip the next payment. For a payment error, cancellation or refund request, contact <Contact purpose="support" /> with the payment reference and date. We review requests under applicable consumer law. These terms do not limit your statutory rights.</p>
      </>],
      ["conduct", "Acceptable use", <>
        <p>Do not use Klydie for unlawful activity, harassment, impersonation or infringement of intellectual property or privacy rights. Do not access another person’s account or documents without permission, bypass usage limits, disrupt the service or upload harmful files.</p>
      </>],
      ["access", "Service and account access", <>
        <p>We may interrupt the service for maintenance or restrict access to address abuse, nonpayment, security risks or legal requirements. A workspace administrator can also change your permissions. Save any files or transcripts you need before leaving a workspace or closing your account.</p>
        <p>You can stop using Klydie at any time. To request account closure, email <Contact purpose="privacy" />. Our privacy policy explains what happens to stored information.</p>
      </>],
      ["questions", "Changes and disputes", <>
        <p>We will post changes to these terms here and update the date above. If you disagree with a change, you can stop using the service. Nigerian law governs these terms, subject to any mandatory protections that apply where you live.</p>
        <p>For help, visit the <Link href="/support">support center</Link> or contact Klydie in Nigeria at <Contact purpose="support" />. You can also raise a dispute with a competent court or consumer protection authority.</p>
      </>],
    ]} />
  </GuidePage>;
}
