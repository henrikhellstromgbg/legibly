import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1'],
  serverExternalPackages: ['axe-core'],
  outputFileTracingIncludes: {
    '/api/scan': ['./lib/{scanner,report,scan-types,page-inspection,network,lighthouse,lighthouse-types}.ts', './scripts/{sandbox-page,lighthouse-worker}.mjs'],
    '/api/sites/*/scan': ['./lib/{scanner,report,scan-types,page-inspection,network,lighthouse,lighthouse-types}.ts', './scripts/{sandbox-page,lighthouse-worker}.mjs'],
    '/api/internal/worker': ['./lib/{scanner,report,scan-types,page-inspection,network,lighthouse,lighthouse-types}.ts', './scripts/{sandbox-page,lighthouse-worker}.mjs'],
  },
};

export default nextConfig;
