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
      <body className="min-h-full">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
