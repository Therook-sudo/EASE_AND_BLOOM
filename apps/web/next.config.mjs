import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Monorepo root for standalone output tracing (top-level since Next.js 15)
  outputFileTracingRoot: path.join(__dirname, '../../'),
  typescript: {
    // Typecheck is strictly enforced in GitHub Actions CI workflow (ci.yml)
    // Skipping redundant re-check inside Docker on 1-core EC2 cuts build time by 70%
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
