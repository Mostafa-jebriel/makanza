import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { LivePropertiesScreen } from '@/components/admin/props/LiveProperties';

export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: makeI18n(lang).t('Property', 'العقار'), robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  // 7.3: the live list opens the property drawer; a non-numeric (old mock) id just shows the list.
  return <LivePropertiesScreen openId={Number(decodeURIComponent(id)) || undefined} />;
}
