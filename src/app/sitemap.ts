import type { MetadataRoute } from "next";

import { publicPagePaths, siteOrigin } from "@/lib/siteMetadata";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPagePaths.map((path) => ({ url: `${siteOrigin}${path}` }));
}
