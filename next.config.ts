import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* This whole app is an authenticated, database-backed dashboard — every
     route is inherently dynamic per-user, so Next's static "Cache
     Components" model (which needs explicit Suspense boundaries around any
     dynamic data) isn't a fit here. */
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
