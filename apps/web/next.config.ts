import type { NextConfig } from "next";

const apiOrigin = process.env.OPEN_ASTRA_EXPRESS_ORIGIN || "http://127.0.0.1:4001";

const nextConfig: NextConfig = {
  transpilePackages: ["@open-astra/dto", "@open-astra/permission"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
