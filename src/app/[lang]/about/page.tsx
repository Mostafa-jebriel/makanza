import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { About } from '@/components/pages/About';
import { fetchCmsPage } from '@/lib/api/cms';

/** Reads the CMS (8.1) per request: the build does not need the API, and API errors still reach the error boundary. */
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('About MAKANZA', 'عن مكانزا'),
    description: t('Every place, under one roof. MAKANZA makes home-finding simple and safe, starting with student accommodation in Beni Suef.', 'كل مكان، تحت سقف واحد. مكانزا بتخلي التدوير على سكن سهل وآمن، وبدأنا بسكن الطلبة في بني سويف.'),
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <About lang={lang} page={await fetchCmsPage('about', lang)} />;
}
