import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { OwnerOverview } from '@/components/owner/Overview';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: makeI18n(lang).t('Overview', 'نظرة عامة'), robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <OwnerOverview />;
}
