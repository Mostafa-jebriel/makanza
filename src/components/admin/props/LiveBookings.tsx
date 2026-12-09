'use client';

/* Admin "Requests & bookings" and "Rentals" — live (roadmap 7.3-B, matrix 5.07, 5.15, 5.17). API:
   GET /admin/bookings[/{id}] (`bookings.view_all|requests.view_all`); POST …/accept|reject|cancel {note?},
   …/complete {start_date, end_date, occupants_count?} (`bookings.manage`).
   GET /admin/rentals[/{id}] (`rentals.view_all`); POST …/end, …/cancel {reason_code, note?} (`rentals.manage`);
   contracts: GET /admin/rentals/{id}/contracts, download (`contracts.view`), approve/reject {note} (`contracts.review`).
   Viewings: GET /admin/appointments, read only (D81) — admins see them but do not change them. */
import { Suspense, useCallback, useState } from 'react';
import {
  adminAppointments, adminBooking, adminBookings, adminContractPath, adminRental, adminRentalContracts, adminRentals, bookingAction,
  cancelRental, completeBooking, endRental, reviewContract,
} from '@/lib/api/admin';
import type { ApiAppointment, ApiBooking } from '@/lib/api/bookings';
import type { ApiContract } from '@/lib/api/contracts';
import { openPrivateFile } from '@/lib/api/client';
import type { ApiRental } from '@/lib/api/portal';
import { APPT_API_ST, BOOKING_API_ST, CONTRACT_API_ST, RENTAL_API_ST, VERIFY_API_ST } from '@/lib/admin/labels';
import { RENTAL_CANCEL_REASON } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, Seg } from '../ui';
import { useOpenParam, useOpsQuery } from '../ops/shared';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from '../ops/live';

const money = (m: { amount: string; currency: string } | null | undefined, num: (n: number) => string) =>
  m ? `${num(Math.round(Number(m.amount)))} ${m.currency}` : '—';

/** Status changes of a booking or rental, newest first. */
function History({ rows }: { rows?: { from_status: string | null; to_status: string; note: string | null; created_at: string | null }[] }) {
  const { t } = useI18n();
  const { fmt } = useAdmin();
  if (!rows?.length) return null;
  return (
    <>
      <h4 style={{ margin: '20px 0 8px' }}>{t('History', 'السجل')}</h4>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        {[...rows].reverse().map((h, k) => (
          <li key={k}>
            <b>{h.from_status ? `${h.from_status} → ` : ''}{h.to_status}</b>
            <small className="muted-s" style={{ display: 'block' }}>{h.created_at ? `${fmt.fdate(day(h.created_at))} ${h.created_at.slice(11, 16)}` : ''}</small>
            {h.note && <p className="muted-s">“{h.note}”</p>}
          </li>
        ))}
      </ul>
    </>
  );
}

/* ================= Requests & bookings ================= */
export function LiveRequestsScreen() { return <Suspense fallback={null}><LiveRequests /></Suspense>; }

function LiveRequests() {
  const { t } = useI18n();
  const [view, setView] = useState<'bookings' | 'viewings'>('bookings');
  return <>
    <PageHead title={t('Requests & bookings', 'الطلبات والحجوزات')} sub={t('Booking requests and viewings from students. Owners answer them; admins monitor and step in when needed.', 'طلبات الحجز والمعاينات من الطلاب. المالك بيرد عليها؛ والأدمن بيتابع ويتدخل لو لزم.')}
      actions={<Seg<'bookings' | 'viewings'> value={view} onChange={setView} label={t('Request kind', 'نوع الطلب')} items={[['bookings', t('Bookings', 'الحجوزات')], ['viewings', t('Viewings', 'المعاينات')]]} />} />
    {view === 'bookings' ? <BookingRequests /> : <Viewings />}
  </>;
}

function Viewings() {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const live = useLive<ApiAppointment>(adminAppointments);
  const [openId, setOpenId] = useState<number | null>(null);
  const R = live.rows, x = R.find((a) => a.id === openId);
  const when = (a: ApiAppointment) => `${fmt.fdate(day(a.starts_at))} ${a.starts_at.slice(11, 16)}`;
  return (
    <LiveState live={live}>
      <div className="stats">
        <StatCard icon="calendar" tone="t-cedar" value={num(R.length)} label={t('All viewings', 'كل المعاينات')} />
        <StatCard icon="clock" tone="t-saff" value={num(R.filter((a) => a.status === 'proposed').length)} label={t('Proposed', 'مقترحة')} />
        <StatCard icon="check" tone="t-succ" value={num(R.filter((a) => a.status === 'confirmed').length)} label={t('Confirmed', 'متأكدة')} />
        <StatCard icon="close" tone="t-terra" value={num(R.filter((a) => a.status === 'no_show').length)} label={t('No-shows', 'محدش حضر')} />
      </div>
      <DataTable<ApiAppointment>
        id="live-viewings" rows={R} rowKey={(a) => String(a.id)} exportName="viewings"
        placeholder={t('Search student, listing or ID…', 'دوّر بالطالب أو الإعلان أو الكود…')}
        search={(a) => `${a.id} ${a.tenant?.name ?? ''} ${a.listing?.title ?? ''}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(APPT_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (a: ApiAppointment) => a.status === k }))]}
        dateFilter={{ label: t('Viewing date', 'ميعاد المعاينة'), get: (a) => day(a.starts_at) }}
        columns={[
          { key: 'student', header: t('Student', 'الطالب'), render: (a) => <b>{a.tenant?.name ?? '—'}</b>, sortValue: (a) => a.tenant?.name ?? '', csv: (a) => a.tenant?.name ?? '' },
          { key: 'listing', header: t('Listing', 'الإعلان'), render: (a) => a.listing?.title ?? '—', sortValue: (a) => a.listing?.title ?? '', csv: (a) => a.listing?.title ?? '' },
          { key: 'when', header: t('When', 'إمتى'), render: (a) => <span className="num">{when(a)}</span>, sortValue: (a) => a.starts_at, csv: (a) => a.starts_at },
          { key: 'status', header: t('Status', 'الحالة'), render: (a) => <StatusPill map={APPT_API_ST} k={a.status} />, sortValue: (a) => a.status, csv: (a) => a.status },
          { key: 'id', header: 'ID', render: (a) => <code>{a.id}</code>, sortValue: (a) => a.id, csv: (a) => a.id },
        ]}
        onRowClick={(a) => setOpenId(a.id)}
      />
      {x && <Overlay kind="drawer" onClose={() => setOpenId(null)} title={`${t('Viewing', 'معاينة')} #${x.id}`}
        body={<>
          <div className="dw-sec"><StatusPill map={APPT_API_ST} k={x.status} /></div>
          <KV rows={[
            [t('Student', 'الطالب'), x.tenant ? `${x.tenant.name} · #${x.tenant.id}` : '—'],
            [t('Listing', 'الإعلان'), x.listing?.title ?? '—'],
            [t('When', 'إمتى'), `${when(x)} → ${x.ends_at.slice(11, 16)}${x.timezone ? ` (${x.timezone})` : ''}`],
            [t('Proposed by', 'اقترحها'), x.proposed_by == null ? '—' : x.proposed_by === x.tenant?.id ? t('Student', 'الطالب') : t('Owner', 'المالك')],
            !!x.booking_id && [t('Booking request', 'طلب الحجز'), `#${x.booking_id}`],
            !!x.confirmed_at && [t('Confirmed', 'اتأكدت'), fmt.fdate(day(x.confirmed_at))],
            !!x.completed_at && [t('Done', 'اتعملت'), fmt.fdate(day(x.completed_at))],
            !!x.cancelled_at && [t('Cancelled', 'اتلغت'), fmt.fdate(day(x.cancelled_at))],
            !!x.cancellation_reason && [t('Cancel reason', 'سبب الإلغاء'), `“${x.cancellation_reason}”`],
            !!x.note && [t('Note', 'ملاحظة'), `“${x.note}”`],
          ]} />
          <p className="muted-s" style={{ marginTop: 16 }}>{t('Admins can see viewings but not change them; the student and the owner manage them.', 'الأدمن يقدر يشوف المعاينات بس مايغيّرهاش؛ الطالب والمالك هما اللي بيديروها.')}</p>
        </>} />}
    </LiveState>
  );
}

function BookingRequests() {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const q = useOpsQuery();
  const live = useLive<ApiBooking>(adminBookings);
  const [openId, setOpenId] = useState<number | null>(null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const R = live.rows;
  const n = (f: (b: ApiBooking) => boolean) => num(R.filter(f).length);

  return (
    <>
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="inbox" tone="t-cedar" value={num(R.length)} label={t('All requests', 'كل الطلبات')} />
          <StatCard icon="clock" tone="t-saff" value={n((b) => b.status === 'pending')} label={t('Waiting for owner', 'مستنية المالك')} />
          <StatCard icon="check" tone="t-succ" value={n((b) => b.status === 'accepted')} label={t('Accepted', 'اتقبلت')} />
          <StatCard icon="key" tone="t-terra" value={n((b) => b.status === 'completed')} label={t('Became rentals', 'بقت إيجارات')} />
        </div>
        <DataTable<ApiBooking>
          id="live-bookings" rows={R} rowKey={(b) => String(b.id)} exportName="bookings" tab={q.tab}
          placeholder={t('Search student, listing or ID…', 'دوّر بالطالب أو الإعلان أو الكود…')}
          search={(b) => `${b.id} ${b.student?.name ?? ''} ${b.listing?.title ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            ...Object.entries(BOOKING_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (b: ApiBooking) => b.status === k })),
          ]}
          dateFilter={{ label: t('Sent', 'اتبعت'), get: (b) => day(b.created_at) }}
          columns={[
            { key: 'student', header: t('Student', 'الطالب'), render: (b) => <span><b>{b.student?.name ?? '—'}</b><small className="muted-s" style={{ display: 'block' }}>{b.student?.university ?? ''}</small></span>, sortValue: (b) => b.student?.name ?? '', csv: (b) => b.student?.name ?? '' },
            { key: 'listing', header: t('Listing', 'الإعلان'), render: (b) => b.listing?.title ?? '—', sortValue: (b) => b.listing?.title ?? '', csv: (b) => b.listing?.title ?? '' },
            { key: 'move', header: t('Move-in', 'الدخول'), render: (b) => (b.desired_move_in ? fmt.fdate(b.desired_move_in) : '—'), sortValue: (b) => b.desired_move_in ?? '', csv: (b) => b.desired_move_in ?? '' },
            { key: 'status', header: t('Status', 'الحالة'), render: (b) => <StatusPill map={BOOKING_API_ST} k={b.status} />, sortValue: (b) => b.status, csv: (b) => b.status },
            { key: 'date', header: t('Sent', 'اتبعت'), render: (b) => <span className="muted-s">{fmt.fdate(day(b.created_at))}</span>, sortValue: (b) => b.created_at, csv: (b) => b.created_at },
            { key: 'id', header: 'ID', render: (b) => <code>{b.id}</code>, sortValue: (b) => b.id, csv: (b) => b.id },
          ]}
          onRowClick={(b) => setOpenId(b.id)}
        />
      </LiveState>
      {openId != null && <BookingDrawer id={openId} onClose={() => setOpenId(null)} onChanged={() => live.reload()} />}
    </>
  );
}

type BookingPrompt = 'accept' | 'reject' | 'cancel' | 'complete' | null;

function BookingDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { t, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has } = useStaff();
  const load = useCallback(async () => [await adminBooking(id)], [id]);
  const live = useLive<ApiBooking>(load);
  const [prompt, setPrompt] = useState<BookingPrompt>(null);
  const b = live.rows[0];
  const canManage = has('bookings.manage');
  const done = (msg: string) => { toastMsg(msg); live.reload(); onChanged(); };

  const copy: Record<'accept' | 'reject' | 'cancel', [string, string, string, string]> = {
    accept: [t('Accept on the owner’s behalf?', 'تقبل الطلب بدل المالك؟'), t('The student is told the request was accepted. Contact details become visible to both sides.', 'الطالب هيتبلّغ إن الطلب اتقبل. بيانات التواصل هتظهر للطرفين.'), t('Accept', 'اقبل'), t('Request accepted', 'الطلب اتقبل')],
    reject: [t('Reject this request?', 'ترفض الطلب ده؟'), t('The student is told the request was declined.', 'الطالب هيتبلّغ إن الطلب اترفض.'), t('Reject', 'ارفض'), t('Request rejected', 'الطلب اترفض')],
    cancel: [t('Cancel this request?', 'تلغي الطلب ده؟'), t('Both sides are told an admin cancelled it.', 'الطرفين هيتبلّغوا إن الأدمن لغاه.'), t('Cancel request', 'الغي الطلب'), t('Request cancelled', 'الطلب اتلغى')],
  };

  return (
    <>
      {prompt == null && (
        <Overlay kind="drawer" onClose={onClose} title={b ? `${t('Booking request', 'طلب حجز')} #${b.id}` : `#${id}`}
          body={<LiveState live={live}>{b && <>
            <div className="dw-sec"><StatusPill map={BOOKING_API_ST} k={b.status} /></div>
            <KV rows={[
              [t('Student', 'الطالب'), b.student ? <>{b.student.name} {b.student.verification_status && <StatusPill map={VERIFY_API_ST} k={b.student.verification_status} />}</> : '—'],
              !!b.student?.university && [t('University', 'الجامعة'), [b.student.university, b.student.faculty].filter(Boolean).join(' · ')],
              !!b.student?.email && [t('Email', 'الإيميل'), b.student.email],
              !!b.student?.phone && [t('Phone', 'التليفون'), b.student.phone],
              [t('Listing', 'الإعلان'), b.listing?.title ?? '—'],
              [t('Move-in', 'الدخول'), b.desired_move_in ? fmt.fdate(b.desired_move_in) : '—'],
              [t('Occupants', 'عدد الأفراد'), b.occupants != null ? num(b.occupants) : '—'],
              [t('Stay', 'المدة'), b.stay_length_periods != null ? t(`${num(b.stay_length_periods)} periods`, `${num(b.stay_length_periods)} فترة`) : '—'],
              !!b.expires_at && b.status === 'pending' && [t('Expires', 'بينتهي'), fmt.fdate(day(b.expires_at))],
              !!b.response_note && [t('Owner note', 'ملاحظة المالك'), `“${b.response_note}”`],
              !!b.cancel_reason_code && [t('Cancel reason', 'سبب الإلغاء'), [b.cancel_reason_code, b.cancel_note].filter(Boolean).join(' · ')],
              !!b.rental_id && [t('Rental', 'الإيجار'), `#${b.rental_id}`],
            ]} />
            {b.message && <><h4 style={{ margin: '20px 0 8px' }}>{t('Message from the student', 'رسالة الطالب')}</h4><p className="muted">“{b.message}”</p></>}
            <History rows={b.history} />
          </>}</LiveState>}
          foot={b && canManage && (b.status === 'pending' || b.status === 'accepted') ? <>
            {b.status === 'pending' && <button type="button" className="btn btn-ghost" onClick={() => setPrompt('reject')}>{t('Reject', 'ارفض')}</button>}
            <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => setPrompt('cancel')}>{t('Cancel request', 'الغي الطلب')}</button>
            {b.status === 'pending' && <button type="button" className="btn btn-primary" onClick={() => setPrompt('accept')}><Icon name="check" size="sm" />{t('Accept', 'اقبل')}</button>}
            {b.status === 'accepted' && <button type="button" className="btn btn-primary" onClick={() => setPrompt('complete')}><Icon name="key" size="sm" />{t('Create rental', 'اعمل إيجار')}</button>}
          </> : undefined}
        />
      )}
      {(prompt === 'accept' || prompt === 'reject' || prompt === 'cancel') && (
        <TextPrompt title={copy[prompt][0]} body={copy[prompt][1]} label={t('Note (optional)', 'ملاحظة (اختياري)')} required={false} max={500}
          okLabel={copy[prompt][2]} danger={prompt !== 'accept'} onClose={() => setPrompt(null)}
          onSubmit={async (note) => {
            try { await bookingAction(id, prompt, note || null); done(copy[prompt][3]); return null; }
            catch (e) { return apiErrText(e, t('Could not update the request', 'معرفناش نحدّث الطلب')); }
          }} />
      )}
      {prompt === 'complete' && b && <CompleteForm booking={b} onClose={() => setPrompt(null)} onDone={(r) => done(t(`Rental #${r.id} created`, `الإيجار #${r.id} اتعمل`))} />}
    </>
  );
}

function CompleteForm({ booking, onClose, onDone }: { booking: ApiBooking; onClose: () => void; onDone: (r: ApiRental) => void }) {
  const { t } = useI18n();
  const [start, setStart] = useState(booking.desired_move_in ?? '');
  const [end, setEnd] = useState('');
  const [occ, setOcc] = useState(booking.occupants ? String(booking.occupants) : '');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!start || !end) { setErr(t('Choose the start and end dates.', 'اختار تاريخ البداية والنهاية.')); return; }
    if (end < start) { setErr(t('The end date must be on or after the start date.', 'تاريخ النهاية لازم يكون بعد البداية أو نفس اليوم.')); return; }
    setBusy(true); setErr(null);
    try { onDone(await completeBooking(booking.id, { start_date: start, end_date: end, occupants_count: occ ? Number(occ) : null })); onClose(); }
    catch (e) { setErr(apiErrText(e, t('Could not create the rental', 'معرفناش نعمل الإيجار'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay size="sm" title={t('Create the rental', 'اعمل الإيجار')} onClose={onClose}
      body={<div className="fg">
        <p className="muted full" style={{ fontSize: 15 }}>{t('This turns the accepted request into a rental with these dates. The price and deposit come from the listing.', 'ده بيحوّل الطلب المقبول لإيجار بالتواريخ دي. السعر والتأمين من الإعلان.')}</p>
        <Field label={t('Start date', 'تاريخ البداية')} htmlFor="cb-start" req><input id="cb-start" className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label={t('End date', 'تاريخ النهاية')} htmlFor="cb-end" req><input id="cb-end" className="input" type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <Field label={t('Occupants', 'عدد الأفراد')} htmlFor="cb-occ"><input id="cb-occ" className="input" type="number" min={1} max={255} value={occ} onChange={(e) => setOcc(e.target.value)} /></Field>
        {err && <p role="alert" className="full" style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy} onClick={() => void save()}>{t('Create rental', 'اعمل إيجار')}</button>
      </>}
    />
  );
}

/* ================= Rentals ================= */
export function LiveRentalsScreen() { return <Suspense fallback={null}><LiveRentals /></Suspense>; }

function LiveRentals() {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const q = useOpsQuery();
  const live = useLive<ApiRental>(adminRentals);
  const [openId, setOpenId] = useState<number | null>(null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const R = live.rows;
  const n = (f: (r: ApiRental) => boolean) => num(R.filter(f).length);

  return (
    <>
      <PageHead title={t('Rentals', 'الإيجارات')} sub={t('Every rental on the platform: dates, rent and status.', 'كل إيجار على المنصة: التواريخ والإيجار والحالة.')} />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="key" tone="t-cedar" value={num(R.length)} label={t('All rentals', 'كل الإيجارات')} />
          <StatCard icon="check" tone="t-succ" value={n((r) => r.status === 'active')} label={t('Active', 'نشطة')} />
          <StatCard icon="clock" tone="t-saff" value={n((r) => r.status === 'upcoming')} label={t('Upcoming', 'قادمة')} />
          <StatCard icon="close" tone="t-terra" value={n((r) => r.status === 'cancelled')} label={t('Cancelled', 'اتلغت')} />
        </div>
        <DataTable<ApiRental>
          id="live-rentals" rows={R} rowKey={(r) => String(r.id)} exportName="rentals" tab={q.tab}
          placeholder={t('Search student, owner, property or ID…', 'دوّر بالطالب أو المالك أو العقار أو الكود…')}
          search={(r) => `${r.id} ${r.student?.name ?? ''} ${r.owner?.name ?? ''} ${r.property?.title ?? ''} ${r.listing?.title ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            ...Object.entries(RENTAL_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (r: ApiRental) => r.status === k })),
          ]}
          dateFilter={{ label: t('Starts', 'بيبدأ'), get: (r) => r.start_date }}
          columns={[
            { key: 'student', header: t('Student', 'الطالب'), render: (r) => r.student?.name ?? '—', sortValue: (r) => r.student?.name ?? '', csv: (r) => r.student?.name ?? '' },
            { key: 'property', header: t('Property', 'العقار'), render: (r) => <span><b>{r.property?.title ?? '—'}</b><small className="muted-s" style={{ display: 'block' }}>{r.owner?.name ?? ''}</small></span>, sortValue: (r) => r.property?.title ?? '', csv: (r) => r.property?.title ?? '' },
            { key: 'dates', header: t('Dates', 'التواريخ'), render: (r) => <span className="num">{fmt.fdate(r.start_date)} → {r.end_date ? fmt.fdate(r.end_date) : '—'}</span>, sortValue: (r) => r.start_date, csv: (r) => `${r.start_date} ${r.end_date ?? ''}` },
            { key: 'rent', header: t('Rent', 'الإيجار'), render: (r) => <span className="num">{money(r.price, num)}</span>, sortValue: (r) => Number(r.price.amount), csv: (r) => `${r.price.amount} ${r.price.currency}` },
            { key: 'status', header: t('Status', 'الحالة'), render: (r) => <StatusPill map={RENTAL_API_ST} k={r.status} />, sortValue: (r) => r.status, csv: (r) => r.status },
            { key: 'id', header: 'ID', render: (r) => <code>{r.id}</code>, sortValue: (r) => r.id, csv: (r) => r.id },
          ]}
          onRowClick={(r) => setOpenId(r.id)}
        />
      </LiveState>
      {openId != null && <RentalDrawer id={openId} onClose={() => setOpenId(null)} onChanged={() => live.reload()} />}
    </>
  );
}

type RentalPrompt = 'cancel' | { contractReject: number } | null;

function RentalDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { t, lt, num } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const load = useCallback(async () => [await adminRental(id)], [id]);
  const live = useLive<ApiRental>(load);
  const [prompt, setPrompt] = useState<RentalPrompt>(null);
  const [cKey, setCKey] = useState(0);
  const r = live.rows[0];
  const canManage = has('rentals.manage');
  const done = (msg: string) => { toastMsg(msg); live.reload(); onChanged(); };

  const end = () => confirm({
    title: t('End this rental now?', 'تنهي الإيجار ده دلوقتي؟'),
    body: t('The rental is marked ended today. This is recorded in the audit log.', 'الإيجار هيتعلّم إنه انتهى النهارده. ده بيتسجّل في سجل النشاط.'),
    label: t('End rental', 'انهي الإيجار'),
    onOk: async () => {
      try { await endRental(id); done(t('Rental ended', 'الإيجار انتهى')); }
      catch (e) { toastMsg(apiErrText(e, t('Could not end the rental', 'معرفناش ننهي الإيجار')), 'alert'); }
    },
  });

  return (
    <>
      {prompt == null && (
        <Overlay kind="drawer" onClose={onClose} title={r ? `${t('Rental', 'إيجار')} #${r.id}` : `#${id}`}
          body={<LiveState live={live}>{r && <>
            <div className="dw-sec"><StatusPill map={RENTAL_API_ST} k={r.status} /></div>
            <KV rows={[
              [t('Student', 'الطالب'), r.student ? `${r.student.name} · #${r.student.id}` : '—'],
              [t('Owner', 'المالك'), r.owner ? `${r.owner.name} · #${r.owner.id}` : '—'],
              [t('Property', 'العقار'), r.property?.title ?? '—'],
              [t('Listing', 'الإعلان'), r.listing?.title ?? '—'],
              [t('Dates', 'التواريخ'), `${fmt.fdate(r.start_date)} → ${r.end_date ? fmt.fdate(r.end_date) : '—'}`],
              [t('Rent', 'الإيجار'), `${money(r.price, num)} / ${r.rental_period}`],
              [t('Deposit', 'التأمين'), money(r.deposit, num)],
              [t('Occupants', 'عدد الأفراد'), r.occupants_count != null ? num(r.occupants_count) : '—'],
              !!r.booking_id && [t('From request', 'من طلب'), `#${r.booking_id}`],
              !!r.cancellation_reason_code && [t('Cancel reason', 'سبب الإلغاء'), [lt(RENTAL_CANCEL_REASON[r.cancellation_reason_code]) || r.cancellation_reason_code, r.cancellation_note].filter(Boolean).join(' · ')],
            ]} />
            {has('contracts.view') && <Contracts key={cKey} rentalId={r.id} canReview={has('contracts.review')}
              onReject={(contractId) => setPrompt({ contractReject: contractId })}
              onApproved={() => { toastMsg(t('Contract approved', 'العقد اتقبل')); setCKey((k) => k + 1); }} />}
            <History rows={r.history} />
          </>}</LiveState>}
          foot={r && canManage && (r.status === 'upcoming' || r.status === 'active') ? <>
            <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => setPrompt('cancel')}>{t('Cancel rental', 'الغي الإيجار')}</button>
            {r.status === 'active' && <button type="button" className="btn btn-primary" onClick={end}>{t('End rental', 'انهي الإيجار')}</button>}
          </> : undefined}
        />
      )}
      {prompt === 'cancel' && <CancelRentalForm id={id} onClose={() => setPrompt(null)} onDone={() => done(t('Rental cancelled', 'الإيجار اتلغى'))} />}
      {prompt && typeof prompt === 'object' && (
        <TextPrompt title={t('Reject this contract?', 'ترفض العقد ده؟')} body={t('The student and the owner see your note and can upload a new version.', 'الطالب والمالك هيشوفوا ملاحظتك ويقدروا يرفعوا نسخة جديدة.')}
          label={t('Note', 'ملاحظة')} required max={500} okLabel={t('Reject', 'ارفض')} danger onClose={() => setPrompt(null)}
          onSubmit={async (note) => {
            try { await reviewContract(prompt.contractReject, 'reject', note); toastMsg(t('Contract rejected', 'العقد اترفض')); setCKey((k) => k + 1); return null; }
            catch (e) { return apiErrText(e, t('Could not save the decision', 'معرفناش نحفظ القرار')); }
          }} />
      )}
    </>
  );
}

function CancelRentalForm({ id, onClose, onDone }: { id: number; onClose: () => void; onDone: () => void }) {
  const { t, lt } = useI18n();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!reason) { setErr(t('Choose a reason.', 'اختار السبب.')); return; }
    setBusy(true); setErr(null);
    try { await cancelRental(id, reason, note.trim() || null); onDone(); onClose(); }
    catch (e) { setErr(apiErrText(e, t('Could not cancel the rental', 'معرفناش نلغي الإيجار'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay size="sm" title={t('Cancel this rental?', 'تلغي الإيجار ده؟')} onClose={onClose}
      body={<div className="fg">
        <p className="muted full" style={{ fontSize: 15 }}>{t('The student and the owner are told. Payments already recorded stay as they are.', 'الطالب والمالك هيتبلّغوا. المدفوعات المتسجّلة بتفضل زي ما هي.')}</p>
        <Field label={t('Reason', 'السبب')} htmlFor="cr-reason" req className="full">
          <select id="cr-reason" className="select" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">{t('Choose a reason', 'اختار السبب')}</option>
            {Object.entries(RENTAL_CANCEL_REASON).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
          </select>
        </Field>
        <Field label={t('Note (optional)', 'ملاحظة (اختياري)')} htmlFor="cr-note" className="full">
          <textarea id="cr-note" className="textarea" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {err && <p role="alert" className="full" style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Keep rental', 'سيب الإيجار')}</button>
        <button type="button" className={`btn btn-danger ${busy ? 'is-loading' : ''}`} disabled={busy} onClick={() => void save()}>{t('Cancel rental', 'الغي الإيجار')}</button>
      </>}
    />
  );
}

function Contracts({ rentalId, canReview, onReject, onApproved }: { rentalId: number; canReview: boolean; onReject: (id: number) => void; onApproved: () => void }) {
  const { t, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const load = useCallback(() => adminRentalContracts(rentalId), [rentalId]);
  const live = useLive<ApiContract>(load);
  const approve = async (c: ApiContract) => {
    try { await reviewContract(c.id, 'approve', null); onApproved(); }
    catch (e) { toastMsg(apiErrText(e, t('Could not approve the contract', 'معرفناش نقبل العقد')), 'alert'); }
  };
  const open = (c: ApiContract) => openPrivateFile(adminContractPath(c.id)).catch((e) => toastMsg(apiErrText(e, t('Could not open the file', 'معرفناش نفتح الملف')), 'alert'));
  return (
    <>
      <h4 style={{ margin: '20px 0 8px' }}>{t('Contracts', 'العقود')}</h4>
      <LiveState live={live}>
        {live.rows.length ? (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
            {live.rows.map((c) => (
              <li key={c.id}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void open(c)}><Icon name="doc" size="sm" />{c.original_name}</button>
                {' '}<StatusPill map={CONTRACT_API_ST} k={c.status} />
                <small className="muted-s" style={{ display: 'block' }}>{t(`Version ${num(c.version)}`, `نسخة ${num(c.version)}`)} · {fmt.fdate(day(c.created_at))}</small>
                {c.review_note && <p className="muted-s">“{c.review_note}”</p>}
                {canReview && c.status === 'uploaded' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void approve(c)}><Icon name="check" size="sm" />{t('Approve', 'اقبل')}</button>
                    <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => onReject(c.id)}>{t('Reject', 'ارفض')}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="muted-s">{t('No contract uploaded yet.', 'مفيش عقد اترفع لسه.')}</p>}
      </LiveState>
    </>
  );
}
