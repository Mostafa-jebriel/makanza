import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { Contact } from '@/components/pages/Contact';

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
  return <Contact lang={lang} />;
}
