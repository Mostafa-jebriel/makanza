import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { SearchFallback, SearchView } from '@/components/search/SearchView';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  return {
    title: t('Student housing in Beni Suef', 'سكن الطلبة في بني سويف'),
    description: t('Search by area, university or keyword', 'ابحث بالمنطقة أو الجامعة أو كلمة'),
  };
}

export default async function StudentHousingPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <Suspense fallback={<SearchFallback />}>
      <SearchView preset="student" />
    </Suspense>
  );
}
