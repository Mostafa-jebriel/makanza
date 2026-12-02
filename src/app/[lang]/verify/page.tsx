import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { Verify } from '@/components/account/Verify';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: makeI18n(lang).t('Verify your number', 'أكّد رقمك'), robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Verify />;
}
