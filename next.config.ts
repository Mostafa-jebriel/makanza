import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Phase 9 hardening: baseline security headers on every page (CSP left to the deployment, see DEPLOYMENT.md).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Language-prefixed routes: /en/... (LTR) and /ar/... (RTL). The bare root goes to English.
      { source: '/', destination: '/en', permanent: false },
      // Emailed links (backend FRONTEND_URL) have no language prefix; the query string is kept (D69).
      { source: '/reset-password', destination: '/en/reset-password', permanent: false },
      { source: '/verify-email', destination: '/en/verify-email', permanent: false },
    ];
  },
};

export default nextConfig;
