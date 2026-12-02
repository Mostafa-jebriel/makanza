import type { CSSProperties } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import { Icon, type IconName } from '@/components/Icon';
import { RoofFrame, SecHead } from '@/components/ui';
import { OwnerForm } from './OwnerForm';
import '@/styles/pages.css';

export function ListProperty({ lang }: { lang: Lang }) {
  const { t, num } = makeI18n(lang);
  const perks = [
    t('List the whole flat, each room, or each bed', 'اعرض الشقة كلها أو كل أوضة أو كل سرير'),
    t('Get a Verified badge after our team reviews it', 'خد علامة «متوثق» بعد مراجعة فريقنا'),
    t('Accept or decline requests in one place', 'اقبل أو اعتذر عن الطلبات من مكان واحد'),
  ];
  const steps: [IconName, string, string][] = [
    ['edit', t('Share details', 'ابعت التفاصيل'), t('Photos, rooms, beds, rules and price.', 'الصور والأوض والسراير والقواعد والسعر.')],
    ['verified', t('Get verified', 'اتوثق'), t('We check ownership and that the place matches its photos.', 'بنتأكد من الملكية وإن المكان زي الصور.')],
    ['users', t('Meet tenants', 'قابل السكان'), t('Receive requests and choose who fits.', 'استقبل الطلبات واختار المناسب.')],
  ];
  return (
    <>
      <section className="page-hero bg-sand50">
        <div className="container split">
          <div className="stack" style={{ '--gap': '16px' } as CSSProperties}>
            <RoofFrame />
            <span className="eyebrow">{t('For property owners', 'لملاك العقارات')}</span>
            <h1 className="display" style={{ fontSize: 'clamp(34px,4.4vw,54px)' }}>{t('Have a property? Let’s help you find the right tenants.', 'عندك عقار؟ خلينا نساعدك تلاقي السكان المناسبين.')}</h1>
            <p className="lead">{t('List your apartment, room, or shared accommodation and connect with students looking for their next home.', 'اعرض شقتك أو أوضتك أو سكنك المشترك، واتواصل مع طلبة بيدوروا على بيتهم الجديد.')}</p>
            <div className="owner-list" style={{ margin: '8px 0' }}>
              {perks.map((p) => <span key={p} style={{ color: 'var(--ink)' }}><Icon name="check" />{p}</span>)}
            </div>
          </div>
          <OwnerForm />
        </div>
      </section>
      <section className="section mkz-anchor" id="verification">
        <div className="container">
          <SecHead eyebrow={t('How listing works', 'إزاي تعرض')} title={t('Live in three steps', 'عقارك أونلاين في ٣ خطوات')} />
          <div className="steps">
            {steps.map(([i, h, p], k) => (
              <div key={i} className="step reveal">
                <div className="step-badge">
                  <svg className="roofbg" viewBox="0 0 72 72" aria-hidden="true">
                    <path d="M4 30 36 6l32 24v36a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V30Z" style={{ fill: 'var(--white)', stroke: 'var(--clay)' }} strokeWidth="1.5" />
                    <path d="M4 30 36 6l32 24" fill="none" style={{ stroke: 'var(--terracotta)' }} strokeWidth="3" />
                  </svg>
                  <Icon name={i} size="lg" />
                  <span className="step-n">{num(k + 1)}</span>
                </div>
                <div>
                  <h3 className="h3" style={{ fontSize: 22 }}>{h}</h3>
                  <p>{p}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
