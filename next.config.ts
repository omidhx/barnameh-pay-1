import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Single Docker image runs both web (standalone server) and worker services.
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
