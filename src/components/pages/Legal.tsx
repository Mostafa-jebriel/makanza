import type { CSSProperties } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import { PageHero } from './PageHero';

export const legalTitle = (lang: Lang, kind: 'privacy' | 'terms') => {
  const { t } = makeI18n(lang);
  return kind === 'privacy' ? t('Privacy Policy', 'سياسة الخصوصية') : t('Terms & Conditions', 'الشروط والأحكام');
};

/** Placeholder legal page — final text to be supplied by MAKANZA. */
export function Legal({ lang, kind }: { lang: Lang; kind: 'privacy' | 'terms' }) {
  const { t } = makeI18n(lang);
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
