/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import { imgSrc } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import type { CmsPage } from '@/lib/api/cms';
import { CmsBody } from './CmsBody';
import { PageHero } from './PageHero';

/** About page: design content, plus the published CMS `about` page text (8.1) right after the hero. */
export function About({ lang, page }: { lang: Lang; page: CmsPage | null }) {
  const { t, href } = makeI18n(lang);
  const values: [IconName, string, string][] = [
    ['verified', t('Trust first', 'الثقة الأول'), t('Verified listings, clear contracts and no hidden costs.', 'إعلانات متوثقة وعقود واضحة ومفيش تكاليف مخفية.')],
    ['home', t('Belonging', 'الانتماء'), t('A home is more than four walls. We help people find places where they belong.', 'البيت أكتر من أربع حيطان. بنساعد الناس يلاقوا مكان يحسوا إنه بتاعهم.')],
    ['sparkle', t('Simplicity', 'البساطة'), t('Fewer steps, plain language and smart tools make big decisions feel easy.', 'خطوات أقل وكلام بسيط وأدوات ذكية بتسهّل القرارات الكبيرة.')],
    ['building', t('Built to last', 'معمول يعيش'), t('We think long-term — for the people we house, the owners we serve and their neighbourhoods.', 'بنفكر على المدى الطويل — للسكان والملاك والمناطق.')],
  ];
  return (
    <>
      <PageHero
        eyebrow={t('About MAKANZA', 'عن مكانزا')}
        title={t('Every place, under one roof.', 'كل مكان، تحت سقف واحد.')}
        sub={t('MAKANZA grows from the Arabic word makān — place. We believe finding a home should feel like coming home.', 'اسم مكانزا جاي من كلمة «مكان». إحنا مؤمنين إن التدوير على بيت لازم يكون إحساسه زي الرجوع للبيت.')}
      />
      {page && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container" style={{ maxWidth: 760 }}><div className="panel"><h2 className="h-sec">{page.title}</h2><CmsBody html={page.body_html} /></div></div>
        </section>
      )}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container split">
          <div className="photo reveal" style={{ aspectRatio: '4/3.2' }}>
            <img src={imgSrc('cooking')} alt={t('Students cooking together in a shared kitchen', 'طلبة بيطبخوا مع بعض في مطبخ مشترك')} loading="lazy" />
          </div>
          <div className="stack reveal" style={{ '--gap': '18px' } as CSSProperties}>
            <span className="eyebrow">{t('Our mission', 'مهمتنا')}</span>
            <h2 className="h2">{t('Make home-finding simple and safe.', 'نخلي التدوير على سكن سهل وآمن.')}</h2>
            <p className="lead">{t('Renting, buying and selling — with verified listings, clear steps and real people behind every deal. We’re starting with student accommodation in Beni Suef, because a student’s first room matters.', 'إيجار وشرا وبيع — بإعلانات متوثقة وخطوات واضحة وناس حقيقية ورا كل صفقة. بدأنا بسكن الطلبة في بني سويف، لأن أول أوضة للطالب فارقة.')}</p>
          </div>
        </div>
      </section>
      <section className="section bg-cedar why">
        <div className="roof-pattern" />
        <div className="container" style={{ position: 'relative' }}>
          <span className="eyebrow">{t('Our values', 'قيمنا')}</span>
          <h2 className="h2" style={{ margin: '12px 0 40px' }}>{t('What guides every decision', 'اللي بيوجّه كل قرار')}</h2>
          <div className="values">
            {values.map(([i, h, p]) => (
              <div key={i} className="ben reveal">
                <span className="bi"><Icon name={i} size="lg" /></span>
                <h3 className="h4">{h}</h3>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container" style={{ textAlign: 'center', maxWidth: 760 }}>
          <h2 className="h2 reveal">{t('The first place people think of — from first room to forever home.', 'أول مكان الناس تفكر فيه — من أول أوضة لبيت العمر.')}</h2>
          <div className="row wrap reveal" style={{ justifyContent: 'center', '--gap': '10px', marginTop: 28 } as CSSProperties}>
            <Link href={href('/search')} className="btn btn-primary btn-lg">{t('Find your place', 'دوّر على مكانك')}</Link>
            <Link href={href('/contact')} className="btn btn-outline btn-lg">{t('Talk to us', 'كلمنا')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
