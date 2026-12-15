import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  // Pin to the monorepo root so tracing stays stable under turbo.
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default nextConfig;
