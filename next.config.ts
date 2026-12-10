import type { NextConfig } from "next";

/**
 * Static site for Firebase Hosting (free plan): `next build` writes plain HTML/JS/CSS into out/.
 * There is no Next.js server: data, login and uploads go straight from the browser to Supabase.
 * (Cache Components / Partial Prefetching are not supported with static export, so they stay off.)
 */
const nextConfig: NextConfig = {
  output: "export",
  // <img> tags only; the Next image optimizer needs a server.
  images: { unoptimized: true },
  experimental: {
    agentFeedback: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
