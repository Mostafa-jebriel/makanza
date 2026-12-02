import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { LISTINGS, byId } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import { PropertyView } from '@/components/property/PropertyView';

type Props = { params: Promise<{ lang: string; id: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => LISTINGS.map((p) => ({ id: p.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  const p = byId(id);
  if (!isLang(lang) || !p) return {};
  const { lt } = makeI18n(lang);
  return {
    title: lt(p.title),
    description: lt(p.desc),
    openGraph: { title: lt(p.title), description: lt(p.desc), images: [imgSrc(p.imgs[0])] },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const p = byId(id);
  if (!p) notFound();
  return <PropertyView id={p.id} />;
}
