import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { Legal } from '@/components/pages/Legal';
import { fetchCmsPage } from '@/lib/api/cms';

/** Reads the CMS (8.1) per request: the build does not need the API, and API errors still reach the error boundary. */
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  const page = await fetchCmsPage('terms', lang).catch(() => null);
  if (page) return { title: page.seo_title ?? page.title, description: page.seo_description ?? undefined };
  return {
    title: t('Terms & Conditions', 'الشروط والأحكام'),
    description: t('MAKANZA terms and conditions.', 'الشروط والأحكام بتاعة مكانزا.'),
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Legal lang={lang} kind="terms" page={await fetchCmsPage('terms', lang)} />;
}
