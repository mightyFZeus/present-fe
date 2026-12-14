import type { Metadata } from "next";
import { PhonePage } from "@/features/phoneMic/PhonePage";
import "@/features/phoneMic/phone.css";

export const metadata: Metadata = {
  title: "Phone microphone | Prezntly",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function MicPage() {
  return <PhonePage />;
}
