import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { HowItWorks } from '@/components/pages/HowItWorks';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('How it works', 'إزاي بنشتغل'),
    description: t('From first search to your keys — how searching, comparing and booking student accommodation on MAKANZA works.', 'من أول بحث لحد المفتاح — إزاي تدوّر وتقارن وتحجز سكن طلبة على مكانزا.'),
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <HowItWorks lang={lang} />;
}
