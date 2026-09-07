import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export for Capacitor APK
  output: 'export',
  trailingSlash: true,

  // Required for static export (no image optimization server)
  images: {
    unoptimized: true,
  },

  // Turbopack config — required for Next.js 16
  turbopack: {},
};

export default nextConfig;
