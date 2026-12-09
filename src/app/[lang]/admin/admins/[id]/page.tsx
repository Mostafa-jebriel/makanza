import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { LiveAdminsScreen as Admins } from '@/components/admin/system/LiveAdmins';

export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: makeI18n(lang).t('Admins & Permissions', 'الأدمنز والصلاحيات'), robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  return <Admins openId={decodeURIComponent(id)} />;
}
