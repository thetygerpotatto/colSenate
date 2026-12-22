import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads the database per request, so a build needs no database
  // and unknown IDs return a real 404 status.
  cacheComponents: false,
  images: {
    remotePatterns: [new URL("https://apicongresovisible.uniandes.edu.co/uploads/**")],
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
