import path from "node:path";
import type { NextConfig } from "next";

const adminBasePath = process.env.NEXT_PUBLIC_ADMIN_BASE_PATH?.trim() || "/admin";

const nextConfig: NextConfig = {
  // Pin to the monorepo root so tracing stays stable under turbo.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // The CMS lives at /admin on the shared domain.
  basePath: adminBasePath,
  // Allow verification builds to stay clear of a running dev server.
  distDir: process.env.NEXT_DIST_DIR?.trim() || ".next",
};

export default nextConfig;
