import { Analytics } from "@/features/analytics/AnalyticsConsent";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { StoreProvider } from "@/components/providers/StoreProvider";
import { homeDescription, siteMarkPath, siteMarkSize, siteName, siteOrigin } from "@/lib/siteMetadata";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: siteName,
  description: homeDescription,
  icons: {
    icon: {
      url: siteMarkPath,
      type: "image/png",
      sizes: `${siteMarkSize}x${siteMarkSize}`,
    },
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7737981862537261"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full">
        <StoreProvider>{children}</StoreProvider>
        <Analytics />
      </body>
    </html>
  );
}
