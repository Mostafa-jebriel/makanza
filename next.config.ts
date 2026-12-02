import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      // Language-prefixed routes: /en/... (LTR) and /ar/... (RTL). The bare root goes to English.
      { source: '/', destination: '/en', permanent: false },
    ];
  },
};

export default nextConfig;
