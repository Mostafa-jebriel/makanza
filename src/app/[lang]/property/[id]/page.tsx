import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { imgSrc } from '@/lib/listing';
import { fetchListing } from '@/lib/api/listings';
import { PropertyView } from '@/components/property/PropertyView';

type Props = { params: Promise<{ lang: string; id: string }> };

/* Listings are published from the owner dashboard, so pages are rendered on demand (`GET /listings/{slug}`). */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang)) return {};
  // Metadata is best-effort: if the API fails, the page itself shows the error (./error.tsx).
  const p = await fetchListing(id, lang).catch(() => null);
  if (!p) return {};
  const { lt } = makeI18n(lang);
  return {
    title: lt(p.title),
    description: lt(p.desc).slice(0, 160),
    openGraph: { title: lt(p.title), description: lt(p.desc).slice(0, 160), images: [imgSrc(p.imgs[0])] },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  // 404 → not found; any other API failure is thrown and shown by ./error.tsx.
  const p = await fetchListing(id, lang);
  if (!p) notFound();
  return <PropertyView listing={p} />;
}
