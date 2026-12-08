import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep recently-visited pages in the client router cache so back/forward
    // navigation feels instant (SPA-like, no full reloads — Link already
    // navigates client-side and prefetches).
    staleTimes: { dynamic: 30, static: 180 },
  },
};

export default nextConfig;
