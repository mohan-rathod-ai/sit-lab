import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output for containerized Node.js deployment
  output: 'standalone',
  images: {
    unoptimized: true,
  },

  // Turbopack config — required for Next.js 16
  turbopack: {},
};

export default nextConfig;
