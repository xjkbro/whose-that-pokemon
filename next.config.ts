import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Small self-contained server for the Docker image (see Dockerfile).
  output: "standalone",
  images: {
    // Pokémon pictures come from PokeAPI's sprite repository on GitHub. The server fetches
    // each picture once, keeps a smaller WebP copy, and serves that copy to every player.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
        pathname: "/PokeAPI/sprites/master/sprites/pokemon/**",
        search: "",
      },
    ],
    // One width only (the 475px artwork is never enlarged), so each Pokémon has exactly one
    // picture URL on every device. The offline download relies on this; see lib/sprites.ts.
    deviceSizes: [640],
    imageSizes: [],
    // The artwork never changes, so keep copies for a year.
    minimumCacheTTL: 60 * 60 * 24 * 365,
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
