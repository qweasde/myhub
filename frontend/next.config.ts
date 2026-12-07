import type { NextConfig } from "next";

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  // Lets a check build run next to a running `next dev` without touching its .next folder:
  // NEXT_DIST_DIR=.next-check npm run build
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Docker Desktop on Windows/macOS doesn't pass file-change events into containers, so the
  // dev server in Docker polls for changes instead (WATCH_POLL_MS is set in docker-compose.yml).
  // Running `npm run dev` on the host leaves it unset and uses native file watching.
  watchOptions: process.env.WATCH_POLL_MS ? { pollIntervalMs: Number(process.env.WATCH_POLL_MS) } : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  redirects() {
    return [
      // Signing up is the survey (/start): the page is assembled first, the account last
      { source: "/register", destination: "/start", permanent: false },
    ];
  },
  rewrites() {
    return [
      // Public profile: myhub.site/@username ("@folder" is a parallel route slot in the App Router)
      { source: "/@:username", destination: "/u/:username" },
      // ...and its sub-pages: /@username/review, /@username/contact.vcf
      { source: "/@:username/:path+", destination: "/u/:username/:path+" },
      // Same-origin proxy to Django, so session and CSRF cookies just work
      { source: "/api/:path*", destination: `${backendUrl}/api/:path*` },
      { source: "/_allauth/:path*", destination: `${backendUrl}/_allauth/:path*` },
      // OAuth provider callbacks (Sign in with GitHub)
      { source: "/accounts/:path*", destination: `${backendUrl}/accounts/:path*` },
      { source: "/media/:path*", destination: `${backendUrl}/media/:path*` },
    ];
  },
};

export default nextConfig;
