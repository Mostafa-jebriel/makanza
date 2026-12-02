import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { BookingFlow } from '@/components/booking/BookingFlow';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('Viewing / booking request', 'طلب معاينة / حجز'),
    robots: { index: false },
  };
}

export default async function BookingPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <Suspense fallback={<div className="container flow" aria-busy="true" style={{ minHeight: '60vh' }} />}>
      <BookingFlow />
    </Suspense>
  );
}
