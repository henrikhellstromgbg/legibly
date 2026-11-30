import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1'],
  serverExternalPackages: ['axe-core'],
  outputFileTracingIncludes: {
    '/api/scan': ['./lib/{scanner,report,scan-types,page-inspection,network}.ts', './scripts/sandbox-page.mjs'],
    '/api/sites/*/scan': ['./lib/{scanner,report,scan-types,page-inspection,network}.ts', './scripts/sandbox-page.mjs'],
    '/api/internal/worker': ['./lib/{scanner,report,scan-types,page-inspection,network}.ts', './scripts/sandbox-page.mjs'],
  },
};

export default nextConfig;
