import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/en/dashboard', '/ar/dashboard', '/en/booking', '/ar/booking'] },
    sitemap: 'https://makanza.com/sitemap.xml',
  };
}
