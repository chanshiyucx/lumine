import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Images are pre-built by the pipeline, so the optimizer is never needed.
  // Disabling it globally also makes /_next/image respond with 404.
  images: {
    unoptimized: true,
  },
}

export default nextConfig
