/** @type {import('next').NextConfig} */
const API_ORIGIN = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";

const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@katori/shared"],
  eslint: {
    ignoreDuringBuilds: true
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_ORIGIN}/api/:path*`
      }
    ];
  }
};

export default nextConfig;

