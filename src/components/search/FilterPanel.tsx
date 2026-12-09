'use client';

import type { ReactNode } from 'react';
import { AMENITY_ICON, TYPES, type AmenityId, type TypeId } from '@/lib/data';
import { KM_PRESETS, RTYPE_OF, type Filters } from '@/lib/filters';
import type { SearchRefs } from '@/lib/api/useListings';
import { DEMO_TODAY, furnLabel } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export interface FilterPanelProps {
  f: Filters;
  /** universities, locations and amenities from the API */
  refs: SearchRefs & { retry: () => void };
  /** price inputs being typed (committed on blur / Enter) */
  priceDraft: [string, string];
  onPriceDraft: (k: 'min' | 'max', v: string) => void;
  onPriceCommit: (k: 'min' | 'max') => void;
  update: (patch: Partial<Filters>) => void;
  /** id prefix so the desktop and mobile copies don't share ids */
  idp: string;
}

function Chip({ on, onClick, icon, disabled, children }: { on: boolean; onClick?: () => void; icon?: IconName; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" className={`chip chip-sm ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} size="xs" />}{children}
    </button>
  );
}

/** All search filters. Rendered twice: desktop sidebar and the mobile bottom sheet. */
export function FilterPanel({ f, refs, priceDraft, onPriceDraft, onPriceCommit, update, idp }: FilterPanelProps) {
  const i = useI18n();
  const { t, lt, money } = i;
  // The distance filter needs university coordinates; universities without them cannot be searched by distance.
  const unis = refs.unis.filter((u) => u.latitude != null && u.longitude != null);
  const amenIcon = (key?: string): IconName => (key && key in AMENITY_ICON ? AMENITY_ICON[key as AmenityId] : 'check');
  const priceLabel = f.min == null && f.max == null ? t('Any', 'أي سعر')
    : f.max == null ? `${t('From', 'من')} ${money(f.min!)}` : f.min == null ? `${t('Up to', 'لحد')} ${money(f.max)}` : `${money(f.min)} – ${money(f.max)}`;

  return (
    <>
      {refs.error && (
        <div className="fgroup" role="alert">
          <p className="hint" style={{ color: 'var(--danger)', margin: '0 0 8px' }}>{t('University, location and amenity options could not be loaded.', 'اختيارات الجامعة والمنطقة والمميزات متحمّلتش.')}</p>
          <button type="button" className="btn btn-sm btn-outline" onClick={refs.retry} disabled={refs.loading}>{t('Try again', 'حاول تاني')}</button>
        </div>
      )}

      <div className="fgroup"><h5>{t('University', 'الجامعة')}</h5><div className="fchips">
        <Chip on={!f.uni} onClick={() => update({ uni: null })}>{t('Any', 'أي جامعة')}</Chip>
        {unis.map((u) => (
          <Chip key={u.id} on={f.uni === u.id} icon="cap" onClick={() => update({ uni: u.id })}>{u.name}</Chip>
        ))}
        {refs.loading && !unis.length && <span className="hint">{t('Loading…', 'جاري التحميل…')}</span>}
      </div></div>

      <div className="fgroup"><h5>{t('Distance from university', 'المسافة من الجامعة')} <span className="micro">{t('straight line', 'خط مستقيم')}</span></h5>
        <div className="fchips">
          <Chip on={!f.km} onClick={() => update({ km: 0 })}>{t('Any', 'أي')}</Chip>
          {KM_PRESETS.map((v) => (
            <Chip key={v} on={f.km === v} onClick={() => update({ km: v })}>{t(`≤ ${v} km`, `≤ ${i.num(v)} كم`)}</Chip>
          ))}
        </div>
        {(f.uni && !f.km) ? <p className="hint" style={{ marginTop: 8 }}>{t('Choose a distance to search near this university.', 'اختار مسافة عشان تدور جنب الجامعة دي.')}</p>
          : (!f.uni && f.km) ? <p className="hint" style={{ marginTop: 8 }}>{t('Choose a university to use the distance.', 'اختار جامعة عشان المسافة تتطبق.')}</p> : null}
      </div>

      <div className="fgroup"><h5><label htmlFor={`${idp}loc`}>{t('Location', 'المنطقة')}</label></h5>
        <select className="select" id={`${idp}loc`} value={f.loc ?? ''} onChange={(e) => update({ loc: e.target.value ? Number(e.target.value) : null })}>
          <option value="">{t('Any location', 'أي منطقة')}</option>
          {refs.locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          {f.loc && !refs.locs.some((l) => l.id === f.loc) && <option value={f.loc}>{t(`Location #${f.loc}`, `منطقة #${f.loc}`)}</option>}
        </select>
      </div>

      <div className="fgroup"><h5>{t('Accommodation type', 'نوع السكن')}</h5><div className="fchips">
        {(Object.keys(TYPES) as TypeId[]).map((k) => (
          <Chip key={k} on={f.rtype === RTYPE_OF[k]} icon={TYPES[k].icon} onClick={() => update({ rtype: f.rtype === RTYPE_OF[k] ? '' : RTYPE_OF[k] })}>{lt(TYPES[k].name)}</Chip>
        ))}
      </div>
        <p className="hint" style={{ marginTop: 8 }}>{t('Private and shared rooms are searched together.', 'الأوض الفردي والمشتركة بتتبحث مع بعض.')}</p>
      </div>

      <div className="fgroup">
        <h5>{t('Price', 'السعر')}<span className="micro num">{priceLabel}</span></h5>
        <div className="price-inputs">
          {(['min', 'max'] as const).map((k, n) => (
            <PriceInput key={k} k={k} value={priceDraft[n]} label={k === 'min' ? t('Min', 'أقل') : t('Max', 'أعلى')} placeholder={t('Any', 'أي')} onDraft={onPriceDraft} onCommit={onPriceCommit} />
          ))}
        </div>
      </div>

      <div className="fgroup"><h5><label htmlFor={`${idp}date`}>{t('Available on', 'متاح يوم')}</label></h5>
        <input className="input" id={`${idp}date`} type="date" value={f.date} min={DEMO_TODAY} aria-label={t('Move-in date', 'تاريخ السكن')} onChange={(e) => update({ date: e.target.value })} />
      </div>

      <div className="fgroup"><h5>{t('Amenities', 'المميزات')}</h5><div className="fchips">
        {refs.amens.map((a) => (
          <Chip key={a.id} on={f.amen.includes(a.id)} icon={amenIcon(a.key)} onClick={() => update({ amen: toggle(f.amen, a.id) })}>{a.name}</Chip>
        ))}
        {refs.loading && !refs.amens.length && <span className="hint">{t('Loading…', 'جاري التحميل…')}</span>}
      </div></div>

      {/* No backend filter for these yet: shown disabled, never applied. */}
      <div className="fgroup" style={{ border: 0, opacity: 0.55 }} aria-disabled="true">
        <h5>{t('More filters', 'فلاتر تانية')} <span className="micro">{t('coming soon', 'قريباً')}</span></h5>
        <p className="hint" style={{ margin: '-6px 0 10px' }}>{t('Private / shared, furnishing, bills, verified only, free beds and gender are not available in search yet.', 'خاص / مشترك، الفرش، الفواتير، المتوثق بس، السراير الفاضية والنوع لسه مش متاحين في البحث.')}</p>
        <div className="fchips">
          {(['full', 'partial', 'none'] as const).map((k) => <Chip key={k} on={false} disabled>{furnLabel(i, k)}</Chip>)}
          <Chip on={false} disabled icon="bolt">{t('Bills included', 'شامل الفواتير')}</Chip>
          <Chip on={false} disabled icon="verified">{t('Verified only', 'المتوثق بس')}</Chip>
        </div>
      </div>
    </>
  );
}

function PriceInput({ k, value, label, placeholder, onDraft, onCommit }: { k: 'min' | 'max'; value: string; label: string; placeholder: string; onDraft: FilterPanelProps['onPriceDraft']; onCommit: FilterPanelProps['onPriceCommit'] }) {
  return (
    <>
      {k === 'max' && <span className="muted">–</span>}
      <input
        className="input" type="number" inputMode="numeric" min={0} step={50} value={value} aria-label={label} placeholder={placeholder}
        onChange={(e) => onDraft(k, e.target.value)}
        onBlur={() => onCommit(k)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onCommit(k); } }}
      />
    </>
  );
}
