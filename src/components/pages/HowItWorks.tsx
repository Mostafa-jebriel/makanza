/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import { imgSrc } from '@/lib/listing';
import type { ImgName } from '@/lib/data';
import { Icon } from '@/components/Icon';
import { SecHead } from '@/components/ui';
import { PageHero } from './PageHero';

export function HowItWorks({ lang }: { lang: Lang }) {
  const { t, num, href, isAr } = makeI18n(lang);
  const steps: [string, string, ImgName][] = [
    [t('Search', 'دوّر'), t('Tell us where you study, what kind of place you want, your budget and when you move in. Filters let you narrow down by distance, furnishing, bills and more.', 'قولنا بتدرس فين، وعايز مكان إزاي، وميزانيتك، وهتسكن إمتى. الفلاتر بتساعدك تضيّق البحث بالمسافة والفرش والفواتير وغيرهم.'), 'hero'],
    [t('Explore', 'قارن'), t('Compare real photos, monthly prices, which rooms and beds are free, house rules and what’s nearby. Save favourites to decide later.', 'قارن الصور الحقيقية والأسعار الشهرية والأوض والسراير الفاضية وقواعد السكن واللي قريب منك. احفظ المفضل وقرر بعدين.'), 'twin'],
    [t('Connect & book', 'تواصل واحجز'), t('Message the owner, request a viewing or a booking. The owner replies, you agree on the details, and the rental is confirmed once you both sign.', 'ابعت للمالك، اطلب معاينة أو حجز. المالك بيرد، تتفقوا على التفاصيل، والإيجار بيتأكد لما تمضوا.'), 'keys'],
  ];
  const types: [string, string, string][] = [
    [t('Viewing request', 'طلب معاينة'), t('Ask to visit. It doesn’t reserve anything.', 'بتطلب تزور المكان. مش بيحجز حاجة.'), 'st-pending'],
    [t('Booking request', 'طلب حجز'), t('Ask to reserve from your move-in date. The owner can accept, suggest changes or decline.', 'بتطلب تحجز من تاريخ السكن. المالك يقبل أو يقترح تعديل أو يعتذر.'), 'st-review'],
    [t('Confirmed rental', 'إيجار مؤكد'), t('The place is yours once you both sign the rental agreement.', 'المكان بيبقى ليك لما تمضوا عقد الإيجار.'), 'st-confirmed'],
  ];
  const dir = isAr ? 'rtl' : 'ltr';
  const flip = isAr ? 'ltr' : 'rtl';
  return (
    <>
      <PageHero
        eyebrow={t('How it works', 'إزاي بنشتغل')}
        title={t('From first search to your keys.', 'من أول بحث لحد المفتاح.')}
        sub={t('A simple, honest process — with clear steps and real people behind every listing.', 'خطوات بسيطة وصريحة — وناس حقيقية ورا كل إعلان.')}
      />
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container stack" style={{ '--gap': 'clamp(48px,7vw,96px)' } as CSSProperties}>
          {steps.map(([h, p, im], k) => (
            <div key={k} className="split reveal" style={k % 2 ? { direction: flip } : undefined}>
              <div style={{ direction: dir }}>
                <span className="step-n" style={{ position: 'static', width: 40, height: 40, fontSize: 16, display: 'inline-grid', marginBottom: 18 }}>{num(k + 1)}</span>
                <h2 className="h2" style={{ marginBottom: 14 }}>{h}</h2>
                <p className="lead">{p}</p>
              </div>
              <div className="photo" style={{ aspectRatio: '4/3' }}><img src={imgSrc(im)} alt="" loading="lazy" /></div>
            </div>
          ))}
        </div>
      </section>
      <section className="section bg-sand50">
        <div className="container">
          <SecHead eyebrow={t('Request types', 'أنواع الطلبات')} title={t('Viewing, booking, confirmed — what’s the difference?', 'معاينة، حجز، مؤكد — إيه الفرق؟')} />
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
            {types.map(([h, p, c]) => (
              <div key={c} className="card card-pad reveal">
                <span className={`status ${c}`} style={{ marginBottom: 16 }}>{h}</span>
                <p className="muted">{p}</p>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 40 }}>
            <Link href={href('/search')} className="btn btn-primary btn-lg"><Icon name="search" />{t('Start searching', 'ابدأ دوّر')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
