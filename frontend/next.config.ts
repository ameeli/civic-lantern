import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: true,
  // On, warm-cache pages embed a second ~1.5 MB copy of the chart payload.
  partialPrefetching: false,
  allowedDevOrigins: ["192.168.4.22"],
  // The e2e server keeps no backend responses (a no-op "use cache" handler, in
  // production builds only), so every page load reaches the fault proxy.
  ...(process.env.E2E_UNCACHED_DATA === "1" && {
    cacheMaxMemorySize: 0,
    experimental: { exposeTestingApiInProductionBuild: true },
  }),
};

export default nextConfig;
