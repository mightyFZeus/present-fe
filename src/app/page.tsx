import { LandingPage } from "@/features/landing/LandingPage";
import { homeDescription, homepageStructuredData, publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/",
  "Prezntly | Voice-Controlled Presentations",
  homeDescription,
);

const siteJsonLd = JSON.stringify(homepageStructuredData).replace(/</g, "\\u003c");

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteJsonLd }} />
      <LandingPage />
    </>
  );
}
