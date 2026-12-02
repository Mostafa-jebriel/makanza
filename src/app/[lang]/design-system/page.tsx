import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { DesignSystem } from '@/components/pages/DesignSystem';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('Design system', 'نظام التصميم'),
    description: t('Tokens, components and patterns behind the MAKANZA website — built directly on the Brand Guidelines v1.0.', 'التوكنز والمكونات والأنماط اللي ورا موقع مكانزا — مبنية على دليل الهوية ١٫٠.'),
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <DesignSystem lang={lang} />;
}
