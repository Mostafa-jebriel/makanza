'use client';

import type { ReactNode } from 'react';
import { AMENITIES, AMENITY_ICON, AREAS, TYPES, UNIS, type AmenityId, type AreaId, type TypeId, type UniId } from '@/lib/data';
import { PRICE_MAX, PRICE_MIN, type Filters } from '@/lib/filters';
import { DEMO_TODAY, furnLabel } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

const pct = (v: number) => ((v - PRICE_MIN) / (PRICE_MAX - PRICE_MIN)) * 100;
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
const FILTER_AMEN: AmenityId[] = ['wifi', 'ac', 'kitchen', 'washer', 'desk', 'balcony', 'elevator', 'security'];

export interface FilterPanelProps {
  f: Filters;
  /** live (not yet committed) price range while dragging/typing */
  range: [number, number];
  priceDraft: [string, string];
  onRange: (k: 'min' | 'max', v: number) => void;
  onPriceDraft: (k: 'min' | 'max', v: string) => void;
  onPriceCommit: (k: 'min' | 'max') => void;
  update: (patch: Partial<Filters>) => void;
  /** id prefix so the desktop and mobile copies don't share ids */
  idp: string;
}

function Chip({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon?: IconName; children: ReactNode }) {
  return (
    <button type="button" className={`chip chip-sm ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onClick}>
      {icon && <Icon name={icon} size="xs" />}{children}
    </button>
  );
}

/** All search filters. Rendered twice: desktop sidebar and the mobile bottom sheet. */
export function FilterPanel({ f, range, priceDraft, onRange, onPriceDraft, onPriceCommit, update, idp }: FilterPanelProps) {
  const i = useI18n();
  const { t, lt, money, num } = i;
  const [min, max] = range;

  return (
    <>
      <div className="fgroup"><h5>{t('University', 'الجامعة')}</h5><div className="fchips">
        <Chip on={!f.uni} onClick={() => update({ uni: '' })}>{t('Any', 'أي جامعة')}</Chip>
        {(Object.entries(UNIS) as [UniId, typeof UNIS[UniId]][]).map(([k, u]) => (
          <Chip key={k} on={f.uni === k} icon="cap" onClick={() => update({ uni: k })}>{lt(u)}</Chip>
        ))}
      </div></div>

      <div className="fgroup"><h5>{t('Location', 'المنطقة')}</h5><div className="fchips">
        {(Object.keys(AREAS) as AreaId[]).map((k) => (
          <Chip key={k} on={f.areas.includes(k)} onClick={() => update({ areas: toggle(f.areas, k) })}>{lt(AREAS[k].short)}</Chip>
        ))}
      </div></div>

      <div className="fgroup"><h5>{t('Distance from university', 'المسافة من الجامعة')} <span className="micro">{t('approx.', 'تقريبي')}</span></h5><div className="fchips">
        {([[0, t('Any', 'أي')], [10, t('≤ 10 min', '≤ ١٠ د')], [15, t('≤ 15 min', '≤ ١٥ د')], [20, t('≤ 20 min', '≤ ٢٠ د')]] as const).map(([v, l]) => (
          <Chip key={v} on={f.maxWalk === v} onClick={() => update({ maxWalk: v })}>{l}</Chip>
        ))}
      </div></div>

      <div className="fgroup"><h5>{t('Accommodation type', 'نوع السكن')}</h5><div className="fchips">
        {(Object.keys(TYPES) as TypeId[]).map((k) => (
          <Chip key={k} on={f.types.includes(k)} icon={TYPES[k].icon} onClick={() => update({ types: toggle(f.types, k) })}>{lt(TYPES[k].name)}</Chip>
        ))}
      </div></div>

      <div className="fgroup">
        <h5>{t('Monthly price', 'السعر الشهري')}<span className="micro num">{money(min)} – {money(max)}</span></h5>
        <div className="dual" dir="ltr">
          <div className="track" />
          <div className="fill" style={{ left: `${pct(min)}%`, right: `${100 - pct(max)}%` }} />
          <input type="range" min={PRICE_MIN} max={PRICE_MAX} step={250} value={min} aria-label={t('Minimum price', 'أقل سعر')} onChange={(e) => onRange('min', +e.target.value)} />
          <input type="range" min={PRICE_MIN} max={PRICE_MAX} step={250} value={max} aria-label={t('Maximum price', 'أعلى سعر')} onChange={(e) => onRange('max', +e.target.value)} />
        </div>
        <div className="price-inputs" style={{ marginTop: 10 }}>
          {(['min', 'max'] as const).map((k, n) => (
            <PriceInput key={k} k={k} n={n} value={priceDraft[n]} label={k === 'min' ? t('Min', 'أقل') : t('Max', 'أعلى')} onDraft={onPriceDraft} onCommit={onPriceCommit} />
          ))}
        </div>
      </div>

      <div className="fgroup"><h5>{t('Private / shared', 'خاص / مشترك')}</h5><div className="seg" style={{ display: 'flex' }}>
        {([['any', t('Any', 'أي')], ['private', t('Private', 'خاص')], ['shared', t('Shared', 'مشترك')]] as const).map(([v, l]) => (
          <button key={v} type="button" className={f.privacy === v ? 'is-on' : ''} aria-pressed={f.privacy === v} onClick={() => update({ privacy: v })} style={{ flex: 1, justifyContent: 'center' }}>{l}</button>
        ))}
      </div></div>

      <div className="fgroup"><h5>{t('Furnishing', 'الفرش')}</h5><div className="fchips">
        {(['full', 'partial', 'none'] as const).map((k) => (
          <Chip key={k} on={f.furnished.includes(k)} onClick={() => update({ furnished: toggle(f.furnished, k) })}>{furnLabel(i, k)}</Chip>
        ))}
      </div></div>

      <div className="fgroup">
        <label className="check row between" style={{ justifyContent: 'space-between' }}>
          <span className="row" style={{ '--gap': '10px' } as React.CSSProperties}><Icon name="bolt" size="sm" />{t('Bills included', 'شامل الفواتير')}</span>
          <span className="switch"><input type="checkbox" checked={f.bills} onChange={(e) => update({ bills: e.target.checked })} /></span>
        </label>
        <label className="check row between" style={{ justifyContent: 'space-between' }}>
          <span className="row" style={{ '--gap': '10px' } as React.CSSProperties}><Icon name="verified" size="sm" />{t('Verified listings only', 'المتوثق بس')}</span>
          <span className="switch"><input type="checkbox" checked={f.verified} onChange={(e) => update({ verified: e.target.checked })} /></span>
        </label>
      </div>

      <div className="fgroup"><h5><label htmlFor={`${idp}date`}>{t('Available from', 'متاح من')}</label></h5>
        <input className="input" id={`${idp}date`} type="date" value={f.date} min={DEMO_TODAY} aria-label={t('Move-in date', 'تاريخ السكن')} onChange={(e) => update({ date: e.target.value })} />
      </div>

      <div className="fgroup"><h5>{t('Available beds', 'سراير فاضية')}</h5>
        <div className="stepper">
          <button type="button" disabled={f.beds <= 1} aria-label="-" onClick={() => update({ beds: Math.max(1, f.beds - 1) })}><Icon name="minus" size="sm" /></button>
          <span className="num" aria-live="polite">{num(f.beds)}+</span>
          <button type="button" disabled={f.beds >= 4} aria-label="+" onClick={() => update({ beds: Math.min(4, f.beds + 1) })}><Icon name="plus" size="sm" /></button>
        </div>
      </div>

      <div className="fgroup"><h5>{t('Gender preference', 'مخصص لـ')}</h5>
        <p className="hint" style={{ margin: '-6px 0 10px' }}>{t('Shown only where the listing rules specify it.', 'بيظهر بس لو قواعد الإعلان محددة ده.')}</p>
        <div className="fchips">
          {([['any', t('Any', 'أي')], ['female', t('Female students', 'طالبات')], ['male', t('Male students', 'طلبة')]] as const).map(([v, l]) => (
            <Chip key={v} on={f.gender === v} onClick={() => update({ gender: v })}>{l}</Chip>
          ))}
        </div>
      </div>

      <div className="fgroup" style={{ border: 0 }}><h5>{t('Amenities', 'المميزات')}</h5><div className="fchips">
        {FILTER_AMEN.map((a) => (
          <Chip key={a} on={f.amen.includes(a)} icon={AMENITY_ICON[a]} onClick={() => update({ amen: toggle(f.amen, a) })}>{lt(AMENITIES[a])}</Chip>
        ))}
      </div></div>
    </>
  );
}

function PriceInput({ k, value, label, onDraft, onCommit }: { k: 'min' | 'max'; n: number; value: string; label: string; onDraft: FilterPanelProps['onPriceDraft']; onCommit: FilterPanelProps['onPriceCommit'] }) {
  return (
    <>
      {k === 'max' && <span className="muted">–</span>}
      <input
        className="input" type="number" inputMode="numeric" min={PRICE_MIN} max={PRICE_MAX} step={250} value={value} aria-label={label}
        onChange={(e) => onDraft(k, e.target.value)}
        onBlur={() => onCommit(k)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onCommit(k); } }}
      />
    </>
  );
}
