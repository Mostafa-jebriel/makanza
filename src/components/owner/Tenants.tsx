'use client';

/* ==========================================================
   Tenants & occupancy (design B2 p-ops.js ROUTES.tenants + viewTenant):
   current / upcoming / past tenants and occupancy by property → room → bed.
   ========================================================== */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BED_STATUS, PAYMENT_STATUS, RENTAL_STATUS } from '@/lib/portal/labels';
import { spaceLabel } from '@/lib/owner/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { EmptyState, PageHead, PersonCell, StatCard, StatusPill } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';
import { OwnerPropCell, THIS_MONTH, activateOnKey, useModuleFilter } from './ops/shared';
import { useOps } from './ops/overlays';

const TF = { q: '', status: '', prop: '' };

export function Tenants() {
  const i = useI18n();
  const { t, lt, num, money } = i;
  const { db, api, fmt, p } = useOwner();
  const ops = useOps();
  const [f, setF] = useModuleFilter(TF);
  // design: the search re-filters 300 ms after typing stops (focus stays in the field)
  const [q, setQ] = useState(f.q);
  useEffect(() => {
    if (q === f.q) return;
    const id = setTimeout(() => setF({ q }), 300);
    return () => clearTimeout(id);
  }, [q, f.q, setF]);

  const latestPay = (rid: string) => db.payments.filter((x) => x.rentalId === rid).sort((a, b) => b.period.localeCompare(a.period)).find((x) => x.period <= THIS_MONTH);
  const rows = db.rentals.filter((r) => {
    if (f.status && r.status !== f.status) return false;
    if (f.prop && r.propertyId !== f.prop) return false;
    if (f.q) { const s = api.stu(r.studentId); if (!(s ? s.name.en + s.name.ar + s.phone : '').toLowerCase().includes(f.q.toLowerCase())) return false; }
    return true;
  }).map((r) => ({ r, pay: latestPay(r.id) }));
  const o = api.occ();
  const cnt = (s: string) => db.rentals.filter((r) => r.status === s).length;
  const occProps = db.properties.filter((x) => !['archived', 'draft'].includes(x.status));

  return (
    <>
      <PageHead title={t('Tenants & Occupancy', 'السكان والإشغال')} sub={t('Everyone living in your properties — now, soon, and before.', 'كل اللي ساكنين في عقاراتك — دلوقتي، قريب، وقبل كده.')} />
      <div className="stats">
        <StatCard icon="users" tone="t-succ" value={num(cnt('active'))} label={lt(RENTAL_STATUS.active.label)} />
        <StatCard icon="calendar" tone="t-info" value={num(cnt('upcoming'))} label={lt(RENTAL_STATUS.upcoming.label)} />
        <StatCard icon="check" tone="t-cedar" value={num(cnt('completed'))} label={lt(RENTAL_STATUS.completed.label)} />
        <StatCard icon="bed" tone="t-saff" value={fmt.pct(o.rate)} label={t('Bed occupancy', 'إشغال السراير')}
          hint={t(`${o.occupied + o.reserved} of ${o.total} beds`, `${num(o.occupied + o.reserved)} من ${num(o.total)}`)} />
      </div>
      <div className="fbar">
        <div className="search-in"><Icon name="search" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search tenant name or phone', 'ابحث باسم الساكن أو رقمه')} aria-label={t('Search tenants', 'ابحث في السكان')} />
        </div>
        <select className="select" value={f.status} onChange={(e) => setF({ status: e.target.value })} aria-label={t('Status', 'الحالة')}>
          <option value="">{t('All statuses', 'كل الحالات')}</option>
          {Object.entries(RENTAL_STATUS).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
        </select>
        <select className="select" value={f.prop} onChange={(e) => setF({ prop: e.target.value })} aria-label={t('Property', 'العقار')}>
          <option value="">{t('All properties', 'كل العقارات')}</option>
          {db.properties.map((x) => <option key={x.id} value={x.id}>{lt(x.name)}</option>)}
        </select>
        <span className="fcount">{t(`${rows.length} tenants`, `${num(rows.length)} ساكن`)}</span>
      </div>

      {rows.length ? (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr>
            <th>{t('Tenant', 'الساكن')}</th><th>{t('Phone', 'الموبايل')}</th><th>{t('Property · room · bed', 'العقار · الأوضة · السرير')}</th><th>{t('Rental period', 'مدة الإيجار')}</th>
            <th>{t('Monthly rent', 'الإيجار')}</th><th>{t('Payment', 'الدفع')}</th><th>{t('Status', 'الحالة')}</th><th><span className="sr-only">{t('Actions', 'إجراءات')}</span></th>
          </tr></thead>
          <tbody>
            {rows.map(({ r, pay }) => {
              const s = api.stu(r.studentId);
              const view = () => ops.open({ k: 'tenant', id: r.id });
              const short = { day: 'numeric', month: 'short', year: '2-digit' } as const;
              return (
                <tr key={r.id} className="clickable" tabIndex={0} onClick={view} onKeyDown={activateOnKey(view)}>
                  <td>{s ? <PersonCell p={s} /> : '—'}</td>
                  <td className="nowrap" dir="ltr" style={{ textAlign: 'start' }}>{r.status === 'cancelled' || !s ? <span className="muted-s">—</span> : s.phone}</td>
                  <td><b style={{ color: 'var(--cedar)', fontWeight: 600 }}>{lt(api.prop(r.propertyId)?.name)}</b><br /><small className="muted-s">{spaceLabel(i, api, r)}</small></td>
                  <td className="nowrap muted-s">{fmt.fdate(r.startDate, short)} → {fmt.fdate(r.endDate, short)}</td>
                  <td className="num nowrap" style={{ fontWeight: 600, color: 'var(--cedar)' }}>{money(r.monthlyRent)}</td>
                  <td>{pay && ['active', 'upcoming'].includes(r.status) ? <StatusPill map={PAYMENT_STATUS} k={pay.status} /> : <span className="muted-s">—</span>}</td>
                  <td><StatusPill map={RENTAL_STATUS} k={r.status} /></td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={r.status === 'cancelled' || r.status === 'completed' || !s} aria-label={t('Contact', 'تواصل')}
                      onClick={(e) => { e.stopPropagation(); if (s) ops.open({ k: 'contact', sid: s.id }); }}><Icon name="phone" size="sm" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      ) : db.rentals.length ? (
        <EmptyState title={t('No tenants match', 'مفيش سكان مطابقين')} body={t('Try clearing the filters.', 'جرب تمسح الفلاتر.')}
          action={<button type="button" className="btn btn-outline" onClick={() => { setQ(''); setF({ q: '', status: '', prop: '' }); }}>{t('Clear filters', 'امسح الفلاتر')}</button>} />
      ) : (
        <EmptyState title={t('No tenants yet', 'لسه مفيش سكان')}
          body={t('Tenants appear here once you record a rental — only after the agreement is signed.', 'السكان بيظهروا هنا لما تسجل إيجار — بس بعد إمضاء العقد.')}
          action={<Link href={p('rentals')} className="btn btn-outline"><Icon name="doc" size="sm" />{t('Go to Rentals', 'روح للإيجارات')}</Link>} />
      )}

      <h2 className="h3" style={{ margin: '32px 0 14px', fontSize: 22 }}>{t('Occupancy by property, room and bed', 'الإشغال بالعقار والأوضة والسرير')}</h2>
      {occProps.length ? (
        <div className="grid-2e">
          {occProps.map((x) => {
            const oc = api.occ(x.id);
            return (
              <section key={x.id} className="c">
                <div className="c-h">
                  <div><OwnerPropCell p={x} sub={`${fmt.pct(oc.rate)} · ${t(`${oc.available} available`, `${num(oc.available)} متاح`)}`} /></div>
                  <Link href={p('properties/' + x.id)} className="icon-btn" aria-label={t('Open', 'افتح')}><Icon name="arrowR" size="sm" /></Link>
                </div>
                <div className="c-b">
                  {api.roomsOf(x.id).map((rm) => (
                    <div key={rm.id} className="row between" style={{ padding: '8px 0', borderTop: '1px dashed rgba(184,164,140,.5)', ['--gap' as string]: '12px' }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--cedar)', minWidth: 90 }}>{lt(rm.name)}</span>
                      <div className="row wrap" style={{ ['--gap' as string]: '6px', justifyContent: 'flex-end' }}>
                        {api.bedsOfRoom(rm.id).map((b) => {
                          const rent = db.rentals.find((y) => y.bedId === b.id && ['active', 'upcoming'].includes(y.status));
                          const who = rent ? lt(api.stu(rent.studentId)?.name) : '';
                          return (
                            <span key={b.id} className={`pill tone-${BED_STATUS[b.status].tone}`} title={rent ? who : lt(BED_STATUS[b.status].label)}>
                              <Icon name="bed" size="xs" />{b.label}{rent ? ' · ' + who.split(' ')[0] : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <EmptyState title={t('No beds to show yet', 'لسه مفيش سراير تتعرض')}
          body={t('Occupancy appears here once you have a property with rooms and beds that is not a draft.', 'الإشغال بيظهر هنا لما يبقى عندك عقار فيه أوض وسراير ومش مسودة.')}
          action={<Link href={p(db.properties.length ? 'properties' : 'properties/new')} className="btn btn-primary"><Icon name={db.properties.length ? 'building' : 'plus'} size="sm" />{db.properties.length ? t('My Properties', 'عقاراتي') : t('Add your first property', 'ضيف أول عقار')}</Link>} />
      )}
      {ops.node}
    </>
  );
}
