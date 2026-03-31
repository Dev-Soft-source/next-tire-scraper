import type { NextConfig } from "next";

/**
 * When the browser calls a relative `/api/...` URL (no NEXT_PUBLIC_* set), Next.js
 * proxies to the FastAPI server so you don't get a 404 from the Next app itself.
 */
const backendOrigin = (
  process.env.BACKEND_URL ??
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
