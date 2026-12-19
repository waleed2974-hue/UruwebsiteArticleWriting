import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const dev = process.env.NODE_ENV === "development";

// Pages are statically cached (ISR), so a per-request nonce is not possible;
// AdSense and the pre-paint theme script therefore need 'unsafe-inline'.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${dev ? "'unsafe-eval' " : ""}https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://adservice.google.com https://*.gstatic.com https://*.adtrafficquality.google https://challenges.cloudflare.com https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline' https://*.gstatic.com https://*.google.com",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google",
  "font-src 'self' data: https://*.gstatic.com",
  "connect-src 'self' https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google https://challenges.cloudflare.com https://*.public.blob.vercel-storage.com https://va.vercel-scripts.com",
  "frame-src 'self' https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The browser tests build into their own folder, so they never disturb a site that is running from .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["isomorphic-dompurify", "jsdom", "sharp", "pg"],
  outputFileTracingIncludes: { "/**/opengraph-image": ["./assets/fonts/*"] },
  allowedDevOrigins: ["admin.localhost"],
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async redirects() {
    return ["about", "contact", "privacy", "terms"].map((p) => ({ source: `/${p}`, destination: `/ur/${p}`, permanent: false }));
  },
};

export default bundleAnalyzer({ enabled: process.env.ANALYZE === "true" })(nextConfig);
