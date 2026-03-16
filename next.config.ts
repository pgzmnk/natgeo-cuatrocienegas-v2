import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.prismic.io',
      },
      {
        protocol: 'https',
        hostname: 'aws.amazon.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.prismic.io',
      },
      {
        protocol: 'https',
        hostname: 'cdn.prod.website-files.com',
      },
    ],
    localPatterns: [
      {
        pathname: '/api/image',
      },
    ],
  },
};

export default nextConfig;
