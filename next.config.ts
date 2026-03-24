import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Allow uploads up to 500MB
  experimental: {
    serverActions: {
      bodySizeLimit: "500mb",
    },
  },
};

export default nextConfig;
