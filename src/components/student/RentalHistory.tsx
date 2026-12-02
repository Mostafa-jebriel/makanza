'use client';

/* ==========================================================
   My Rental History · Rental details (design B2 p-money.js)
   The student's own recorded rentals (active, completed, cancelled) and their payments.
   Requests are not rentals — only recorded rentals appear here.
   ========================================================== */
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AREA, PAYMENT_STATUS, PROPERTY_TYPE, RENTAL_STATUS, ROOM_TYPE } from '@/lib/portal/labels';
import { daysLeft } from '@/lib/student/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { BackLink, EmptyState, PageHead, StatusPill, propImg } from '@/components/portal/ui';
import { Kv, LandlordCard, PF, RentalProgress } from './money/shared';

const gap = (g: string) => ({ '--gap': g }) as CSSProperties;

export function RentalHistory() {
  const { t, lt, num, money } = useI18n();
  const { api, fmt, p } = usePortal();
  const l = api.rentals().slice().sort((a, b) => b.start.localeCompare(a.start));
  return (
    <>
      <PageHead title={t('My Rental History', 'سجل الإيجارات')} sub={t('Every rental recorded for you on MAKANZA — current and past.', 'كل الإيجارات المسجلة ليك على مكانزا — الحالية والسابقة.')} />
      {l.length ? (
        <div className="rh">
          {l.map((r) => {
            const pr = api.property(r.propertyId), ll = api.landlord(r.ownerId);
            return (
              <Link key={r.id} className="c rh-i" href={p('rental-history/' + r.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={propImg(pr)} alt="" />
                <div className="rh-b">
                  <div className="row wrap" style={gap('8px')}>
                    <StatusPill map={RENTAL_STATUS} k={r.status} />
                    {r.status === 'active' && <span className="muted-s">{t(`${daysLeft(r)} days left`, `فاضل ${num(daysLeft(r))} يوم`)}</span>}
                  </div>
                  <h3>{lt(pr?.name)}</h3>
                  <p className="muted-s"><Icon name="pin" size="xs" /> {lt(AREA[pr?.area ?? ''])}{ll && <> · <Icon name="user" size="xs" /> {lt(ll.name)}</>}</p>
                  <div className="rh-f">
                    <span><small>{t('Space', 'المكان')}</small><b>{fmt.spaceText(r)}</b></span>
                    <span><small>{t('Period', 'المدة')}</small><b>{fmt.fdate(r.start, { month: 'short', year: 'numeric' })} → {fmt.fdate(r.end, { month: 'short', year: 'numeric' })}</b></span>
                    <span><small>{t('Monthly rent', 'الإيجار')}</small><b className="num">{money(r.rent)}</b></span>
                  </div>
                </div>
                <span className="rh-go"><Icon name="chevR" /></span>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState title={t('No rentals yet', 'مفيش إيجارات لسه')}
          body={t('When a landlord records a signed rental for you, it will appear here. Requests are not rentals.', 'لما مالك يسجّل إيجار ممضي ليك هيظهر هنا. الطلبات مش إيجارات.')}
          action={<Link href={p('requests')} className="btn btn-outline"><Icon name="inbox" size="sm" />{t('View my requests', 'طلباتي')}</Link>} />
      )}
    </>
  );
}

export function RentalDetail({ id }: { id: string }) {
  const { t, lt, num, money } = useI18n();
  const { api, fmt, p } = usePortal();
  const back = <BackLink href={p('rental-history')}>{t('Back to rental history', 'رجوع للسجل')}</BackLink>;
  const r = api.rental(id);
  if (!r) return <>{back}<EmptyState title={t('Rental not found', 'الإيجار مش موجود')} body={t('It may not belong to your account.', 'ممكن ميكونش تبع حسابك.')} /></>;
  const pr = api.property(r.propertyId), ll = api.landlord(r.ownerId);
  const ps = api.payments().filter((x) => x.rentalId === id);
  const paid = ps.reduce((s, x) => s + x.amountPaid, 0);
  return (
    <>
      {back}
      <div className="pd-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="pd-cover"><img src={propImg(pr)} alt="" /></div>
        <div className="pd-title">
          <div className="row wrap" style={gap('8px')}>
            <StatusPill map={RENTAL_STATUS} k={r.status} />
            {pr && PROPERTY_TYPE[pr.type] && <span className="badge badge-soft">{lt(PROPERTY_TYPE[pr.type])}</span>}
          </div>
          <h1>{lt(pr?.name)}</h1>
          <p className="row muted" style={gap('6px')}><Icon name="pin" size="sm" />{lt(pr?.address)}</p>
          {r.status === 'active' && <RentalProgress r={r} />}
          {r.cancelNote && lt(r.cancelNote) && <div className="notice" style={{ marginTop: 12 }}><Icon name="info" /><span>{lt(r.cancelNote)}</span></div>}
          <div className="pd-kpis">
            <div className="kpi"><small>{t('Monthly rent', 'الإيجار')}</small><b className="num">{money(r.rent)}</b></div>
            <div className="kpi"><small>{t('Deposit', 'التأمين')}</small><b className="num">{r.deposit ? money(r.deposit) : '—'}</b></div>
            <div className="kpi"><small>{t('You paid', 'دفعت')}</small><b className="num">{money(paid)}</b></div>
            <div className="kpi"><small>{t('Payments', 'الدفعات')}</small><b className="num">{num(ps.length)}</b></div>
          </div>
        </div>
      </div>
      <div className="grid-2e">
        <section className="c">
          <div className="c-h"><h2>{t('Rental record', 'بيانات الإيجار')}</h2></div>
          <div className="c-b">
            <Kv rows={[
              [t('Space', 'المكان'), fmt.spaceText(r)],
              [t('Room type', 'نوع الأوضة'), lt(ROOM_TYPE[r.room.type])],
              [t('Start', 'البداية'), fmt.fdate(r.start)],
              [t('End', 'النهاية'), fmt.fdate(r.end)],
              [t('Monthly rent', 'الإيجار الشهري'), money(r.rent)],
              [t('Deposit', 'التأمين'), r.deposit ? money(r.deposit) : '—'],
              [t('Agreement signed', 'العقد ممضي'), r.agreementSigned ? t('Yes', 'أيوه') : t('No', 'لأ')],
              [t('Status', 'الحالة'), <StatusPill key="s" map={RENTAL_STATUS} k={r.status} />],
            ]} />
          </div>
        </section>
        <div className="stack" style={gap('20px')}>
          {ll && (
            <section className="c">
              <div className="c-h"><h2>{t('Landlord', 'المالك')}</h2></div>
              <div className="c-b"><LandlordCard l={ll} compact /></div>
            </section>
          )}
          <section className="c">
            <div className="c-h"><h2>{t('Your payments for this rental', 'مدفوعاتك للإيجار ده')}</h2></div>
            <div className="c-b feed">
              {ps.length ? ps.slice(0, 6).map((x) => (
                <Link key={x.id} className="feed-i" href={p('payments/' + x.id)} style={{ alignItems: 'center' }}>
                  <span style={{ flex: 1 }}>{fmt.periodText(x)}</span>
                  <b className="num" style={{ color: 'var(--cedar)' }}>{money(x.amountPaid)}</b>
                  <StatusPill map={PAYMENT_STATUS} k={x.status} />
                </Link>
              )) : <p className="muted-s">{t('No payments for this rental.', 'مفيش مدفوعات للإيجار ده.')}</p>}
              {ps.length > 6 && (
                <Link href={p('payments')} className="link" style={{ fontSize: 13.5, marginTop: 8 }} onClick={() => { PF.rental = r.id; }}>
                  {t(`All ${ps.length} payments`, `كل الـ ${num(ps.length)} دفعة`)}<Icon name="arrowR" size="xs" />
                </Link>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
