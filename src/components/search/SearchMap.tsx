'use client';

import Link from 'next/link';
import { AREAS, UNIS, type Listing } from '@/lib/data';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';

/** Schematic (not-to-scale) map of the results with price pins; pin positions are illustrative, not real coordinates. */
export function SearchMap({ list }: { list: Listing[] }) {
  const { i18n, toast } = useApp();
  const { t, lt, money, href } = i18n;
  const noZoom = () => toast(t('Zoom isn’t available on this schematic map', 'التكبير مش متاح في الخريطة التوضيحية دي'), 'info');
  return (
    <div className="map" role="region" aria-label={t('Schematic map of results', 'خريطة توضيحية للنتايج')}>
      <svg className="base" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <rect width="100" height="100" fill="#efe8da" />
        <g stroke="#fbf7f1" strokeWidth="1.6" fill="none"><path d="M0 50 H100" /><path d="M30 0 V100" /><path d="M0 75 L56 70" /><path d="M14 0 L44 100" /><path d="M68 0 V100" /><path d="M68 40 H100" /><path d="M68 72 H100" /><path d="M85 40 V100" /></g>
        <g stroke="#fbf7f1" strokeWidth=".7" fill="none" opacity=".9"><path d="M0 25 H56" /><path d="M0 62 H56" /><path d="M20 0 V100" /><path d="M42 0 V100" /><path d="M76 0 V100" /><path d="M68 55 H100" /><path d="M68 86 H100" /></g>
        <path d="M58 -2 C 55 20, 62 35, 58 52 S 54 80, 60 102" fill="none" stroke="#cbdad4" strokeWidth="7" />
        <path d="M58 -2 C 55 20, 62 35, 58 52 S 54 80, 60 102" fill="none" stroke="#bccfc8" strokeWidth="1" />
        <rect x="22" y="36" width="14" height="10" rx="1.5" fill="#e2d8c3" /><rect x="73" y="52" width="13" height="10" rx="1.5" fill="#e2d8c3" />
      </svg>
      <span className="mlabel" style={{ left: '56%', top: '12%', color: '#4b6a63', background: 'transparent' }}>{t('River Nile', 'نهر النيل')}</span>
      <span className="mlabel" style={{ left: '29%', top: '36%' }}><Icon name="cap" size="xs" />{lt(UNIS.bsu)}</span>
      <span className="mlabel" style={{ left: '80%', top: '51%' }}><Icon name="cap" size="xs" />{lt(UNIS.nahda)}</span>
      <span className="mlabel" style={{ left: '36%', top: '80%', background: 'transparent', color: 'var(--olive)' }}>{t('Downtown', 'وسط البلد')}</span>
      <span className="mlabel" style={{ left: '84%', top: '90%', background: 'transparent', color: 'var(--olive)' }}>{t('New Beni Suef', 'بني سويف الجديدة')}</span>
      {list.map((p) => {
        const a = AREAS[p.area];
        const off = list.filter((x) => x.area === p.area).findIndex((x) => x.id === p.id);
        const x = a.x + ((off % 3) - 1) * 7;
        const y = a.y + Math.floor(off / 3) * 8 + (off % 2 ? 5 : -3);
        return (
          <Link key={p.id} href={href(`/property/${p.id}`)} className="mpin" style={{ left: `${x}%`, top: `${y}%` }} aria-label={`${lt(p.title)} · ${money(p.price)}`}>
            {money(p.price)}
          </Link>
        );
      })}
      <div className="map-ctrl">
        <button type="button" aria-label="+" onClick={noZoom}><Icon name="plus" size="sm" /></button>
        <button type="button" aria-label="-" onClick={noZoom}><Icon name="minus" size="sm" /></button>
      </div>
      <span className="map-note"><Icon name="info" size="xs" /> {t('Schematic map · not to scale · approximate pin positions', 'خريطة توضيحية · مش بمقياس رسم · أماكن النقاط تقريبية')}</span>
    </div>
  );
}
