import type { CSSProperties } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import type { CmsPage } from '@/lib/api/cms';
import { CmsBody } from './CmsBody';
import { PageHero } from './PageHero';

export const legalTitle = (lang: Lang, kind: 'privacy' | 'terms') => {
  const { t } = makeI18n(lang);
  return kind === 'privacy' ? t('Privacy Policy', 'سياسة الخصوصية') : t('Terms & Conditions', 'الشروط والأحكام');
};

/** Legal page: the published CMS page (8.1) when there is one, otherwise the design placeholder. */
export function Legal({ lang, kind, page }: { lang: Lang; kind: 'privacy' | 'terms'; page: CmsPage | null }) {
  const { t, fdate } = makeI18n(lang);
  if (page) {
    return (
      <>
        <PageHero eyebrow={t('Legal', 'قانوني')} title={page.title}
          sub={page.updated_at ? t(`Last updated ${fdate(page.updated_at.slice(0, 10))}`, `آخر تحديث ${fdate(page.updated_at.slice(0, 10))}`) : null} />
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container" style={{ maxWidth: 760 }}><div className="panel"><CmsBody html={page.body_html} /></div></div>
        </section>
      </>
    );
  }
  const bar = (width: string, extra?: CSSProperties) => ({ height: 14, width, animation: 'none', ...extra });
  return (
    <>
      <PageHero
        eyebrow={t('Legal', 'قانوني')}
        title={legalTitle(lang, kind)}
        sub={t('Placeholder page for the prototype. Final legal text to be provided by MAKANZA.', 'صفحة مؤقتة للنموذج. النص القانوني النهائي هيتقدم من مكانزا.')}
      />
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <div className="panel stack" style={{ '--gap': '14px' } as CSSProperties} aria-hidden="true">
            {[1, 2, 3].flatMap((n) => [
              <div key={`${n}a`} className="sk" style={bar('100%')} />,
              <div key={`${n}b`} className="sk" style={bar('90%')} />,
              <div key={`${n}c`} className="sk" style={bar('70%', { marginBottom: 12 })} />,
            ])}
          </div>
        </div>
      </section>
    </>
  );
}
