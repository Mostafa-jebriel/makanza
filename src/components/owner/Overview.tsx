'use client';

/* ==========================================================
   Owner overview (design B2 b-overview.js): greeting + quick actions, bento board (rent collected,
   occupancy, needs-attention), KPI strip, request pipeline, property performance, recent activity.
   A new owner with no properties gets a first-property state instead.
   ========================================================== */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { KeyboardEvent } from 'react';
import { AREA, BED_STATUS, PROPERTY_STATUS, REQUEST_KIND, REQUEST_STATUS } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import { placeTotals } from '@/lib/api/portal';
import type { OwnerRequestStatus } from '@/lib/owner/types';
import { Icon, type IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { Avatar, avIndex, EmptyState, StatusPill } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';
import { RingGauge } from './home/RingGauge';
import { useOps } from './ops/overlays';
import type { OwnerRequest } from '@/lib/owner/types';

const ACT_ICON: Record<string, [IconName, string]> = {
  request: ['inbox', 't-terra'], approval: ['verified', 't-saff'], rental: ['doc', 't-cedar'],
  payment: ['wallet', 't-succ'], maintenance: ['wrench', 't-terra'], review: ['star', 't-saff'],
};
/** Place states the landlord dashboard API reports (it has no maintenance count). */
const PLACE_CLS: [k: 'occupied' | 'reserved' | 'available', cls: string][] = [['occupied', 'c-occ'], ['reserved', 'c-res'], ['available', 'c-av']];
const onEnter = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };

export function OwnerOverview() {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, fmt, p } = useOwner();
  const router = useRouter();
  // Full request drawer shared with the Requests screen (notes, contact, record rental).
  const ops = useOps();
  const req = { view: (r: OwnerRequest) => ops.open({ k: 'req', id: r.id }), setStatus: (r: OwnerRequest, v: 'accepted' | 'rejected' | 'under_review') => ops.reqStatus(r, v) };

  const ps = db.properties;
  const first = lt(db.owner.name).split(' ')[0];
  const today = fmt.fdate(OWNER_TODAY, { weekday: 'long', day: 'numeric', month: 'long' });

  /* ---------- new owner: first-property state ---------- */
  if (!ps.length) {
    return (
      <>
        <section className="xhello">
          <div><span className="eyebrow">{today}</span>
            <h1>{t('Welcome,', 'أهلاً يا')} <em>{first}</em></h1>
            <p>{t('Your owner dashboard is ready. Start by adding your first property.', 'لوحة المالك جاهزة. ابدأ بإضافة أول عقار ليك.')}</p></div>
        </section>
        <section className="c">
          <EmptyState
            title={t('Add your first property', 'ضيف أول عقار ليك')}
            body={t('Describe the place, its rooms and beds, then submit it. The MAKANZA team reviews it before students can see it — after approval you can publish it.', 'اوصف المكان وأوضه وسرايره، وبعدين ابعته. فريق مكانزا بيراجعه قبل ما يظهر للطلبة — وبعد الموافقة تقدر تنشره.')}
            action={<Link href={p('properties/new')} className="btn btn-primary"><Icon name="plus" size="sm" />{t('Add New Property', 'إضافة عقار جديد')}</Link>}
          />
        </section>
      </>
    );
  }

  /* ---------- data ---------- */
  // Counts come from `GET /landlord/dashboard` (INT-09); null when it failed (the LoadState banner names it).
  const dash = db.dashboard ?? null;
  const pl = dash ? placeTotals(dash) : null;
  const o = pl ? { ...pl, rate: pl.total ? (pl.occupied + pl.reserved) / pl.total : 0 } : null;
  const n = (v: number | undefined) => (v === undefined ? '—' : num(v));
  const c = api.counts();
  const curMonth = OWNER_TODAY.slice(0, 7);
  const cur = db.payments.filter((x) => x.period === curMonth);
  const collected = cur.reduce((s, x) => s + x.amountPaid, 0), expected = cur.reduce((s, x) => s + x.amountDue, 0);
  const months = [...new Set(db.payments.map((x) => x.period))].sort().filter((m) => m <= curMonth).slice(-6);
  const series = months.map((m) => ({ m, v: db.payments.filter((x) => x.period === m).reduce((s, x) => s + x.amountPaid, 0) }));
  const mx = Math.max(...series.map((s) => s.v), 1);
  const pendingBookings = dash?.bookings.pending ?? 0, overdue = dash?.payments.overdue ?? 0, toConfirm = dash?.payments.pending_confirmation ?? 0;
  const rejected = dash?.listings.rejected ?? 0, drafts = dash?.listings.draft ?? 0;
  const todo = ([
    pendingBookings ? ['inbox', t(`${pendingBookings} booking requests to answer`, `${num(pendingBookings)} طلبات حجز محتاجة رد`), 'requests'] : null,
    c.maintenance ? ['wrench', t(`${c.maintenance} new maintenance issues`, `${num(c.maintenance)} طلبات صيانة جديدة`), 'maintenance'] : null,
    overdue ? ['alert', t(`${overdue} overdue rent payment`, `${num(overdue)} إيجار متأخر`), 'payments'] : null,
    toConfirm ? ['wallet', t(`${toConfirm} payment to confirm`, `${num(toConfirm)} دفعة محتاجة تأكيد`), 'payments'] : null,
    rejected ? ['flag', t(`${rejected} listing needs changes`, `${num(rejected)} إعلان محتاج تعديل`), 'properties'] : null,
    drafts ? ['edit', t(`${drafts} draft listing to finish`, `${num(drafts)} إعلان مسودة محتاج يكمل`), 'properties'] : null,
  ] as ([IconName, string, string] | null)[]).filter((x): x is [IconName, string, string] => !!x);
  const monthName = fmt.fdate(curMonth, { month: 'long' });
  const kpis: [string, string, string][] = [
    [n(dash?.properties.total), t('Total properties', 'إجمالي العقارات'), 'properties'],
    [n(dash?.listings.published), t('Published listings', 'إعلانات منشورة'), 'properties'],
    [n(dash?.properties.by_approval.pending), t('Pending approval', 'مستني الموافقة'), 'properties'],
    [n(o?.available), t('Available places', 'أماكن متاحة'), 'tenants'],
    [n(o?.occupied), t('Occupied places', 'أماكن مشغولة'), 'tenants'],
    [n(dash?.bookings.pending), t('Pending bookings', 'حجوزات مستنية'), 'requests'],
    [num(db.rentals.filter((r) => r.status === 'active').length), t('Active tenants', 'سكان حاليين'), 'tenants'],
  ];

  const col = (status: OwnerRequestStatus, tone: string) => {
    const l = db.requests.filter((r) => r.status === status).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return (
      <div className="xcol" key={status}>
        <div className="xcol-h"><span className={`pill tone-${tone} dot`}>{lt(REQUEST_STATUS[status].label)}</span><span className="num muted-s">{num(l.length)}</span></div>
        {l.length ? l.slice(0, 3).map((r) => {
          const s = api.stu(r.studentId), pr = api.prop(r.propertyId);
          const open = r.status === 'new' || r.status === 'under_review';
          return (
            <div key={r.id} className="xrq" tabIndex={0} role="button" onClick={() => req.view(r)} onKeyDown={(e) => { if (e.target === e.currentTarget) onEnter(() => req.view(r))(e); }}>
              <div className="row" style={{ ['--gap' as string]: '10px' }}>
                {s && <Avatar initials={s.initials} size={34} i={avIndex(s.id)} />}
                <div style={{ minWidth: 0, flex: 1 }}><b>{s ? lt(s.name) : '—'}</b><small>{lt(REQUEST_KIND[r.kind])} · {fmt.fdate(r.submittedAt, { day: 'numeric', month: 'short' })}</small></div>
              </div>
              <p>{pr ? lt(pr.name) : '—'}<br /><span className="muted-s">{spaceLabel(i18n, api, r)}</span></p>
              {open && (
                <div className="row" style={{ ['--gap' as string]: '6px' }}>
                  <button type="button" className="btn btn-cedar btn-sm" style={{ flex: 1 }} onClick={(e) => { e.stopPropagation(); req.setStatus(r, 'accepted'); }}><Icon name="check" size="sm" />{t('Accept', 'قبول')}</button>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label={t('Reject', 'رفض')} title={t('Reject', 'رفض')} style={{ color: 'var(--rust)' }} onClick={(e) => { e.stopPropagation(); req.setStatus(r, 'rejected'); }}><Icon name="close" size="sm" /></button>
                </div>
              )}
            </div>
          );
        }) : <p className="muted-s xcol-e">{t('Nothing here', 'مفيش حاجة')}</p>}
        {l.length > 3 && <Link href={p('requests')} className="link" style={{ fontSize: 13 }}>{t(`+${l.length - 3} more`, `+${num(l.length - 3)} كمان`)}</Link>}
      </div>
    );
  };

  return (
    <>
      <section className="xhello">
        <div><span className="eyebrow">{today}</span>
          <h1>{t('Good afternoon,', 'مساء الخير يا')} <em>{first}</em></h1>
          <p>{t('Here’s what’s happening across your properties today.', 'ده اللي بيحصل في عقاراتك النهارده.')}</p></div>
        <div className="row wrap" style={{ ['--gap' as string]: '8px' }}>
          <Link href={p('requests')} className="btn btn-outline btn-sm"><Icon name="inbox" size="sm" />{t('View requests', 'الطلبات')}</Link>
          <Link href={p('tenants')} className="btn btn-outline btn-sm"><Icon name="users" size="sm" />{t('Manage tenants', 'السكان')}</Link>
          <Link href={p('payments')} className="btn btn-outline btn-sm"><Icon name="wallet" size="sm" />{t('Add payment', 'تسجيل دفعة')}</Link>
        </div>
      </section>

      <div className="xbento">
        <section className="xb xb-money">
          <div className="row between">
            <span className="xb-t">{t(`Rent collected · ${monthName}`, `الإيجار المحصل · ${monthName}`)}</span>
          </div>
          <div className="xb-big num">{money(collected)}</div>
          <div className="xb-sub">{t(`of ${money(expected)} expected`, `من ${money(expected)} متوقع`)} · <b className="num">{fmt.pct(collected / (expected || 1))}</b></div>
          <div className="xprog"><i style={{ width: `${(collected / (expected || 1)) * 100}%` }} /></div>
          <div className="xspark">
            {series.map((s) => (
              <div key={s.m} title={`${fmt.fmonth(s.m)}: ${money(s.v)}`}>
                <i style={{ height: `${Math.max(6, (s.v / mx) * 100)}%` }} className={s.m === curMonth ? 'cur' : ''} />
                <small>{fmt.fdate(s.m, { month: 'short' })}</small>
              </div>
            ))}
          </div>
          <Link href={p('payments')} className="xb-link">{t('Open payments', 'افتح المدفوعات')}<Icon name="arrowR" size="xs" /></Link>
        </section>

        <section className="xb xb-occ">
          <span className="xb-t">{t('Occupancy', 'الإشغال')}</span>
          <div className="row" style={{ ['--gap' as string]: '18px', margin: '14px 0 16px' }}>
            <RingGauge rate={o?.rate ?? 0} size={104} stroke={12} />
            <div className="stack" style={{ ['--gap' as string]: '4px' }}>
              <b className="num" style={{ fontSize: 26, color: 'var(--cedar)', fontFamily: 'var(--font-display)' }}>
                {o ? num(o.occupied + o.reserved) : '—'}<small className="muted-s" style={{ fontSize: 14, fontWeight: 500 }}> / {n(o?.total)} {t('places', 'مكان')}</small>
              </b>
              <span className="muted-s">{o ? t(`${o.available} available to rent`, `${num(o.available)} متاح للإيجار`) : t('Not loaded', 'متحمّلش')}</span>
            </div>
          </div>
          {o && <div className="xseg">{PLACE_CLS.map(([k, cl]) => (o[k] ? <i key={k} className={cl} style={{ flex: o[k] }} title={`${lt(BED_STATUS[k].label)}: ${o[k]}`} /> : null))}</div>}
          <div className="xleg">{PLACE_CLS.map(([k, cl]) => <span key={k}><i className={cl} />{lt(BED_STATUS[k].label)} <b className="num">{n(o?.[k])}</b></span>)}</div>
        </section>

        <section className="xb xb-todo">
          <span className="xb-t">{t('Needs your attention', 'محتاج انتباهك')}</span>
          <div className="xtodo">
            {todo.length ? todo.map(([ic, label, h], i) => (
              <Link key={i} href={p(h)}><Icon name={ic} size="sm" /><span>{label}</span><Icon name="arrowR" size="xs" /></Link>
            )) : <p className="muted-s">{t('All caught up 🎉', 'مفيش حاجة متأخرة')}</p>}
          </div>
        </section>
      </div>

      <div className="xkpis">
        {kpis.map(([v, l, h]) => <Link key={l} href={p(h)} className="xk"><b className="num">{v}</b><span>{l}</span></Link>)}
      </div>

      <section className="xsec">
        <div className="xsec-h">
          <div><span className="eyebrow">{t('Request pipeline', 'مسار الطلبات')}</span><h2>{t('Who wants to live with you', 'مين عايز يسكن عندك')}</h2></div>
          <Link href={p('requests')} className="link">{t('All requests', 'كل الطلبات')}<Icon name="arrowR" size="xs" /></Link>
        </div>
        <div className="xpipe">{col('new', 'accent')}{col('under_review', 'info')}{col('accepted', 'success')}</div>
        <p className="muted-s" style={{ marginTop: 10 }}><Icon name="info" size="xs" /> {t('Accepted requests are not rentals — record the rental after signing.', 'الطلبات المقبولة مش إيجارات — سجّل الإيجار بعد الإمضاء.')}</p>
      </section>

      <section className="xsec">
        <div className="xsec-h">
          <div><span className="eyebrow">{t('Property performance', 'أداء العقارات')}</span><h2>{t('Your properties at a glance', 'عقاراتك في لمحة')}</h2></div>
          <Link href={p('properties')} className="link">{t('All properties', 'كل العقارات')}<Icon name="arrowR" size="xs" /></Link>
        </div>
        <div className="xprops">
          {ps.filter((x) => x.status !== 'archived').map((x) => {
            const oc = api.occ(x.id), mv = api.monthlyValue(x.id);
            const go = () => router.push(p('properties/' + x.id));
            return (
              <article key={x.id} className="xp" tabIndex={0} role="link" aria-label={lt(x.name)} onClick={go} onKeyDown={onEnter(go)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={api.cover(x)} alt="" />
                <div className="xp-b">
                  <div className="row between" style={{ ['--gap' as string]: '8px' }}>
                    <StatusPill map={PROPERTY_STATUS} k={x.status} />
                    <RingGauge rate={oc.rate} size={48} stroke={5} color={oc.rate >= 0.6 ? 'var(--success)' : oc.rate > 0 ? 'var(--saffron)' : 'var(--clay)'} />
                  </div>
                  <b>{lt(x.name)}</b><small><Icon name="pin" size="xs" /> {lt(AREA[x.area])}</small>
                  <div className="xp-f">
                    <span><b className="num">{num(oc.available)}</b> {t('free beds', 'سرير فاضي')}</span>
                    <span><b className="num">{mv ? money(mv) : '—'}</b> {t('/ mo', '/ شهر')}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="xsec">
        <div className="xsec-h"><div><span className="eyebrow">{t('Recent activity', 'آخر النشاط')}</span></div></div>
        {db.activities.length ? (
          <ol className="xtl">
            {db.activities.slice(0, 6).map((a) => {
              const [ic, tone] = ACT_ICON[a.kind] ?? ['info', 't-cedar'];
              return <li key={a.id}><span className={`feed-ic ${tone}`}><Icon name={ic} /></span><div><span>{lt(a.text)}</span><small>{fmt.rel(a.at)}</small></div></li>;
            })}
          </ol>
        ) : <p className="muted-s">{t('No activity yet.', 'مفيش نشاط لسه.')}</p>}
      </section>
      {ops.node}
    </>
  );
}
