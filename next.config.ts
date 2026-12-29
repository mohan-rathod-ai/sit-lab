import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Do NOT set output: 'standalone' on Vercel / next start deployments.
  // On Next.js 16.3.4, output: 'standalone' conflicts with Vercel's onBuildComplete
  // tracing stage and can trigger ENOENT for .next/next-server.js.nft.json.
  // Enable standalone only explicitly for custom Docker builds if needed:
  ...(process.env.NEXT_OUTPUT_STANDALONE === 'true' ? { output: 'standalone' as const } : {}),

  // Keep pdfjs-dist external on the server so Turbopack/Webpack trace it cleanly
  serverExternalPackages: ['pdfjs-dist'],

  images: {
    unoptimized: true,
  },

  // Turbopack config — required for Next.js 16
  turbopack: {},
};

export default nextConfig;
