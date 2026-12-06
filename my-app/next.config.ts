import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Image optimization
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
  },
  // Compiler optimizations
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Experimental features for better performance
  experimental: {
    optimizePackageImports: ['framer-motion', 'lucide-react'],
  },
  // Performance optimizations
  poweredByHeader: false,
  compress: true,
  // Send the old Vercel URL to the custom domain so search engines move rankings over.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "mohammedhuzaifa.vercel.app" }],
        destination: "https://mhuzaifa.dev/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
