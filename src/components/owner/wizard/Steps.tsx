'use client';

/* Add-property wizard step bodies + review (design B2 p-wizard.js wzStepBody / wzReview). */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { Field, Pill } from '@/components/portal/ui';
import { BED_STATUS, FACILITY, FURNISHING, PRICING_MODE, PROPERTY_TYPE, ROOM_TYPE, UNIVERSITY, UTILITY } from '@/lib/portal/labels';
import type { BedStatus } from '@/lib/owner/types';
import type { LText } from '@/lib/i18n';
import { useOwner } from '@/components/owner/OwnerPortal';
import { PhotoManager } from './PhotoManager';
import { IMAGE_MAX_PER_UPLOAD } from '@/lib/api/owner';
import { useSearchRefs } from '@/lib/api/useListings';
import { WZ, bump, modeForType, newRoom, addPhotoFiles, wuid, type NumIn, type WzData, type WzRoom } from './store';

const gap = (g: string, extra?: CSSProperties) => ({ ['--gap' as string]: g, ...extra }) as CSSProperties;
const PTYPE_ICON: Record<string, IconName> = { full_apartment: 'building', shared_apartment: 'home', private_rooms: 'bed', shared_rooms: 'users', shared_beds: 'bunk' };
const numIn = (v: string): NumIn => (v === '' ? '' : +v);

function Options({ map }: { map: Record<string, LText | { label: LText }> }) {
  const { lt } = useApp().i18n;
  return <>{Object.entries(map).map(([k, v]) => <option key={k} value={k}>{lt('label' in v ? v.label : v)}</option>)}</>;
}

/** Shared editing helpers: write a value, clear that field's error, re-render. */
function useEdit() {
  const d = WZ.data!;
  const clear = (k: string) => { if (WZ.errors[k]) { const e = { ...WZ.errors }; delete e[k]; WZ.errors = e; } };
  const set = <K extends keyof WzData>(k: K, v: WzData[K]) => { d[k] = v; clear(k as string); bump(); };
  const setRoom = <K extends keyof WzRoom>(r: WzRoom, k: K, v: WzRoom[K]) => { r[k] = v; clear('r_' + r.key); bump(); };
  return { d, set, setRoom, clear, err: (k: string) => WZ.errors[k] ?? null };
}

/** Area options = the API's active locations (`/locations`), never the site's fixed sample list (Stage B G1).
    The wizard stores the chosen location id in `d.area`. */
function useAreaOptions() {
  const i18n = useApp().i18n;
  const refs = useSearchRefs(i18n.lang);
  const byId = new Map(refs.locs.map((x) => [x.id, x]));
  const locs = refs.locs.filter((x) => x.type !== 'country').map((x) => {
    const parent = x.parent_id != null ? byId.get(x.parent_id) : undefined;
    return { id: String(x.id), label: parent && parent.type !== 'country' ? `${parent.name} — ${x.name}` : x.name };
  }).sort((a, b) => a.label.localeCompare(b.label, i18n.lang));
  return { refs, locs };
}

/* ---------- 1 · Basic ---------- */
export function StepBasic() {
  const { t, lt } = useApp().i18n;
  const { d, set, err } = useEdit();
  const { refs, locs } = useAreaOptions();
  return (
    <div className="fg">
      <Field className="full" label={t('Property name', 'اسم العقار')} htmlFor="wz-name" req error={err('name')}>
        <input id="wz-name" className="input" value={d.name} onChange={(e) => set('name', e.target.value)} placeholder={t('e.g. Sunny flat near the university gate', 'مثلاً شقة منوّرة جنب بوابة الجامعة')} maxLength={80} />
      </Field>
      <Field className="full" label={t('Property type', 'نوع العقار')} req>
        <div className="ptype" role="radiogroup" aria-label={t('Property type', 'نوع العقار')}>
          {Object.entries(PROPERTY_TYPE).map(([k, v]) => (
            <button key={k} type="button" role="radio" aria-checked={d.type === k} className={d.type === k ? 'is-on' : ''}
              onClick={() => { d.type = k; d.pricingMode = modeForType(k); bump(); }}>
              <Icon name={PTYPE_ICON[k]} />{lt(v)}
            </button>
          ))}
        </div>
      </Field>
      <Field className="full" label={t('Description', 'الوصف')} htmlFor="wz-desc" req error={err('description')} hint={t('Plain, honest language works best. Say what’s included.', 'الكلام البسيط والصريح أحسن. قول إيه المتضمن.')}>
        <textarea id="wz-desc" className="textarea" maxLength={1200} value={d.description} onChange={(e) => set('description', e.target.value)}
          placeholder={t('What makes it a good home for students? Floor, light, distance, neighbours…', 'إيه اللي يخليه سكن كويس للطلبة؟ الدور، الإضاءة، المسافة، الجيران…')} />
      </Field>
      <Field label={t('University nearby', 'الجامعة القريبة')} htmlFor="wz-uni">
        <select id="wz-uni" className="select" value={d.university} onChange={(e) => set('university', e.target.value)}><Options map={UNIVERSITY} /></select>
      </Field>
      <Field label={t('Area / neighbourhood', 'المنطقة')} htmlFor="wz-area" req error={err('area')}>
        <select id="wz-area" className="select" value={locs.some((x) => x.id === d.area) ? d.area : ''} disabled={refs.loading || refs.error} onChange={(e) => set('area', e.target.value)}>
          <option value="">{refs.loading ? t('Loading areas…', 'بنحمّل المناطق…') : t('Choose the area', 'اختار المنطقة')}</option>
          {locs.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        {refs.error && <button type="button" className="btn btn-link btn-sm" onClick={refs.retry}>{t('Could not load the areas — retry', 'مقدرناش نحمّل المناطق — حاول تاني')}</button>}
      </Field>
      <Field className="full" label={t('Property address', 'العنوان')} htmlFor="wz-addr" req error={err('address')}>
        <input id="wz-addr" className="input" value={d.address} onChange={(e) => set('address', e.target.value)} placeholder={t('Street, building number, landmark', 'الشارع، رقم العمارة، علامة مميزة')} />
      </Field>
      <Field label={t('Contact phone', 'رقم التواصل')} htmlFor="wz-phone" req error={err('phone')} hint={t('Shared with students only after you accept their request.', 'بيظهر للطالب بس بعد ما تقبل طلبه.')}>
        <input id="wz-phone" className="input" dir="ltr" inputMode="tel" value={d.phone} onChange={(e) => set('phone', e.target.value)} />
      </Field>
      <div className="full">
        <Field label={t('Location on map', 'المكان على الخريطة')}>
          <div className="map-ph">
            <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="60" fill="#efe8da" /><g stroke="#fbf7f1" strokeWidth="1.4" fill="none"><path d="M0 30H100M30 0V60M70 0V60M0 45L100 40" /></g><path d="M58 -2C55 15 62 25 58 35S54 50 60 62" fill="none" stroke="#cbdad4" strokeWidth="5" /></svg>
            {d.pin && <span className="pin"><Icon name="pin" /></span>}
            <span className="note"><Icon name="info" size="xs" /> {t('Google Maps placeholder — the real map will be connected later.', 'مكان خريطة جوجل — الخريطة الحقيقية هتتوصل بعدين.')}</span>
            <button type="button" className="btn btn-light btn-sm" style={{ position: 'absolute', top: 10, insetInlineEnd: 10 }} aria-pressed={d.pin} onClick={() => set('pin', !d.pin)}>
              <Icon name="pin" size="sm" />{d.pin ? t('Pin dropped', 'اتحدد المكان') : t('Drop pin', 'حدد المكان')}
            </button>
          </div>
        </Field>
      </div>
    </div>
  );
}

/* ---------- 2 · Details ---------- */
export function StepDetails() {
  const { t, lt } = useApp().i18n;
  const { d, set, err } = useEdit();
  const toggle = (k: 'facilities', v: string) => { const f = d[k], i = f.indexOf(v); if (i > -1) f.splice(i, 1); else f.push(v); bump(); };
  const addRule = () => { const v = d.ruleDraft.trim(); if (!v) return; d.rules.push(v); d.ruleDraft = ''; bump(); };
  const quick = [t('Female students only', 'للطالبات فقط'), t('Male students only', 'للطلبة فقط'), t('Quiet hours after 11 pm', 'هدوء بعد ١١ بالليل'), t('No pets', 'ممنوع الحيوانات الأليفة')].filter((s) => !d.rules.includes(s));
  return (
    <div className="stack" style={gap('22px')}>
      <div className="fg3">
        <Field label={t('Total area', 'المساحة الكلية')} htmlFor="wz-area-m" req error={err('totalArea')} hint={t('Square metres', 'بالمتر المربع')}>
          <input id="wz-area-m" className="input" type="number" min={15} value={d.totalArea} onChange={(e) => set('totalArea', numIn(e.target.value))} placeholder="120" />
        </Field>
        <Field label={t('Number of floors', 'عدد الأدوار')} htmlFor="wz-floors">
          <input id="wz-floors" className="input" type="number" min={1} max={20} value={d.floors} onChange={(e) => set('floors', numIn(e.target.value))} />
        </Field>
        <Field label={t('Furnishing', 'الفرش')} htmlFor="wz-furn">
          <select id="wz-furn" className="select" value={d.furnishing} onChange={(e) => set('furnishing', e.target.value)}><Options map={FURNISHING} /></select>
        </Field>
        <Field label={t('Bedrooms', 'عدد الأوض')} htmlFor="wz-bedrooms" req error={err('bedrooms')}>
          <input id="wz-bedrooms" className="input" type="number" min={1} max={12} value={d.bedrooms} onChange={(e) => set('bedrooms', numIn(e.target.value))} />
        </Field>
        <Field label={t('Bathrooms', 'عدد الحمامات')} htmlFor="wz-baths" req error={err('bathrooms')}>
          <input id="wz-baths" className="input" type="number" min={1} max={8} value={d.bathrooms} onChange={(e) => set('bathrooms', numIn(e.target.value))} />
        </Field>
      </div>
      <Field label={t('Available facilities', 'المميزات المتاحة')}>
        <div className="row wrap" style={gap('8px')}>
          {Object.keys(FACILITY).map((f) => (
            <button key={f} type="button" className={`chip chip-sm ${d.facilities.includes(f) ? 'is-on' : ''}`} aria-pressed={d.facilities.includes(f)} onClick={() => toggle('facilities', f)}>{lt(FACILITY[f])}</button>
          ))}
        </div>
      </Field>
      <Field label={t('Property rules', 'قواعد السكن')}>
        <div className="rules-list">
          {d.rules.map((r, i) => (
            <div key={i} className="rl"><Icon name="flag" size="sm" /><span>{r}</span>
              <button type="button" onClick={() => { d.rules.splice(i, 1); bump(); }} aria-label={t('Remove rule', 'شيل القاعدة')}><Icon name="close" size="sm" /></button>
            </div>
          ))}
          <div className="row" style={gap('8px')}>
            <input className="input" value={d.ruleDraft} onChange={(e) => set('ruleDraft', e.target.value)} placeholder={t('e.g. Guests until 9 pm', 'مثلاً الزوار لحد ٩ بالليل')}
              aria-label={t('Property rules', 'قواعد السكن')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRule(); } }} />
            <button type="button" className="btn btn-outline" onClick={addRule}><Icon name="plus" size="sm" />{t('Add', 'إضافة')}</button>
          </div>
          <div className="row wrap" style={gap('6px')}>
            {quick.map((s) => <button key={s} type="button" className="chip chip-sm" onClick={() => { d.rules.push(s); bump(); }}><Icon name="plus" size="xs" />{s}</button>)}
          </div>
        </div>
      </Field>
    </div>
  );
}

/* ---------- 3 · Rooms & beds ---------- */
export function StepRooms() {
  const { i18n, toast } = useApp();
  const { t, lt, num } = i18n;
  const { d, setRoom, err, clear } = useEdit();
  const scrollLast = useRef(false);
  useEffect(() => {
    if (!scrollLast.current) return;
    scrollLast.current = false;
    const rooms = document.querySelectorAll('.wz-room');
    rooms[rooms.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  const totalBeds = d.rooms.reduce((s, r) => s + r.beds.length, 0);
  const perProp = d.pricingMode === 'per_property';
  const addRoom = (type: 'private' | 'shared') => { d.rooms.push(newRoom(i18n, d.rooms.length + 1, type)); clear('rooms'); scrollLast.current = true; bump(); };
  const delRoom = (key: string) => {
    if (d.rooms.length <= 1) { toast(t('A property needs at least one room', 'العقار محتاج أوضة واحدة على الأقل'), 'alert'); return; }
    d.rooms = d.rooms.filter((r) => r.key !== key); bump();
  };
  const setType = (r: WzRoom, v: 'private' | 'shared') => {
    r.type = v;
    if (v === 'private') { r.capacity = 1; r.beds = r.beds.slice(0, 1); } else r.capacity = Math.max(2, r.capacity);
    clear('r_' + r.key); bump();
  };
  const addBed = (r: WzRoom) => {
    const n = d.rooms.indexOf(r) + 1;
    r.beds.push({ key: wuid('wb'), label: `${n}-${String.fromCharCode(65 + r.beds.length)}`, price: r.beds[0]?.price || 2000, status: 'available' });
    clear('r_' + r.key); bump();
  };
  return (
    <>
      <div className="hier">{t('Structure', 'الهيكل')}: <span><Icon name="building" />{d.name || t('Property', 'العقار')}</span><Icon name="chevR" />
        <span><Icon name="door" />{t(`${d.rooms.length} rooms`, `${num(d.rooms.length)} أوض`)}</span><Icon name="chevR" />
        <span><Icon name="bed" />{t(`${totalBeds} beds`, `${num(totalBeds)} سراير`)}</span></div>
      <div className="notice cedar" style={{ marginBottom: 16 }}><Icon name="info" /><span>{t('A property contains rooms; each room contains beds. Private rooms are rented as a whole room; shared rooms are rented bed by bed.', 'العقار فيه أوض، وكل أوضة فيها سراير. الأوضة الفردي بتتأجر كاملة، والمشتركة بتتأجر بالسرير.')}</span></div>
      {err('rooms') && <Field error={err('rooms')}>{null}</Field>}
      {d.rooms.map((r) => {
        const e = err('r_' + r.key);
        const avail = r.beds.filter((b) => b.status === 'available').length, occ = r.beds.filter((b) => b.status === 'occupied').length;
        const id = (k: string) => `wz-${r.key}-${k}`;
        return (
          <div key={r.key} className={`wz-room ${e ? 'has-err' : ''}`} style={e ? { borderColor: 'var(--danger)' } : undefined}>
            <div className="wz-room-h">
              <span className="room-ic" style={{ width: 38, height: 38 }}><Icon name={r.type === 'private' ? 'bed' : 'bunk'} size="sm" /></span>
              <b>{r.name || t('Room', 'أوضة')}</b>
              <span className="muted-s">· {lt(ROOM_TYPE[r.type])} · {t(`${r.beds.length} bed${r.beds.length > 1 ? 's' : ''}`, `${num(r.beds.length)} سرير`)}</span>
              <button type="button" className="icon-btn" style={{ marginInlineStart: 'auto', color: 'var(--rust)' }} onClick={() => delRoom(r.key)} aria-label={t('Remove room', 'شيل الأوضة')}><Icon name="trash" size="sm" /></button>
            </div>
            <div className="wz-room-b">
              <div className="fg3">
                <Field label={t('Room name / number', 'اسم / رقم الأوضة')} htmlFor={id('name')}>
                  <input id={id('name')} className="input" value={r.name} onChange={(ev) => setRoom(r, 'name', ev.target.value)} />
                </Field>
                <Field label={t('Room type', 'نوع الأوضة')} htmlFor={id('type')}>
                  <select id={id('type')} className="select" value={r.type} onChange={(ev) => setType(r, ev.target.value as WzRoom['type'])}><Options map={ROOM_TYPE} /></select>
                </Field>
                <Field label={t('Capacity', 'السعة')} htmlFor={id('cap')}>
                  <input id={id('cap')} className="input" type="number" min={1} max={8} value={r.capacity} onChange={(ev) => setRoom(r, 'capacity', +ev.target.value)} />
                </Field>
                {r.type === 'private' && (
                  <Field label={t('Monthly price (room)', 'السعر الشهري (الأوضة)')} htmlFor={id('price')} hint={perProp ? t('Whole-property pricing', 'متسعر كعقار كامل') : undefined}>
                    <input id={id('price')} className="input" type="number" min={0} value={r.price} disabled={perProp} onChange={(ev) => setRoom(r, 'price', +ev.target.value)} />
                  </Field>
                )}
                <Field label={t('Furnishing', 'الفرش')} htmlFor={id('furn')}>
                  <select id={id('furn')} className="select" value={r.furnishing} onChange={(ev) => setRoom(r, 'furnishing', ev.target.value)}><Options map={FURNISHING} /></select>
                </Field>
                <Field label={t('Bathroom', 'الحمام')} htmlFor={id('bath')}>
                  <select id={id('bath')} className="select" value={r.bathroom} onChange={(ev) => setRoom(r, 'bathroom', ev.target.value as WzRoom['bathroom'])}>
                    <option value="shared">{t('Shared', 'مشترك')}</option><option value="private">{t('Private', 'خاص')}</option>
                  </select>
                </Field>
                <Field className="full" label={t('Room description', 'وصف الأوضة')} htmlFor={id('desc')}>
                  <input id={id('desc')} className="input" value={r.description} onChange={(ev) => setRoom(r, 'description', ev.target.value)} placeholder={t('Window, desk, wardrobe…', 'شباك، مكتب، دولاب…')} />
                </Field>
              </div>
              <div style={{ marginTop: 16 }}>
                <div className="row between" style={{ marginBottom: 8 }}>
                  <span className="label">{t('Beds in this room', 'السراير في الأوضة')}</span>
                  <div className="row" style={gap('8px')}>
                    <span className="muted-s">{t(`${avail} available · ${occ} occupied`, `${num(avail)} متاح · ${num(occ)} مشغول`)}</span>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => addBed(r)} disabled={r.beds.length >= r.capacity} title={r.beds.length >= r.capacity ? t('Room is at capacity', 'الأوضة كاملة') : undefined}>
                      <Icon name="plus" size="sm" />{t('Add bed', 'إضافة سرير')}
                    </button>
                  </div>
                </div>
                {r.beds.map((b) => {
                  const lockPrice = r.type === 'private' || perProp;
                  return (
                    <div key={b.key} className="bed-row">
                      <input className="input" value={b.label} aria-label={t('Bed identifier', 'رقم السرير')} onChange={(ev) => { b.label = ev.target.value; bump(); }} />
                      <input className="input" type="number" min={0} value={b.price} aria-label={t('Bed monthly price', 'سعر السرير الشهري')} disabled={lockPrice}
                        title={lockPrice ? t('Priced by room/property', 'متسعر بالأوضة/العقار') : undefined} onChange={(ev) => { b.price = +ev.target.value; clear('r_' + r.key); bump(); }} />
                      <select className="select" value={b.status} aria-label={t('Availability', 'الإتاحة')} onChange={(ev) => { b.status = ev.target.value as BedStatus; bump(); }}>
                        {(['available', 'occupied', 'reserved', 'maintenance'] as const).map((s) => <option key={s} value={s}>{lt(BED_STATUS[s].label)}</option>)}
                      </select>
                      <button type="button" className="icon-btn" aria-label={t('Remove bed', 'شيل السرير')} style={{ color: 'var(--rust)' }} disabled={r.beds.length <= 1}
                        onClick={() => { r.beds = r.beds.filter((x) => x.key !== b.key); clear('r_' + r.key); bump(); }}><Icon name="trash" size="sm" /></button>
                    </div>
                  );
                })}
              </div>
              {e && <span className="err-m" role="alert" style={{ display: 'block', marginTop: 8, fontSize: 13, color: 'var(--danger)', fontWeight: 500 }}>{e}</span>}
            </div>
          </div>
        );
      })}
      <div className="row wrap" style={gap('10px')}>
        <button type="button" className="btn btn-outline" onClick={() => addRoom('private')}><Icon name="plus" size="sm" />{t('Add private room', 'إضافة أوضة فردي')}</button>
        <button type="button" className="btn btn-outline" onClick={() => addRoom('shared')}><Icon name="plus" size="sm" />{t('Add shared room', 'إضافة أوضة مشتركة')}</button>
      </div>
    </>
  );
}

/** Price range across private rooms and shared beds (design pricing step). */
function priceRange(d: WzData) {
  const ps: number[] = [];
  d.rooms.forEach((r) => { if (r.type === 'private') ps.push(r.price); else r.beds.forEach((b) => ps.push(b.price)); });
  const v = ps.filter((x) => x > 0);
  return v.length ? [Math.min(...v), Math.max(...v)] as const : null;
}

/* ---------- 4 · Pricing ---------- */
export function StepPricing() {
  const { t, lt, money } = useApp().i18n;
  const { d, set, err } = useEdit();
  const range = priceRange(d);
  const toggleUtil = (u: string) => { const f = d.utilities, i = f.indexOf(u); if (i > -1) f.splice(i, 1); else f.push(u); bump(); };
  return (
    <div className="fg">
      <Field className="full" label={t('How do you charge rent?', 'بتأجر إزاي؟')} hint={t('Per room/bed prices are set in “Rooms & beds”.', 'أسعار الأوض/السراير بتتحدد في «الأوض والسراير».')}>
        <div className="seg" style={{ display: 'flex' }} role="group" aria-label={t('How do you charge rent?', 'بتأجر إزاي؟')}>
          {Object.entries(PRICING_MODE).map(([k, v]) => (
            <button key={k} type="button" className={d.pricingMode === k ? 'is-on' : ''} aria-pressed={d.pricingMode === k} style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => set('pricingMode', k as WzData['pricingMode'])}>{lt(v)}</button>
          ))}
        </div>
      </Field>
      {d.pricingMode === 'per_property' ? (
        <Field label={t('Monthly price (whole property)', 'السعر الشهري (العقار كله)')} htmlFor="wz-mprice" req error={err('monthlyPrice')}>
          <input id="wz-mprice" className="input" type="number" min={0} value={d.monthlyPrice} onChange={(e) => set('monthlyPrice', numIn(e.target.value))} placeholder="9000" />
        </Field>
      ) : (
        <Field label={t('Price range', 'نطاق الأسعار')}>
          <div className="input" style={{ display: 'flex', alignItems: 'center', background: 'var(--sand-50)' }}>{range ? `${money(range[0])} – ${money(range[1])}` : '—'}</div>
        </Field>
      )}
      <Field label={t('Deposit (if applicable)', 'التأمين (لو فيه)')} htmlFor="wz-dep" error={err('deposit')} hint={t('Refundable amount held during the rental.', 'مبلغ بيرجع في آخر الإيجار.')}>
        <input id="wz-dep" className="input" type="number" min={0} value={d.deposit} onChange={(e) => set('deposit', numIn(e.target.value))} placeholder="0" />
      </Field>
      <Field label={t('Minimum rental period (months)', 'أقل مدة إيجار (شهور)')} htmlFor="wz-min" req error={err('minMonths')}>
        <input id="wz-min" className="input" type="number" min={1} max={12} value={d.minMonths} onChange={(e) => set('minMonths', numIn(e.target.value))} />
      </Field>
      <Field label={t('Available from', 'متاح من')} htmlFor="wz-from" req error={err('availableFrom')}>
        <input id="wz-from" className="input" type="date" min="2026-11-25" value={d.availableFrom} onChange={(e) => set('availableFrom', e.target.value)} />
      </Field>
      <Field className="full" label={t('Included utilities', 'الخدمات المتضمنة في الإيجار')}>
        <div className="row wrap" style={gap('8px')}>
          {Object.keys(UTILITY).map((u) => (
            <button key={u} type="button" className={`chip chip-sm ${d.utilities.includes(u) ? 'is-on' : ''}`} aria-pressed={d.utilities.includes(u)} onClick={() => toggleUtil(u)}>{lt(UTILITY[u])}</button>
          ))}
        </div>
      </Field>
      <Field className="full" label={t('Additional utility costs', 'تكاليف خدمات إضافية')} htmlFor="wz-extra">
        <input id="wz-extra" className="input" value={d.extraCosts} onChange={(e) => set('extraCosts', e.target.value)} placeholder={t('e.g. Electricity split between tenants (≈ EGP 150/month)', 'مثلاً الكهربا بتتقسم (≈ ١٥٠ ج.م شهرياً)')} />
      </Field>
      <Field className="full" label={t('Rental conditions', 'شروط الإيجار')} htmlFor="wz-cond">
        <textarea id="wz-cond" className="textarea" style={{ minHeight: 90 }} value={d.conditions} onChange={(e) => set('conditions', e.target.value)} placeholder={t('Payment day, notice period, what happens to the deposit…', 'يوم الدفع، مدة الإخطار، التأمين…')} />
      </Field>
    </div>
  );
}

/* ---------- 5 · Photos ---------- */
export function StepPhotos() {
  const { i18n, toast } = useApp();
  const { t } = i18n;
  const { d, err, clear } = useEdit();
  return (
    <>
      {err('photos') && <Field error={err('photos')}>{null}</Field>}
      <PhotoManager list={d.photos} coverId={d.coverPhotoId}
        onFiles={(files) => { clear('photos'); addPhotoFiles(d, files, (added, rejected, over) => {
          if (added) toast(t(added === 1 ? 'Photo added — it is uploaded when you save the property' : `${added} photos added — they are uploaded when you save the property`, added === 1 ? 'الصورة اتضافت — هتترفع لما تحفظ العقار' : `${i18n.num(added)} صور اتضافت — هتترفع لما تحفظ العقار`), 'image');
          if (rejected) toast(t(`${rejected} file(s) skipped — use JPG, PNG or WebP up to 5 MB`, `${i18n.num(rejected)} ملف اتشال — استخدم JPG أو PNG أو WebP لحد ٥ ميجا`), 'alert');
          if (over) toast(t(`Up to ${IMAGE_MAX_PER_UPLOAD} photos here — add more from the property page after saving`, `لحد ${i18n.num(IMAGE_MAX_PER_UPLOAD)} صورة هنا — ضيف الباقي من صفحة العقار بعد الحفظ`), 'alert');
        }); }}
        onSet={(l) => { d.photos = l; bump(); }}
        onCover={(id) => { d.coverPhotoId = id; bump(); }} />
    </>
  );
}

/* ---------- 6 · Review ---------- */
export function StepReview({ go }: { go: (i: number) => void }) {
  const { t, lt, num, money } = useApp().i18n;
  const { fdate } = useOwner().fmt;
  const d = WZ.data!;
  const areaLocs = useAreaOptions().locs;
  const perProp = d.pricingMode === 'per_property';
  const totalBeds = d.rooms.reduce((s, r) => s + r.beds.length, 0);
  const icons: IconName[] = ['home', 'layers', 'door', 'wallet', 'image'];
  const Sec = ({ i, title, children }: { i: number; title: string; children: ReactNode }) => (
    <div className="rv-sec">
      <div className="rv-h"><b><Icon name={icons[i]} size="sm" />{title}</b>
        <button type="button" className="link" style={{ fontSize: 13.5 }} onClick={() => go(i)}><Icon name="edit" size="xs" />{t('Edit', 'تعديل')}</button></div>
      <div className="rv-b">{children}</div>
    </div>
  );
  const Kv = ({ rows }: { rows: [string, ReactNode][] }) => (
    <dl className="kv">{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl>
  );
  return (
    <>
      <div className="notice" style={{ marginBottom: 16 }}><Icon name="info" /><span>{t('Submitting sends your listing to the MAKANZA team for approval. It is not published until it’s approved. You can also save it as a draft.', 'الإرسال بيبعت الإعلان لفريق مكانزا للمراجعة. مش هيتنشر غير بعد الموافقة. وتقدر تحفظه مسودة.')}</span></div>
      <Sec i={0} title={t('Basic information', 'البيانات الأساسية')}>
        <Kv rows={[[t('Name', 'الاسم'), d.name], [t('Type', 'النوع'), lt(PROPERTY_TYPE[d.type])], [t('University', 'الجامعة'), lt(UNIVERSITY[d.university])], [t('Area', 'المنطقة'), areaLocs.find((x) => x.id === d.area)?.label ?? ''],
          [t('Address', 'العنوان'), d.address], [t('Phone', 'الرقم'), <span key="ph" dir="ltr">{d.phone}</span>], [t('Map pin', 'الخريطة'), d.pin ? t('Set', 'متحدد') : t('Not set', 'مش متحدد')]]} />
      </Sec>
      <Sec i={1} title={t('Property details', 'التفاصيل')}>
        <Kv rows={[[t('Area', 'المساحة'), d.totalArea ? t(`${d.totalArea} m²`, `${num(+d.totalArea)} م²`) : ''],
          [t('Floors · bedrooms · bathrooms', 'أدوار · أوض · حمامات'), `${num(+d.floors)} · ${num(+d.bedrooms)} · ${num(+d.bathrooms)}`],
          [t('Furnishing', 'الفرش'), lt(FURNISHING[d.furnishing])], [t('Facilities', 'المميزات'), d.facilities.map((f) => lt(FACILITY[f])).join('، ')], [t('Rules', 'القواعد'), d.rules.join(' · ')]]} />
      </Sec>
      <Sec i={2} title={t('Rooms & beds', 'الأوض والسراير')}>
        <p className="muted-s" style={{ padding: '8px 0' }}>{t(`${d.rooms.length} rooms · ${totalBeds} beds`, `${num(d.rooms.length)} أوض · ${num(totalBeds)} سراير`)}</p>
        {d.rooms.map((r) => (
          <div key={r.key} style={{ padding: '8px 0', borderTop: '1px dashed rgba(184,164,140,.5)' }}>
            <b style={{ color: 'var(--cedar)' }}>{r.name}</b> <span className="muted-s">· {lt(ROOM_TYPE[r.type])}{r.type === 'private' && !perProp ? ' · ' + money(r.price) : ''}</span>
            <div className="row wrap" style={gap('6px', { marginTop: 6 })}>
              {r.beds.map((b) => <Pill key={b.key} tone={String(BED_STATUS[b.status].tone)} dot={false}>{b.label}{r.type === 'shared' && !perProp ? ' · ' + money(b.price) : ''}</Pill>)}
            </div>
          </div>
        ))}
      </Sec>
      <Sec i={3} title={t('Pricing & availability', 'الأسعار والإتاحة')}>
        <Kv rows={[[t('Pricing', 'التسعير'), lt(PRICING_MODE[d.pricingMode])], ...(perProp ? [[t('Monthly price', 'السعر الشهري'), money(+d.monthlyPrice || 0)] as [string, ReactNode]] : []),
          [t('Deposit', 'التأمين'), money(+d.deposit || 0)], [t('Included', 'متضمن'), d.utilities.map((u) => lt(UTILITY[u])).join('، ')], [t('Extra costs', 'تكاليف إضافية'), d.extraCosts],
          [t('Minimum stay', 'أقل مدة'), t(`${d.minMonths} months`, `${num(+d.minMonths)} شهور`)], [t('Available from', 'متاح من'), fdate(d.availableFrom)]]} />
      </Sec>
      <Sec i={4} title={t('Photos', 'الصور')}>
        <div className="row wrap" style={gap('8px', { padding: '10px 0' })}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {d.photos.map((p) => <img key={p.id} src={p.src} alt="" style={{ width: 88, height: 66, borderRadius: 10, objectFit: 'cover', outline: p.id === d.coverPhotoId ? '3px solid var(--saffron)' : undefined }} />)}
        </div>
      </Sec>
    </>
  );
}
