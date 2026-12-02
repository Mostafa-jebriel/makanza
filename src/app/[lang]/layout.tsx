import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import '@/styles/globals.css';
import { inter, readexPro, sora } from '../fonts';
import { LANGS, dirOf, isLang, makeI18n } from '@/lib/i18n';
import { AppProvider } from '@/components/providers/AppProvider';
import { BodyClasses, Footer, Header, RevealObserver, TabBar } from '@/components/layout/Chrome';

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export const viewport: Viewport = { themeColor: '#183A37', width: 'device-width', initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { t } = makeI18n(lang);
  const title = t('MAKANZA — Student accommodation in Beni Suef', 'مكانزا — سكن طلبة في بني سويف');
  const description = t(
    'Find verified student rooms, shared apartments and comfortable places to stay in Beni Suef. Every place, under one roof.',
    'لاقي أوض طلبة متوثقة وشقق مشتركة وأماكن مريحة تسكن فيها في بني سويف. كل مكان، تحت سقف واحد.',
  );
  return {
    metadataBase: new URL('https://makanza.com'),
    title: { default: title, template: `%s · MAKANZA` },
    description,
    alternates: { languages: { en: '/en', ar: '/ar' } },
    openGraph: { title, description, siteName: 'MAKANZA', locale: lang === 'ar' ? 'ar_EG' : 'en_GB', images: ['/brand/icons/og-avatar.png'] },
  };
}

export default async function LangLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { t } = makeI18n(lang);
  return (
    <html lang={lang} dir={dirOf(lang)} className={`${sora.variable} ${inter.variable} ${readexPro.variable}`}>
      <body className="has-tabbar">
        <AppProvider lang={lang}>
          <a href="#app" className="skip-link">{t('Skip to content', 'انتقل للمحتوى')}</a>
          <Header />
          <main id="app" className="page-enter">{children}</main>
          <Footer />
          <TabBar />
          <RevealObserver />
          <BodyClasses />
        </AppProvider>
      </body>
    </html>
  );
}
