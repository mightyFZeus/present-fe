import type { Metadata } from "next";

export const siteOrigin = "https://prezntly.xyz";
export const siteName = "Prezntly";
export const siteMarkPath = "/logos/prezntly-mark.png";
export const siteMarkSize = 192;
export const publicPagePaths = ["/", "/pricing"] as const;

export const homeDescription =
  "Prezntly is a voice-controlled presentation app for documents and slide decks. Your slides follow what you say, and you can change slides by voice or manually.";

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
    },
  };
}

const organizationId = `${siteOrigin}/#organization`;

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
      "@id": `${siteOrigin}/#website`,
      name: siteName,
      url: `${siteOrigin}/`,
      description: homeDescription,
      publisher: { "@id": organizationId },
    },
  ],
};
