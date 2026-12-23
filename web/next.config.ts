import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page renders per request, so a build needs no database and unknown
  // IDs return a real 404 status. Query results are cached in lib/cached.ts.
  cacheComponents: false,
  images: {
    remotePatterns: [new URL("https://apicongresovisible.uniandes.edu.co/uploads/**")],
    // Portraits rarely change, and hosts limit image transformations.
    minimumCacheTTL: 31 * 24 * 3600,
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
