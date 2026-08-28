import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  /**
   * The Spanish map lives at /es/mapa (see lib/mapRoute.ts). `beforeFiles`
   * rewrites it onto the real route without changing the visible URL, and the
   * redirect collapses the un-localised form so the two don't compete as
   * duplicate content. Redirects run before rewrites, and an internal rewrite
   * does not re-enter the redirect phase, so these can't loop.
   */
  async redirects() {
    return [
      { source: "/es/map", destination: "/es/mapa", permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/es/mapa", destination: "/es/map" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.prismic.io" },
      { protocol: "https", hostname: "*.cdn.prismic.io" },
      { protocol: "https", hostname: "uploads-ssl.webflow.com" },
      { protocol: "https", hostname: "assets-global.website-files.com" },
      { protocol: "https", hostname: "cdn.prod.website-files.com" },
      { protocol: "https", hostname: "d3e54v103j8qbb.cloudfront.net" },
    ],
  },
};

export default nextConfig;
