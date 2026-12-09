import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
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
