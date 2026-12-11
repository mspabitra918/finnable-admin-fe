import type { NextConfig } from "next";
import path from "node:path";

// The browser only ever talks to this app's origin; /api/* is proxied to the
// Express backend, so the backend's CORS allow-list doesn't need this origin.
const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:5001").replace(/\/$/, "");

const nextConfig: NextConfig = {
  turbopack: { root: path.resolve(__dirname) },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default nextConfig;
