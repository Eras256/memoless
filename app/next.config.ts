import path from "node:path";
import type { NextConfig } from "next";

// GitHub Pages serves the site under /memoless; the Pages workflow sets this.
// Local `npm run dev` leaves it empty.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The repo is the root, not app/: the pages import the reconciler from ../src.
  turbopack: { root: path.join(__dirname, "..") },
  // Every page is client-side, so the app ships as static files (app/out).
  output: "export",
  trailingSlash: true,
  basePath,
};

export default nextConfig;
