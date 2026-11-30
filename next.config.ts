import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      { source: "/:path*/:slug.html", destination: "/:path*/:slug" },
      { source: "/:slug.html", destination: "/:slug" },
    ];
  },
};

export default nextConfig;
