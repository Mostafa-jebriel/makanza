import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { ListProperty } from '@/components/pages/ListProperty';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('List your property', 'اعرض عقارك'),
    description: t('List your apartment, room, or shared accommodation and connect with students looking for their next home.', 'اعرض شقتك أو أوضتك أو سكنك المشترك، واتواصل مع طلبة بيدوروا على بيتهم الجديد.'),
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <ListProperty lang={lang} />;
}
