'use client';

/* ==========================================================
   My Rental History · Rental details (design B2 p-money.js)
   The student's own recorded rentals (active, completed, cancelled) and their payments.
   Requests are not rentals — only recorded rentals appear here.
   ========================================================== */
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { AREA, PAYMENT_STATUS, PROPERTY_TYPE, RENTAL_CANCEL_REASON, RENTAL_STATUS, ROOM_TYPE } from '@/lib/portal/labels';
import { ApiError } from '@/lib/api/client';
import { daysLeft } from '@/lib/student/api';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { BackLink, EmptyState, Field, PageHead, StatusPill, propImg } from '@/components/portal/ui';
import { Kv, LandlordCard, PF, RentalProgress } from './money/shared';
import { RentalReviews } from './RentalReviews';
import { RentalContracts } from '@/components/portal/RentalContracts';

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
          {r.status === 'cancelled' && (r.cancelReason || lt(r.cancelNote)) && (
            <div className="notice" style={{ marginTop: 12 }}><Icon name="info" /><span>
              {r.cancelReason && <b>{t('Reason: ', 'السبب: ')}{RENTAL_CANCEL_REASON[r.cancelReason] ? lt(RENTAL_CANCEL_REASON[r.cancelReason]) : r.cancelReason}</b>}
              {r.cancelReason && lt(r.cancelNote) && <br />}{lt(r.cancelNote)}
            </span></div>
          )}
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
              [t('Status', 'الحالة'), <StatusPill key="s" map={RENTAL_STATUS} k={r.status} />],
            ]} />
            {r.status === 'upcoming' && <CancelRental id={r.id} />}
          </div>
        </section>
        <div className="stack" style={gap('20px')}>
          {ll && (
            <section className="c">
              <div className="c-h"><h2>{t('Landlord', 'المالك')}</h2></div>
              <div className="c-b"><LandlordCard l={ll} compact listingId={r.listingId} /></div>
            </section>
          )}
          {/^\d+$/.test(r.id) && <RentalContracts role="tenant" rentalId={Number(r.id)} />}
          {(r.status === 'active' || r.status === 'completed') && <RentalReviews r={r} />}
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

/** D63: a student can cancel a rental only while it is upcoming (the API enforces it too). */
const STUDENT_REASONS = Object.keys(RENTAL_CANCEL_REASON).filter((k) => k !== 'owner_cancelled');
function CancelRental({ id }: { id: string }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { actions } = usePortal();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ reason: '', note: '' });
  const [err, setErr] = useState('');
  const submit = () => {
    if (busy) return;
    if (!f.reason) { setErr(t('Choose a reason.', 'اختار السبب.')); document.getElementById('rc-reason')?.focus(); return; }
    setBusy(true);
    actions.cancelRental(id, f.reason, f.note.trim() || undefined).then(
      () => { setBusy(false); setOpen(false); toast(t('Rental cancelled — your landlord has been notified', 'الإيجار اتلغى — المالك اتبلّغ'), 'close'); },
      (e: unknown) => { setBusy(false); toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not cancel the rental', 'مقدرناش نلغي الإيجار'), 'alert'); },
    );
  };
  if (!open) return (
    <div className="notice" style={{ marginTop: 14 }}><Icon name="info" />
      <span style={{ flex: 1 }}>{t('This rental hasn’t started yet. You can still cancel it.', 'الإيجار ده لسه مبدأش. لسه تقدر تلغيه.')}</span>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}><Icon name="close" size="sm" />{t('Cancel rental', 'الغي الإيجار')}</button>
    </div>
  );
  return (
    <form className="fg" style={{ marginTop: 14 }} noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field className="full" label={t('Reason', 'السبب')} htmlFor="rc-reason" req error={err}>
        <select id="rc-reason" className="select" value={f.reason} onChange={(e) => { setF({ ...f, reason: e.target.value }); setErr(''); }}>
          <option value="">{t('Choose…', 'اختار…')}</option>
          {STUDENT_REASONS.map((k) => <option key={k} value={k}>{lt(RENTAL_CANCEL_REASON[k])}</option>)}
        </select>
      </Field>
      <Field className="full" label={t('Note to the landlord (optional)', 'ملاحظة للمالك (اختياري)')} htmlFor="rc-note">
        <textarea id="rc-note" className="textarea" rows={3} maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </Field>
      <p className="full muted-s">{t('This can’t be undone. Upcoming rent payments for this rental will be cancelled.', 'مينفعش ترجّعه. الدفعات الجاية للإيجار ده هتتلغي.')}</p>
      <div className="full row" style={{ ['--gap' as string]: '8px' }}>
        <button type="submit" className={`btn btn-danger ${busy ? 'is-loading' : ''}`} disabled={busy}><Icon name="close" size="sm" />{t('Cancel rental', 'الغي الإيجار')}</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setOpen(false)}>{t('Keep rental', 'سيب الإيجار')}</button>
      </div>
    </form>
  );
}
