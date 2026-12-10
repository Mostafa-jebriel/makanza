import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { Contact } from '@/components/pages/Contact';
import { fetchCmsPage, fetchPublicSettings } from '@/lib/api/cms';

/** Reads the CMS (8.1) per request: the build does not need the API, and API errors still reach the error boundary. */
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('Contact us', 'تواصل معانا'),
    description: t('Questions about a listing, a request or listing your property? Send us a message.', 'عندك سؤال عن إعلان أو طلب أو عايز تعرض عقارك؟ ابعتلنا.'),
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [page, settings] = await Promise.all([fetchCmsPage('contact', lang), fetchPublicSettings(lang)]);
  return <Contact lang={lang} page={page} settings={settings} />;
}
