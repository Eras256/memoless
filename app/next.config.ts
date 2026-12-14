import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // app/ has its own lockfile next to the repo's; build from this folder.
  turbopack: { root: __dirname },
};

export default nextConfig;
