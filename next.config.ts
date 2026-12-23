import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native Next.js deployment on Vercel (supports dynamic server-side API routes)
  images: {
    unoptimized: true,
  },

  // Turbopack config — required for Next.js 16
  turbopack: {},
};

export default nextConfig;
