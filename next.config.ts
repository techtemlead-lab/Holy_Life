import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV !== "production";
const skipTypecheck = process.env.NEXT_SKIP_TYPECHECK === "true";
const parsedBuildCpus = Number.parseInt(process.env.NEXT_BUILD_CPUS ?? "", 10);
const configuredBuildCpus =
  Number.isFinite(parsedBuildCpus) && parsedBuildCpus > 0 ? parsedBuildCpus : undefined;

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https: wss:${isDevelopment ? " http: ws:" : ""}`,
  "media-src 'self' blob: https:",
  "frame-src 'self' https://www.youtube-nocookie.com https://maps.google.com https://www.google.com https://www.openstreetmap.org",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Origin-Agent-Cluster", value: "?1" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), display-capture=(self), geolocation=(), browsing-topics=(), payment=()",
  },
];

const noStoreHeaders = [
  { key: "Cache-Control", value: "no-store, max-age=0" },
  { key: "Pragma", value: "no-cache" },
];

const privateRoutes = [
  "/login",
  "/doctor-login",
  "/admin-login",
  "/admin-forgot-password",
  "/admin-reset-password",
  "/register",
  "/verify",
  "/forgot-password",
  "/reset-password",
  "/admin-invitation",
  "/cart",
  "/checkout",
  "/order-success",
  "/payment/:path*",
  "/website-preview/:path*",
  "/dashboard/:path*",
  "/admin/:path*",
  "/super-admin/:path*",
  "/api/auth/:path*",
  "/api/doctor/:path*",
  "/api/dashboard/:path*",
  "/api/admin/:path*",
  "/api/admin-invitation/:path*",
  "/api/super-admin/:path*",
  "/api/payments/:path*",
];

const staticAssetCacheHeaders = [
  { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
];

const staticAssetRoutes = [
  "/home/:path*",
  "/images/:path*",
  "/fonts/:path*",
  "/holy-life-logo-hd.png",
  "/favicon.ico",
];

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["localhost", "admin.localhost", "*.localhost"],
  compress: true,
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  ...(skipTypecheck ? { typescript: { ignoreBuildErrors: true } } : {}),
  images: {
    minimumCacheTTL: 3600,
  },
  serverExternalPackages: ["harfbuzzjs"],
  ...(configuredBuildCpus
    ? {
        experimental: {
          cpus: configuredBuildCpus,
          workerThreads: false,
        },
      }
    : {}),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      ...staticAssetRoutes.map((source) => ({ source, headers: staticAssetCacheHeaders })),
      ...privateRoutes.map((source) => ({ source, headers: noStoreHeaders })),
    ];
  },
};

export default nextConfig;
