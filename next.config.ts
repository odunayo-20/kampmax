import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import pkg from "./package.json";
import { securityHeaders } from "./security-headers.cjs";
import { ADMIN_PATH, ADMIN_ROUTE } from "./src/lib/admin/path";

// Extra hosts uploaded pictures are served from (an S3/R2 bucket or CDN), comma-separated,
// e.g. NEXT_PUBLIC_MEDIA_HOSTS=cdn.example.com,pub-abc123.r2.dev
const extraMediaHosts = (process.env.NEXT_PUBLIC_MEDIA_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean)
  .map((hostname) => ({ protocol: "https" as const, hostname }));

// The admin console is served at a secret address (see src/proxy.ts). A production build without
// one would leave it at the guessable /admin, so refuse to build.
if (process.env.NODE_ENV === "production" && ADMIN_PATH === ADMIN_ROUTE) {
  throw new Error("Set NEXT_PUBLIC_ADMIN_PATH (a long random path segment) before building for production.");
}

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version, NEXT_PUBLIC_APP_RELEASE: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
  images: {
    remotePatterns: [
      ...extraMediaHosts,
      { protocol: "https", hostname: "images.unsplash.com" },
      // Where uploaded pictures live (the R2 bucket's custom domain). Keep in step with security-headers.cjs.
      { protocol: "https", hostname: "media.kampmax.com" },
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "*.r2.dev" },
      // Locally stored uploads in development (backend STORAGE_PROVIDER=local).
      { protocol: "http", hostname: "localhost" },
    ],
  },
  async headers() {
    // Security headers and the staged Content-Security-Policy live in
    // security-headers.cjs (see its comments for the rollout plan).
    return [
      {
        source: "/(.*)",
        headers: securityHeaders({ isDev: process.env.NODE_ENV !== "production" }),
      },
      // Keeps the console out of search results without naming it in the public robots.txt.
      {
        source: `/${ADMIN_PATH}/:path*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/accommodation/agent/onboarding",
        destination: "/onboarding/agent",
        permanent: false,
      },
      // A payment gateway return to the old address carries the payment reference
      // (the query string is kept), so the billing page can confirm the payment.
      {
        source: "/accommodation/agent",
        has: [{ type: "query" as const, key: "reference" }],
        destination: "/agent/billing",
        permanent: false,
      },
      // A payment gateway return to the old address carries the payment reference
      // (the query string is kept), so the billing page can confirm the payment.
      {
        source: "/accommodation/agent",
        has: [{ type: "query" as const, key: "trxref" }],
        destination: "/agent/billing",
        permanent: false,
      },
      {
        source: "/accommodation/agent",
        destination: "/agent",
        permanent: false,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "mecbilltech",
  project: "kampmax-prototype",
  silent: !process.env.CI,
  release: { name: process.env.VERCEL_GIT_COMMIT_SHA },
  // Uploads source maps at build time when SENTRY_AUTH_TOKEN is set (never commit it).
  authToken: process.env.SENTRY_AUTH_TOKEN,
});
