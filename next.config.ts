import type { NextConfig } from "next";

// Retained for Next API/config compatibility. Vite runs the build pipeline.
const nextConfig: NextConfig = {
  // Resolve catalog metadata in the first HTML head so crawlers can read canonical links.
  htmlLimitedBots: /.*/,
};

export default nextConfig;
