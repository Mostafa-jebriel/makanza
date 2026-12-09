import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, makeI18n } from '@/lib/i18n';
import { SignUp } from '@/components/account/SignUp';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ role?: string; ref?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: makeI18n(lang).t('Create your account', 'اعمل حسابك'), robots: { index: false } };
}

/** /signup?role=owner pre-selects the property-owner account type ("List your property" lands here); ?ref=CODE pre-fills a referral code (8.4). */
export default async function Page({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { role, ref } = await searchParams;
  return <SignUp key={role} initialRole={role === 'owner' ? 'owner' : 'student'} initialRef={typeof ref === 'string' ? ref.slice(0, 20) : ''} />;
}
