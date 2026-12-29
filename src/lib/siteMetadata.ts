import type { Metadata } from "next";
import { audiences, guides } from "@/features/landing/resourceContent";

export const siteOrigin = "https://klydie.com";
export const siteName = "Klydie";
export const siteMarkPath = "/logos/klydie-mark.png";
export const siteMarkSize = 192;
export const publicPagePaths = [
  "/", "/pricing", "/support", "/privacy", "/terms", "/resources",
  ...audiences.map(({ path }) => path),
  ...guides.map(({ path }) => path),
] as const;

export const homeDescription =
  "Klydie is a voice-controlled presentation app. Upload a PDF or PowerPoint and speak naturally. Klydie matches your words to the right slide as you present.";

export function publicPageMetadata(
  path: (typeof publicPagePaths)[number],
  title: string,
  description: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName,
      url: path,
      title,
      description,
      images: [{
        url: siteMarkPath,
        width: siteMarkSize,
        height: siteMarkSize,
        alt: siteName,
      }],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: [siteMarkPath],
    },
  };
}

const organizationId = `${siteOrigin}/#organization`;
const websiteId = `${siteOrigin}/#website`;
const applicationId = `${siteOrigin}/#app`;

export const homepageStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: siteName,
      url: `${siteOrigin}/`,
      logo: {
        "@type": "ImageObject",
        url: `${siteOrigin}${siteMarkPath}`,
        width: siteMarkSize,
        height: siteMarkSize,
      },
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: siteName,
      url: `${siteOrigin}/`,
      description: homeDescription,
      publisher: { "@id": organizationId },
    },
    {
      "@type": "WebPage",
      "@id": `${siteOrigin}/#homepage`,
      url: `${siteOrigin}/`,
      name: siteName,
      description: homeDescription,
      isPartOf: { "@id": websiteId },
      mainEntity: { "@id": applicationId },
    },
    {
      "@type": "WebApplication",
      "@id": applicationId,
      name: siteName,
      url: `${siteOrigin}/`,
      description: homeDescription,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any",
      browserRequirements: "A web browser with microphone access for voice following",
      publisher: { "@id": organizationId },
      image: `${siteOrigin}${siteMarkPath}`,
      featureList: [
        "Automatic slide matching from speech",
        "Voice commands for slide navigation",
        "PDF and PowerPoint presentations",
        "Phone microphone pairing",
      ],
      offers: {
        "@type": "Offer",
        name: "Free plan",
        price: 0,
        priceCurrency: "NGN",
        url: `${siteOrigin}/pricing`,
      },
    },
  ],
};
