import type { NextConfig } from "next";

const portal = process.env.FIXHUB_PORTAL;

const distDir =
  portal === "PARTNER"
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
