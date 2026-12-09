'use client';

import { useOps } from './ops/overlays';
import { RequestCard } from './ops/shared';
/* ==========================================================
   Property detail & management (design B2 p-properties.js pagePropertyDetail + pdTab).
   Tabs: Overview, Rooms & Beds, Photos, Availability, Requests, Occupancy, Settings —
   the active tab lives in the URL (?tab=<key>).
   ========================================================== */
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  AREA, BED_STATUS, FACILITY, FURNISHING, PRICING_MODE, PROPERTY_STATUS, PROPERTY_TYPE, RENTAL_STATUS,
  REQUEST_KIND, REQUEST_STATUS, ROOM_TYPE, UNIVERSITY, UTILITY,
} from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import type { OwnerProperty, OwnerRequest } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useOwner } from '@/components/owner/OwnerPortal';
import { Avatar, EmptyState, Field, Menu, PersonCell, Pill, StatusPill, avIndex, useFakeLoad } from '@/components/portal/ui';
import { Donut, Legend, PTYPE_ICON, PropMenuItems, onEnter } from './props/common';
import { EDITABLE_LISTING, usePropActions } from './props/usePropActions';
import { updateListing } from '@/lib/api/owner';
import { ApiError } from '@/lib/api/client';
import { RoomsTab } from './props/RoomsTab';
import { PhotoManager } from './props/PhotoManager';

const TABS = ['overview', 'rooms', 'photos', 'availability', 'requests', 'occupancy', 'settings'] as const;
type Tab = (typeof TABS)[number];

export function PropertyDetail({ id }: { id: string }) {
  return <Suspense fallback={null}><Detail id={id} /></Suspense>;
}

function Detail({ id }: { id: string }) {
  const ops = useOps();
  const { t, lt, num, money } = useI18n();
  const { api, db, p: path, fmt } = useOwner();
  const acts = usePropActions();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = sp.get('tab');
  const tab: Tab = (TABS as readonly string[]).includes(raw ?? '') ? (raw as Tab) : 'overview';
  const setTab = (k: Tab) => router.replace(k === 'overview' ? pathname : `${pathname}?tab=${k}`, { scroll: false });

  const p = api.prop(id);
  if (!p) return (
    <EmptyState
      title={t('Property not found', 'العقار مش موجود')}
      body={t('It may belong to another account or have been removed.', 'ممكن يكون تبع حساب تاني أو اتشال.')}
      action={<Link href={path('properties')} className="btn btn-primary">{t('Back to properties', 'رجوع للعقارات')}</Link>}
    />
  );

  const o = api.occ(id), S = PROPERTY_STATUS[p.status], reqs = db.requests.filter((r) => r.propertyId === id);
  const primary = p.status === 'published'
    ? <button type="button" className="btn btn-outline" onClick={() => acts.action(id, 'unpublish')}><Icon name="eyeOff" size="sm" />{t('Unpublish', 'إيقاف النشر')}</button>
    : p.status === 'unpublished'
      ? <button type="button" className="btn btn-primary" onClick={() => acts.action(id, 'publish')}><Icon name="eye" size="sm" />{t('Publish again', 'انشر تاني')}</button>
      : p.status === 'draft' || p.status === 'rejected'
        ? <button type="button" className="btn btn-primary" onClick={() => acts.action(id, 'submit')}><Icon name="send" size="sm" />{t('Submit for approval', 'ابعت للمراجعة')}</button>
        : p.status === 'archived'
          ? <button type="button" className="btn btn-primary" onClick={() => acts.action(id, 'restore')}><Icon name="refresh" size="sm" />{t('Restore', 'رجّع')}</button>
          : null;
  const tabs: [Tab, string, number?][] = [
    ['overview', t('Overview', 'نظرة عامة')], ['rooms', t('Rooms & Beds', 'الأوض والسراير'), api.roomsOf(id).length], ['photos', t('Photos', 'الصور'), p.photos.length],
    ['availability', t('Availability', 'الإتاحة')], ['requests', t('Requests', 'الطلبات'), reqs.length], ['occupancy', t('Occupancy', 'الإشغال')], ['settings', t('Settings', 'الإعدادات')],
  ];

  return (
    <>
      <div className="pd-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="pd-cover"><img src={api.cover(p)} alt={lt(p.name)} /></div>
        <div className="pd-title">
          <div className="row wrap" style={{ ['--gap' as string]: '8px' }}>
            <Pill tone={S.tone}>{lt(S.label)}</Pill>
            <span className="badge badge-soft"><Icon name={PTYPE_ICON[p.type] ?? 'home'} />{lt(PROPERTY_TYPE[p.type])}</span>
            {p.deletionRequested && <Pill tone="danger">{t('Deletion requested', 'الحذف مطلوب')}</Pill>}
          </div>
          <h1>{lt(p.name)}</h1>
          <p className="row muted" style={{ ['--gap' as string]: '6px' }}><Icon name="pin" size="sm" />{lt(p.address)} · {lt(AREA[p.area])}</p>
          <StatusTimeline p={p} />
          {p.status === 'rejected' && p.rejectionReason
            ? <div className="notice" style={{ marginTop: 14, background: 'var(--terracotta-10)', color: 'var(--rust)' }}><Icon name="alert" /><span><b>{t('Reviewer note:', 'ملاحظة المراجع:')}</b> {lt(p.rejectionReason)}</span></div>
            : <p className="st-help" style={{ marginTop: 12 }}><Icon name="info" />{lt(S.help)}</p>}
          {p.otherUnits?.length ? (
            <div className="notice" style={{ marginTop: 12 }}><Icon name="info" /><span>
              {t(`This property has ${p.otherUnits.length} more unit(s) (${p.otherUnits.join(', ')}). This screen shows one unit per property; rooms, beds, prices and occupancy of the other units are not shown here.`,
                `العقار ده فيه ${num(p.otherUnits.length)} وحدة تانية (${p.otherUnits.join('، ')}). الشاشة دي بتعرض وحدة واحدة لكل عقار؛ أوض وسراير وأسعار وإشغال الوحدات التانية مش ظاهرين هنا.`)}
            </span></div>
          ) : null}
          <div className="pd-kpis">
            <div className="kpi"><small>{t('Starting price', 'السعر من')}</small><b className="num">{money(api.priceFrom(p))}</b></div>
            <div className="kpi"><small>{t('Occupancy', 'الإشغال')}</small><b className="num">{fmt.pct(o.rate)}</b></div>
            <div className="kpi"><small>{t('Available beds', 'سراير متاحة')}</small><b className="num">{num(o.available)} / {num(o.total)}</b></div>
            <div className="kpi"><small>{t('Monthly rent (active)', 'الإيجار الشهري الحالي')}</small><b className="num">{money(api.monthlyValue(id))}</b></div>
          </div>
          <div className="row wrap" style={{ ['--gap' as string]: '10px', marginTop: 16 }}>
            {primary}
            <button type="button" className="btn btn-ghost" onClick={() => acts.edit(id)}><Icon name="edit" size="sm" />{t('Edit', 'تعديل')}</button>
            <button type="button" className="btn btn-ghost" onClick={() => acts.preview(id)}><Icon name="external" size="sm" />{t('Preview as student', 'معاينة زي الطالب')}</button>
            <Menu label={t('Actions', 'إجراءات')}>{(close) => <PropMenuItems p={p} close={close} acts={acts} statusOnly />}</Menu>
          </div>
        </div>
      </div>
      <div className="dtabs" role="tablist">
        {tabs.map(([k, l, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
            {l}{n !== undefined && <span className="n num">{num(n)}</span>}
          </button>
        ))}
      </div>
      <div id="pdBody" role="tabpanel">
        {tab === 'overview' && <OverviewTab p={p} onEdit={() => acts.edit(id)} />}
        {tab === 'rooms' && <RoomsTab p={p} />}
        {tab === 'photos' && (
          <section className="c">
            <div className="c-h"><div><h2>{t('Photos', 'الصور')}</h2><p>{t('Drag to reorder. The cover photo appears first on the listing.', 'اسحب لإعادة الترتيب. صورة الغلاف بتظهر الأول في الإعلان.')}</p></div></div>
            <div className="c-b"><PhotoManager p={p} /></div>
          </section>
        )}
        {tab === 'availability' && <AvailabilityTab key={p.id} p={p} />}
        {tab === 'requests' && (reqs.length
          ? <div className="rq-cards">{reqs.map((r) => <RequestCard key={r.id} r={r} onView={() => ops.open({ k: 'req', id: r.id })} onStatus={(v) => ops.reqStatus(r, v)} />)}</div>
          : <EmptyState title={t('No requests yet', 'مفيش طلبات لسه')} body={t('Viewing and booking requests for this property will appear here.', 'طلبات المعاينة والحجز للعقار ده هتظهر هنا.')} />)}
        {tab === 'occupancy' && <OccupancyTab p={p} />}
        {tab === 'settings' && <SettingsTab p={p} onAction={(v) => acts.action(id, v)} />}
      </div>
      {acts.modal}
      {ops.node}
    </>
  );
}

/** design statusTimeline(): Created → Submitted → Approved/Rejected → Published/Unpublished. */
function StatusTimeline({ p }: { p: OwnerProperty }) {
  const { t, num } = useI18n();
  const { fmt } = useOwner();
  const steps: [string, string, string | undefined][] = [
    ['created', t('Created', 'اتعمل'), p.createdAt], ['submitted', t('Submitted', 'اتبعت'), p.submittedAt],
    ['reviewed', p.status === 'rejected' ? t('Rejected', 'اترفض') : t('Approved', 'اتقبل'), p.reviewedAt],
    ['published', p.status === 'unpublished' ? t('Unpublished', 'متوقف') : t('Published', 'منشور'), p.publishedAt],
  ];
  return (
    <div className="timeline-h" aria-label={t('Listing lifecycle', 'مراحل الإعلان')}>
      {steps.map(([k, l, d], i) => {
        const done = !!d && !(k === 'published' && p.status === 'unpublished');
        const bad = k === 'reviewed' && p.status === 'rejected';
        const cur = !done && (i === 0 || !!steps[i - 1][2]);
        return (
          <span key={k} style={{ display: 'contents' }}>
            {i > 0 && <span className={`tl-line ${done ? 'done' : ''}`} />}
            <span className={`tl-step ${bad ? 'bad' : done ? 'done' : cur ? 'cur' : ''}`} title={d ? fmt.fdate(d) : ''}>
              <i>{bad ? '!' : done ? '✓' : num(i + 1)}</i>{l}{d && <> <small className="muted-s" style={{ fontWeight: 400 }}>{fmt.fdate(d, { day: 'numeric', month: 'short' })}</small></>}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function OverviewTab({ p, onEdit }: { p: OwnerProperty; onEdit: () => void }) {
  const { t, lt, num, money } = useI18n();
  const { db } = useOwner();
  const id = p.id;
  const rv = db.reviews.filter((r) => r.propertyId === id);
  const info: [string, React.ReactNode][] = [
    [t('University nearby', 'الجامعة القريبة'), lt(UNIVERSITY[p.university])],
    [t('Contact phone', 'رقم التواصل'), <span key="ph" dir="ltr">{p.contactPhone}</span>],
    [t('Total area', 'المساحة'), t(`${p.totalAreaM2} m²`, `${num(p.totalAreaM2)} م²`)],
    [t('Bedrooms · bathrooms', 'أوض · حمامات'), `${num(p.bedrooms)} · ${num(p.bathrooms)}`],
    [t('Furnishing', 'الفرش'), lt(FURNISHING[p.furnishing])],
    [t('Pricing', 'التسعير'), lt(PRICING_MODE[p.pricing.mode])],
    [t('Deposit', 'التأمين'), money(p.pricing.deposit)],
    [t('Minimum stay', 'أقل مدة'), t(`${p.pricing.minRentalMonths} months`, `${num(p.pricing.minRentalMonths)} شهور`)],
  ];
  const perf: [string, string][] = [
    [t('Requests received', 'الطلبات اللي وصلت'), num(db.requests.filter((r) => r.propertyId === id).length)],
    [t('Accepted requests', 'طلبات اتقبلت'), num(db.requests.filter((r) => r.propertyId === id && r.status === 'accepted').length)],
    [t('Active rentals', 'إيجارات نشطة'), num(db.rentals.filter((r) => r.propertyId === id && r.status === 'active').length)],
    [t('Average rating', 'متوسط التقييم'), rv.length ? `${(rv.reduce((s, r) => s + r.rating, 0) / rv.length).toFixed(1)} ★` : '—'],
  ];
  return (
    <div className="grid-2e">
      <section className="c">
        <div className="c-h"><h2>{t('Property information', 'بيانات العقار')}</h2><button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}><Icon name="edit" size="sm" />{t('Edit', 'تعديل')}</button></div>
        <div className="c-b">
          <p style={{ lineHeight: 1.7, marginBottom: 14 }}>{lt(p.description)}</p>
          <dl className="kv">{info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </section>
      <div className="stack" style={{ ['--gap' as string]: '20px' }}>
        <section className="c">
          <div className="c-h"><h2>{t('Facilities', 'المميزات')}</h2></div>
          <div className="c-b row wrap" style={{ ['--gap' as string]: '8px' }}>
            {p.facilities.length
              ? p.facilities.map((f) => <span key={f} className="chip chip-sm" style={{ pointerEvents: 'none' }}><Icon name="check" size="xs" />{lt(FACILITY[f])}</span>)
              : <span className="muted-s">{t('No facilities added yet.', 'لسه مفيش مميزات.')}</span>}
          </div>
        </section>
        <section className="c">
          <div className="c-h"><h2>{t('House rules', 'قواعد السكن')}</h2></div>
          <div className="c-b rules-list">
            {p.rules.length ? p.rules.map((r, i) => <div key={i} className="rl"><Icon name="flag" size="sm" />{lt(r)}</div>) : <span className="muted-s">{t('No rules added.', 'مفيش قواعد.')}</span>}
          </div>
        </section>
        <section className="c">
          <div className="c-h"><h2>{t('Performance', 'الأداء')}</h2></div>
          <div className="c-b"><dl className="kv">{perf.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl></div>
        </section>
      </div>
    </div>
  );
}

function AvailabilityTab({ p }: { p: OwnerProperty }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { api, actions } = useOwner();
  const [loading, setLoading] = useState(false);
  const perProp = p.pricing.mode === 'per_property';
  const lst = (p.listings as { id: number; status: string; rentable: { type: string; id: number } }[] | undefined) ?? [];
  const editable = lst.filter((l) => EDITABLE_LISTING.includes(l.status));
  const underReview = lst.filter((l) => l.status === 'pending_review').length;
  const [f, setF] = useState({
    availableFrom: p.pricing.availableFrom, minRentalMonths: String(p.pricing.minRentalMonths), deposit: String(p.pricing.deposit),
    monthlyPrice: String(p.pricing.monthlyPrice || 0), utils: [...p.pricing.includedUtilities],
  });
  const set = (k: 'availableFrom' | 'minRentalMonths' | 'deposit' | 'monthlyPrice') => (e: React.ChangeEvent<HTMLInputElement>) => { const v = e.target.value; setF((s) => ({ ...s, [k]: v })); };
  const toggle = (u: string) => setF((s) => ({ ...s, utils: s.utils.includes(u) ? s.utils.filter((x) => x !== u) : [...s.utils, u] }));
  // Move-in date, deposit and (whole place) price are listing fields: PATCH /landlord/listings/{id} on every editable listing.
  // Minimum stay and included utilities have no API field, so they are shown but not saved.
  const save = () => {
    if (!editable.length) {
      toast(underReview ? t('Your listings are under review and can’t be edited until the review ends', 'إعلاناتك تحت المراجعة ومينفعش تتعدل لحد ما المراجعة تخلص')
        : t('There is no listing to update yet — set prices in “Rooms & Beds” first', 'لسه مفيش إعلان يتحدث — حدد الأسعار من «الأوض والسراير» الأول'), 'alert');
      return;
    }
    const whole = editable.find((l) => l.rentable.type === 'unit');
    if (perProp && whole && !(+f.monthlyPrice > 0)) { toast(t('Enter a monthly price above 0', 'اكتب سعر شهري أكبر من صفر'), 'alert'); return; }
    if (f.deposit !== '' && !(+f.deposit >= 0)) { toast(t('Enter a valid deposit', 'اكتب تأمين صحيح'), 'alert'); return; }
    setLoading(true);
    actions.remote(Promise.all(editable.map((l) => updateListing(l.id, {
      available_from: f.availableFrom || null, deposit_amount: f.deposit === '' ? null : String(+f.deposit),
      ...(perProp && l === whole ? { price_amount: String(+f.monthlyPrice) } : {}),
    })))).then(
      () => toast(underReview
        ? t(`Availability saved — ${underReview} listing(s) under review were not changed`, `الإتاحة اتحفظت — ${underReview} إعلان تحت المراجعة متغيرش`)
        : t('Availability saved', 'الإتاحة اتحفظت'), underReview ? 'info' : 'check'),
      (e: unknown) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not save availability', 'مقدرناش نحفظ الإتاحة'), 'alert'),
    ).finally(() => setLoading(false));
  };
  const rooms = api.roomsOf(p.id);
  return (
    <div className="grid-2e">
      <section className="c">
        <div className="c-h"><h2>{t('Availability & pricing', 'الإتاحة والأسعار')}</h2></div>
        <div className="c-b">
          <form className="fg" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label={t('Available from', 'متاح من')} htmlFor="av-from"><input className="input" id="av-from" type="date" value={f.availableFrom} onChange={set('availableFrom')} /></Field>
            <Field label={t('Minimum rental (months)', 'أقل مدة (شهور)')} htmlFor="av-min" hint={t('Not stored by MAKANZA yet.', 'لسه مكانزا مش بتحفظها.')}><input className="input" id="av-min" type="number" min={1} max={12} value={f.minRentalMonths} onChange={set('minRentalMonths')} disabled /></Field>
            <Field label={t('Deposit (EGP)', 'التأمين (ج.م)')} htmlFor="av-dep"><input className="input" id="av-dep" type="number" min={0} value={f.deposit} onChange={set('deposit')} /></Field>
            {perProp
              ? <Field label={t('Monthly price (EGP)', 'السعر الشهري (ج.م)')} htmlFor="av-price"><input className="input" id="av-price" type="number" min={0} value={f.monthlyPrice} onChange={set('monthlyPrice')} /></Field>
              : <Field label={t('Pricing mode', 'طريقة التسعير')} htmlFor="av-mode" hint={t('Set prices per room/bed in “Rooms & Beds”.', 'حدد الأسعار لكل أوضة/سرير من «الأوض والسراير».')}><input className="input" id="av-mode" value={lt(PRICING_MODE[p.pricing.mode])} disabled /></Field>}
            <div className="full">
              <span className="label">{t('Included utilities', 'الخدمات المتضمنة')}</span> <span className="hint">({t('not stored by MAKANZA yet', 'لسه مكانزا مش بتحفظها')})</span>
              <div className="row wrap" style={{ ['--gap' as string]: '8px', marginTop: 8 }}>
                {Object.keys(UTILITY).map((u) => (
                  <label key={u} className={`chip chip-sm ${f.utils.includes(u) ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={f.utils.includes(u)} onChange={() => toggle(u)} disabled style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} />{lt(UTILITY[u])}
                  </label>
                ))}
              </div>
            </div>
            {underReview > 0 && <p className="full hint"><Icon name="info" size="xs" /> {t(`${underReview} listing(s) are under review and can’t be edited until the review ends.`, `${underReview} إعلان تحت المراجعة ومينفعش يتعدل لحد ما المراجعة تخلص.`)}</p>}
            <div className="full"><button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading}><Icon name="save" size="sm" />{t('Save availability', 'احفظ')}</button></div>
          </form>
        </div>
      </section>
      <section className="c">
        <div className="c-h"><h2>{t('Space availability', 'إتاحة الأماكن')}</h2></div>
        <div className="c-b">
          {rooms.length ? rooms.map((r) => (
            <div key={r.id} style={{ padding: '10px 0', borderBottom: '1px dashed rgba(184,164,140,.5)' }}>
              <div className="row between"><b style={{ color: 'var(--cedar)' }}>{lt(r.name)}</b><span className="muted-s">{lt(ROOM_TYPE[r.type])}</span></div>
              <div className="row wrap" style={{ ['--gap' as string]: '6px', marginTop: 8 }}>
                {api.bedsOfRoom(r.id).map((b) => <Pill key={b.id} tone={BED_STATUS[b.status].tone}>{`${b.label} · ${lt(BED_STATUS[b.status].label)}`}</Pill>)}
              </div>
            </div>
          )) : <p className="muted-s">{t('No rooms yet.', 'لسه مفيش أوض.')}</p>}
        </div>
      </section>
    </div>
  );
}

function OccupancyTab({ p }: { p: OwnerProperty }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { api, db } = useOwner();
  const o = api.occ(p.id);
  const live = db.rentals.filter((r) => r.propertyId === p.id && ['active', 'upcoming'].includes(r.status));
  return (
    <div className="grid-2e">
      <section className="c"><div className="c-h"><h2>{t('Occupancy', 'الإشغال')}</h2></div><div className="c-b"><div className="occ-donut"><Donut o={o} /><Legend o={o} /></div></div></section>
      <section className="c">
        <div className="c-h"><h2>{t('Who lives here', 'مين ساكن هنا')}</h2></div>
        <div className="c-b feed">
          {live.length ? live.map((r) => {
            const s = api.stu(r.studentId);
            return (
              <div key={r.id} className="feed-i" style={{ alignItems: 'center' }}>
                {s ? <PersonCell p={s} sub={spaceLabel(i18n, api, r)} /> : '—'}
                <span style={{ marginInlineStart: 'auto' }}><StatusPill map={RENTAL_STATUS} k={r.status} /></span>
              </div>
            );
          }) : <p className="muted-s">{t('No active or upcoming tenants.', 'مفيش سكان حاليين أو قادمين.')}</p>}
        </div>
      </section>
    </div>
  );
}

function SettingsTab({ p, onAction }: { p: OwnerProperty; onAction: (v: 'archive' | 'delete') => void }) {
  const { t, lt } = useI18n();
  return (
    <section className="c set-sec">
      <h3>{t('Listing visibility', 'ظهور الإعلان')}</h3>
      <p className="muted-s" style={{ marginBottom: 10 }}>{lt(PROPERTY_STATUS[p.status].help)}</p>
      <div className="set-row"><span><b>{t('Status', 'الحالة')}</b></span><StatusPill map={PROPERTY_STATUS} k={p.status} /></div>
      <div className="set-row"><span><b>{t('Submission, approval and publication', 'الإرسال والموافقة والنشر')}</b><br /><small className="muted-s">{t('These are separate steps: you submit, MAKANZA approves, and you control publishing after approval.', 'دي خطوات منفصلة: إنت بتبعت، مكانزا بتوافق، وإنت بتتحكم في النشر بعد الموافقة.')}</small></span></div>
      <div className="set-row">
        <span><b>{t('Archive property', 'أرشفة العقار')}</b><br /><small className="muted-s">{t('Hide it and keep its records.', 'إخفاء مع الاحتفاظ بالسجلات.')}</small></span>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => onAction('archive')} disabled={p.status === 'archived'}><Icon name="archive" size="sm" />{t('Archive', 'أرشفة')}</button>
      </div>
      <div className="set-row">
        <span><b style={{ color: 'var(--rust)' }}>{t('Request deletion', 'طلب حذف')}</b><br /><small className="muted-s">{t('Reviewed by MAKANZA to protect rental history.', 'بيتراجع من مكانزا للحفاظ على سجل الإيجارات.')}</small></span>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => onAction('delete')} disabled={!!p.deletionRequested}><Icon name="trash" size="sm" />{p.deletionRequested ? t('Requested', 'اتطلب') : t('Request deletion', 'اطلب الحذف')}</button>
      </div>
    </section>
  );
}
