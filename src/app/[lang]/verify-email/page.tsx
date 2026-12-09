import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { VerifyEmail } from '@/components/account/VerifyEmail';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: makeI18n(lang).t('Verify your email', 'أكد إيميلك'), robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Suspense><VerifyEmail /></Suspense>;
}
