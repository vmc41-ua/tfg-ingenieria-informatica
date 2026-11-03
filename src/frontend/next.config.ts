import type { NextConfig } from "next";

const apiUrl = process.env.RECUERDOS_API_URL ?? "http://localhost:5133";

const config: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl.replace(/\/$/, "")}/api/:path*` }];
  },
};

export default config;
