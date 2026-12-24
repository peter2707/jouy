import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Produces a small self-contained server for the Docker image.
  output: 'standalone',
  transpilePackages: ['@jouy/shared'],
};

export default nextConfig;
