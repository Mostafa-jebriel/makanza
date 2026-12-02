'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { TOP_REQ, TYPES, AREAS, type Listing, type RequestStatus } from '@/lib/data';
import { furnLabel, imgSrc, priceUnit, spacesLabel, statusMeta, walkLabel } from '@/lib/listing';
import { Icon } from './Icon';
import { useApp, useI18n } from './providers/AppProvider';

/* Small shared building blocks used across pages. Class names map to the design-system CSS. */

export function FavButton({ id, className = '', style }: { id: string; className?: string; style?: React.CSSProperties }) {
  const { favs, toggleFav, i18n } = useApp();
  const on = favs.has(id);
  return (
    <button
      type="button"
      className={`fav ${on ? 'is-on pop-anim' : ''} ${className}`}
      style={style}
      aria-pressed={on}
      aria-label={i18n.t('Save property', 'احفظ العقار')}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFav(id); }}
    >
      <Icon name="heart" />
    </button>
  );
}

export function BadgeVerified() {
  const { t } = useI18n();
  return <span className="badge badge-verified"><Icon name="verified" />{t('Verified', 'متوثق')}</span>;
}

export function Stars({ n }: { n: number }) {
  return (
    <div className="stars" aria-label={`${n}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" className={i <= n ? '' : 'off'} />)}
    </div>
  );
}

export function StatusPill({ s }: { s: RequestStatus | 'active' }) {
  const i = useI18n();
  const [cls, label] = statusMeta(i, s);
  return <span className={`status ${cls}`}>{label}</span>;
}

/** Numbered editorial section heading. */
export function SecHead({ eyebrow, title, sub, action, n }: { eyebrow: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode; n?: string }) {
  return (
    <div className="ed-head reveal">
      <div className="ed-head-l">{n && <span className="ed-num num">{n}</span>}<span className="eyebrow">{eyebrow}</span></div>
      <div className="ed-head-r"><h2 className="h2">{title}</h2>{sub && <p className="lead">{sub}</p>}</div>
      {action && <div className="ed-head-a">{action}</div>}
    </div>
  );
}

/** Listing card: white card with price on the photo. The whole card links to the property page. */
export function PropertyCard({ p, className = '', showHot = true, style }: { p: Listing; className?: string; showHot?: boolean; style?: React.CSSProperties }) {
  const i = useI18n();
  const { t, lt, money } = i;
  const type = TYPES[p.type];
  const hot = showHot && TOP_REQ.includes(p.id);
  return (
    <article className={`pcard ccard ${className}`} style={style}>
      <div className="pcard-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgSrc(p.imgs[0])} alt={lt(p.title)} loading="lazy" />
        <div className="pcard-tags">
          {p.verified && <BadgeVerified />}
          {p.isNew && <span className="badge badge-new">{t('New', 'جديد')}</span>}
          {hot && <span className="badge badge-hot"><Icon name="sparkle" />{t('Most requested', 'الأكثر طلباً')}</span>}
        </div>
        <FavButton id={p.id} />
        <div className="cc-price"><span className="num">{money(p.price)}</span><small>{priceUnit(i, p)}</small></div>
        <div className="pcard-dots">{p.imgs.slice(0, 5).map((_, k) => <i key={k} />)}</div>
      </div>
      <div className="pcard-body">
        <div className="pcard-type"><Icon name={type.icon} size="xs" />{lt(type.name)}</div>
        <h3 className="pcard-title">
          <Link href={i.href(`/property/${p.id}`)} className="pcard-link">{lt(p.title)}</Link>
        </h3>
        <div className="pcard-loc"><Icon name="pin" />{lt(AREAS[p.area].short)}</div>
        <div className="pcard-loc"><Icon name={p.mode === 'walk' ? 'walk' : 'bus'} />{walkLabel(i, p)}</div>
        <div className="pcard-facts">
          <span><Icon name="sofa" />{furnLabel(i, p.furnished)}</span>
          {p.bills && <span><Icon name="bolt" />{t('Bills included', 'شامل الفواتير')}</span>}
        </div>
        <div className="pcard-foot">
          <span className="cc-avail"><Icon name="door" size="xs" />{spacesLabel(i, p)}</span>
          <span className="view">{t('View details', 'التفاصيل')}<Icon name="arrowR" /></span>
        </div>
      </div>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="pcard" style={{ pointerEvents: 'none' }} aria-hidden="true">
      <div className="pcard-media sk" style={{ borderRadius: 0 }} />
      <div className="pcard-body">
        <div className="sk" style={{ height: 12, width: '40%' }} /><div className="sk" style={{ height: 18, width: '90%' }} />
        <div className="sk" style={{ height: 12, width: '60%' }} /><div className="sk" style={{ height: 12, width: '75%' }} />
        <div className="pcard-foot"><div className="sk" style={{ height: 22, width: '45%' }} /><div className="sk" style={{ height: 14, width: '25%' }} /></div>
      </div>
    </div>
  );
}

/** Roofline motif from the symbol (graphic language, slide 25). */
export function RoofFrame({ stroke = '#C4532D', w = 3 }: { stroke?: string; w?: number }) {
  return (
    <svg viewBox="0 0 140 30" className="roof-frame" aria-hidden="true">
      <path d="M4 27 70 4l66 23" fill="none" stroke={stroke} strokeWidth={w} strokeLinejoin="miter" />
    </svg>
  );
}
