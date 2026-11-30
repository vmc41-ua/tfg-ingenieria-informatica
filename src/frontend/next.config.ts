import path from "node:path";
import type { NextConfig } from "next";

const apiUrl = process.env.RECUERDOS_API_URL ?? "http://localhost:5133";

const config: NextConfig = {
  devIndicators: false,
  turbopack: { root: path.resolve(__dirname, "../..") },
  experimental: { proxyClientMaxBodySize: "16mb" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl.replace(/\/$/, "")}/api/:path*` }];
  },
};

export default config;
