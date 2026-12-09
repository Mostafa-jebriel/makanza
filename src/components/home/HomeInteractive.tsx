'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { TESTIMONIALS, type Listing } from '@/lib/data';
import { daysAgo } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { PropertyCard, Stars } from '@/components/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { usePublicListings } from '@/lib/api/useListings';

/** "Most requested / Just added" tabbed horizontal collections. */
export function Collections() {
  const { t, num, href, isAr, lang } = useI18n();
  const { listings: LISTINGS } = usePublicListings(lang);
  const [tab, setTab] = useState<'popular' | 'fresh'>('popular');
  const track = useRef<HTMLDivElement>(null);
  const cols = {
    popular: {
      label: t('Featured', 'مميز'), icon: 'sparkle' as const,
      sub: t('Places highlighted by the MAKANZA team.', 'أماكن اختارها فريق مكانزا.'),
      list: LISTINGS.slice().sort((a, b) => +!!b.featured - +!!a.featured || +b.verified - +a.verified).slice(0, 6), sort: 'rec',
    },
    fresh: {
      label: t('Just added', 'نزل جديد'), icon: 'plus' as const,
      sub: t('The latest listings on MAKANZA — be the first to request a viewing.', 'أحدث الإعلانات على مكانزا — كن أول واحد يطلب معاينة.'),
      list: LISTINGS.slice().sort((a, b) => b.added.localeCompare(a.added)).slice(0, 6), sort: 'recent',
    },
  };
  const c = cols[tab];
  const scroll = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector('.col-item');
    const w = card ? card.getBoundingClientRect().width + 20 : 300;
    el.scrollBy({ left: dir * w * (isAr ? -1 : 1), behavior: 'smooth' });
  };
  const meta = (p: Listing) => {
    if (tab === 'popular') return p.rating?.count ? <span className="col-stat"><b className="num">{num(p.rating.average ?? 0)}</b> ★ · {num(p.rating.count)} {t('reviews', 'تقييم')}</span> : <span className="col-stat">{p.verified ? t('Verified owner', 'مالك متوثق') : t('New on MAKANZA', 'جديد على مكانزا')}</span>;
    const d = daysAgo(p.added);
    return <span className="col-stat">{d === 0 ? t('Added today', 'نزل النهارده') : t(`Added ${d} days ago`, `نزل من ${num(d)} يوم`)}</span>;
  };
  return (
    <div id="cols">
      <div className="col-bar">
        <div className="col-tabs" role="tablist">
          {(Object.keys(cols) as (keyof typeof cols)[]).map((k) => (
            <button key={k} role="tab" type="button" aria-selected={k === tab} className={k === tab ? 'is-on' : ''} onClick={() => setTab(k)}>
              <Icon name={cols[k].icon} size="sm" />{cols[k].label}<span className="num">{num(cols[k].list.length)}</span>
            </button>
          ))}
        </div>
        <div className="row" style={{ ['--gap' as string]: '8px' }}>
          <Link href={href(`/search${c.sort === 'pop' ? '?sort=pop' : '?sort=recent'}`)} className="link hide-sm" style={{ fontSize: 14 }}>{t('View all', 'عرض الكل')}<Icon name="arrowR" size="xs" /></Link>
          <button type="button" className="col-arrow" onClick={() => scroll(-1)} aria-label={t('Previous', 'السابق')}><Icon name="arrowL" size="sm" /></button>
          <button type="button" className="col-arrow" onClick={() => scroll(1)} aria-label={t('Next', 'التالي')}><Icon name="arrowR" size="sm" /></button>
        </div>
      </div>
      <p className="col-sub">{c.sub}</p>
      <div className="col-track" ref={track} role="tabpanel">
        {c.list.map((p, i) => (
          <div className="col-item" key={p.id}>
            {tab === 'popular' && <span className="col-rank num">{num(i + 1)}</span>}
            <PropertyCard p={p} showHot={false} />
            <div className="col-meta"><Icon name={tab === 'popular' ? 'sparkle' : 'clock'} size="xs" />{meta(p)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Testimonial slider (sample content). */
export function QuoteSlider() {
  const { t, lt, num } = useI18n();
  const [idx, setIdx] = useState(0);
  const q = TESTIMONIALS[idx];
  const n = TESTIMONIALS.length;
  return (
    <div className="qs" aria-roledescription="carousel">
      <span className="qs-mark" aria-hidden="true">“</span>
      <blockquote className="qs-text" aria-live="polite">{lt(q.text)}</blockquote>
      <div className="qs-foot">
        <div className="row wrap" style={{ ['--gap' as string]: '14px' }}>
          <span className="avatar" style={{ width: 48, height: 48 }}>{lt(q.name)[0]}</span>
          <span><b style={{ display: 'block', color: 'var(--linen)' }}>{lt(q.name)}</b><small style={{ color: '#b9c6c1' }}>{lt(q.meta)}</small></span>
          <Stars n={q.rating} />
        </div>
        <div className="row" style={{ ['--gap' as string]: '8px' }}>
          <span className="num qs-count">{num(idx + 1)} / {num(n)}</span>
          <button type="button" className="qs-btn" onClick={() => setIdx((idx - 1 + n) % n)} aria-label={t('Previous', 'السابق')}><Icon name="arrowL" size="sm" /></button>
          <button type="button" className="qs-btn" onClick={() => setIdx((idx + 1) % n)} aria-label={t('Next', 'التالي')}><Icon name="arrowR" size="sm" /></button>
        </div>
      </div>
    </div>
  );
}

/** "Find your place" scrolls to the search widget and opens the location field. */
export function FindPlaceButton() {
  const { t } = useI18n();
  return (
    <a
      href="#search-widget"
      className="btn btn-primary btn-lg"
      onClick={(e) => {
        e.preventDefault();
        const w = document.getElementById('search-widget');
        w?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => (w?.querySelector('.sf') as HTMLElement | null)?.click(), 450);
      }}
    >
      <Icon name="search" />{t('Find Your Place', 'دوّر على مكانك')}
    </a>
  );
}
