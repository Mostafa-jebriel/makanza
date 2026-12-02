import type { MetadataRoute } from 'next';
import { LISTINGS } from '@/lib/data';
import { LANGS } from '@/lib/i18n';

const BASE = 'https://makanza.com';
const PUBLIC_ROUTES = ['', '/student-housing', '/search', '/how-it-works', '/about', '/contact', '/list-property', '/privacy', '/terms'];

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...PUBLIC_ROUTES, ...LISTINGS.map((p) => `/property/${p.id}`)];
  return paths.flatMap((p) =>
    LANGS.map((lang) => ({
      url: `${BASE}/${lang}${p}`,
      alternates: { languages: Object.fromEntries(LANGS.map((l) => [l, `${BASE}/${l}${p}`])) },
    })),
  );
}
