import type { NextConfig } from "next";

// GitHub Pages serves the site under /memoless; the Pages workflow sets this.
// Local `npm run dev` leaves it empty.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // app/ has its own lockfile next to the repo's; build from this folder.
  turbopack: { root: __dirname },
  // Every page is client-side, so the app ships as static files (app/out).
  output: "export",
  trailingSlash: true,
  basePath,
};

export default nextConfig;
