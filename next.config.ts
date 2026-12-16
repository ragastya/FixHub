import type { NextConfig } from "next";

const portal = process.env.FIXHUB_PORTAL;

// On Vercel, Next.js must always output to ".next".
// Only use separate distDir locally when running 3 dev servers from one folder.
const distDir =
  process.env.VERCEL
    ? ".next"
    : portal === "PARTNER"
    ? ".next-partner"
    : portal === "ADMIN"
    ? ".next-admin"
    : ".next";

const nextConfig: NextConfig = {
  distDir,
  env: {
    NEXT_PUBLIC_FIXHUB_PORTAL: portal || "ALL",
  },
  cacheComponents: true,
  partialPrefetching: true,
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
