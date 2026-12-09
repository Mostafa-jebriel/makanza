'use client';

/* ==========================================================
   Owner operations overlays (design B2 p-ops.js viewReq / contactStudent / viewTenant /
   viewRental / newRentalModal / paymentModal + main.js ACT handlers).
   Each page calls useOps() and renders `ops.node`; the overlays read live data from the
   owner store, so they update after every actions.mutate().
   ========================================================== */
import { useCallback, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PAYMENT_METHOD, PAYMENT_STATUS, REQUEST_KIND, REQUEST_STATUS, RENTAL_CANCEL_REASON, RENTAL_STATUS, UNIVERSITY } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import type { OwnerRental, OwnerRequest } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Avatar, Field, Overlay, PersonCell, Pill, StatusPill, avIndex, useFakeLoad } from '@/components/portal/ui';
import { useOwner } from '../OwnerPortal';
import { OPEN_REQ, OwnerPropCell, RentalKV, canSeePhone } from './shared';
import { acceptBooking, cancelLandlordAppointment, cancelLandlordBooking, completeBooking, completeLandlordAppointment, confirmLandlordAppointment, noShowLandlordAppointment, proposeLandlordAppointment, rejectBooking } from '@/lib/api/bookings';
import { cancelLandlordRental, confirmPayment, endRental, rejectPaymentReport, updatePaymentSchedule } from '@/lib/api/portal';
import { ApiError } from '@/lib/api/client';
import { RentalContracts } from '@/components/portal/RentalContracts';

/** API call for a request verdict: bookings `b-<id>`, viewing appointments `v-<id>`. */
function requestCall(id: string, v: 'accepted' | 'rejected', note?: string): Promise<unknown> | null {
  const [kind, raw] = id.split('-');
  const n = Number(raw);
  if (kind === 'b') return v === 'accepted' ? acceptBooking(n, note || undefined) : rejectBooking(n, note || undefined);
  if (kind === 'v') return v === 'accepted' ? confirmLandlordAppointment(n) : cancelLandlordAppointment(n, note || undefined);
  return null;
}
const errMsg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.field() ?? e.message : fallback);

export type OpsOv =
  | { k: 'req'; id: string }
  | { k: 'reject'; id: string; note?: string }
  | { k: 'contact'; sid: string; reqId?: string }
  | { k: 'tenant'; id: string }
  | { k: 'rental'; id: string }
  | { k: 'newRental'; reqId?: string }
  | { k: 'payment'; rentalId?: string; period?: string }
  | { k: 'editPayment'; id: string }
  | { k: 'propose'; id: string };
type Open = (o: OpsOv | null) => void;

export function useOps() {
  const [ov, setOv] = useState<OpsOv | null>(null);
  const close = useCallback(() => setOv(null), []);
  const reqStatus = useReqStatus(setOv, close);
  const node = ov ? <Layer key={JSON.stringify(ov)} ov={ov} open={setOv} close={close} /> : null;
  return { open: setOv as Open, close, node, reqStatus };
}

function Layer({ ov, open, close }: { ov: OpsOv; open: Open; close: () => void }) {
  switch (ov.k) {
    case 'req': return <RequestDrawer id={ov.id} open={open} close={close} />;
    case 'reject': return <RejectModal id={ov.id} note={ov.note} close={close} />;
    case 'contact': return <ContactModal sid={ov.sid} reqId={ov.reqId} close={close} />;
    case 'tenant': return <TenantDrawer id={ov.id} open={open} close={close} />;
    case 'rental': return <RentalDrawer id={ov.id} open={open} close={close} />;
    case 'newRental': return <NewRentalModal reqId={ov.reqId} close={close} />;
    case 'payment': return <PaymentModal rentalId={ov.rentalId} period={ov.period} close={close} />;
    case 'propose': return <ProposeViewingModal id={ov.id} close={close} />;
    case 'editPayment': return <EditPaymentModal id={ov.id} close={close} />;
  }
}

const dashed = { padding: '9px 0', borderBottom: '1px dashed rgba(184,164,140,.5)' };

/* ---------- request status (design ACT.reqStatus + setReqStatus) ---------- */
type ReqVerdict = 'accepted' | 'rejected' | 'under_review';
function useReqStatus(open: Open, close: () => void) {
  const { db, actions, confirm } = useOwner();
  const { t } = useI18n();
  const { toast } = useApp();
  const apply = useCallback((id: string, v: ReqVerdict, note?: string, reason?: string) => {
    const r = db.requests.find((x) => x.id === id);
    if (!r) return;
    actions.mutate((d, { logAct }) => {
      const x = d.requests.find((q) => q.id === id)!;
      if (note !== undefined) x.ownerNote = note;
      x.status = v;
      x.respondedAt = OWNER_TODAY;
      if (v === 'rejected' && reason) x.rejectionReason = reason;
      const st = d.students.find((s) => s.id === x.studentId);
      if (v === 'accepted') logAct('request', `${x.kind === 'viewing' ? 'Viewing' : 'Booking'} request accepted — ${st?.name.en ?? x.id}`, `${x.kind === 'viewing' ? 'طلب المعاينة' : 'طلب الحجز'} اتقبل — ${st?.name.ar ?? x.id}`);
      if (v === 'rejected') logAct('request', `Request rejected — ${st?.name.en ?? x.id}`, `الطلب اترفض — ${st?.name.ar ?? x.id}`);
    });
    const call = v === 'under_review' ? null : requestCall(id, v, reason ?? note);
    close();
    const msgs: Record<string, string> = {
      accepted: r.kind === 'viewing' ? t('Viewing confirmed — the student will be notified', 'المعاينة اتأكدت — الطالب هيتبلغ') : t('Booking accepted in principle — record the rental after signing', 'الحجز اتقبل مبدئياً — سجّل الإيجار بعد الإمضاء'),
      rejected: t('Request rejected', 'الطلب اترفض'), under_review: t('Marked as under review', 'بقى قيد المراجعة'),
    };
    const done = () => toast(msgs[v] || t('Updated', 'اتحدث'), v === 'rejected' ? 'close' : 'check');
    // The success message waits for the API; a refusal shows its reason instead.
    if (call) actions.remote(call).then(done, (e) => toast(errMsg(e, t('Could not update the request', 'مقدرناش نحدّث الطلب')), 'alert'));
    else done();
  }, [db, actions, close, t, toast]);

  return useCallback((r: OwnerRequest, v: ReqVerdict, note?: string) => {
    if (v === 'rejected') open({ k: 'reject', id: r.id, note });
    else if (v === 'accepted' && r.kind === 'booking') {
      close();
      confirm({
        title: t('Accept this booking request?', 'تقبل طلب الحجز؟'),
        body: t('This confirms your agreement in principle only. It does not create a rental — record the rental after you both sign the agreement.', 'ده موافقة مبدئية بس. مش بيعمل إيجار — سجّل الإيجار بعد ما تمضوا العقد.'),
        label: t('Accept', 'قبول'), onOk: () => apply(r.id, v, note),
      });
    } else apply(r.id, v, note);
  }, [open, close, confirm, apply, t]);
}

/* ---------- request detail drawer (design viewReq) ---------- */
function RequestDrawer({ id, open, close }: { id: string; open: Open; close: () => void }) {
  const i = useI18n();
  const { t, lt, num } = i;
  const { db, api, fmt, actions, confirm } = useOwner();
  const { toast } = useApp();
  const reqStatus = useReqStatus(open, close);
  const r = db.requests.find((x) => x.id === id);
  const [note, setNote] = useState(r?.ownerNote ?? '');
  if (!r) return null;
  const s = api.stu(r.studentId), p = api.prop(r.propertyId), isOpen = OPEN_REQ.includes(r.status);
  // A viewing the owner proposed can only be confirmed by the student (the API refuses the proposer).
  const waitingForStudent = r.kind === 'viewing' && r.apiStatus === 'proposed' && r.proposedByMe === true;
  // The owner can cancel an accepted booking or a confirmed viewing.
  const canCancel = (r.kind === 'booking' && r.apiStatus === 'accepted') || (r.kind === 'viewing' && r.apiStatus === 'confirmed');
  const cancelReq = () => confirm({
    title: r.kind === 'booking' ? t('Cancel this accepted booking?', 'تلغي الحجز المقبول ده؟') : t('Cancel this viewing?', 'تلغي المعاينة دي؟'),
    body: t('The student will be notified. This can’t be undone.', 'الطالب هيتبلغ. مينفعش ترجّعها.'),
    label: r.kind === 'booking' ? t('Cancel booking', 'الغي الحجز') : t('Cancel viewing', 'الغي المعاينة'), danger: true,
    onOk: () => {
      const n = Number(r.id.slice(2));
      close();
      actions.remote<unknown>(r.kind === 'booking' ? cancelLandlordBooking(n) : cancelLandlordAppointment(n)).then(
        () => toast(r.kind === 'booking' ? t('Booking cancelled', 'الحجز اتلغى') : t('Viewing cancelled', 'المعاينة اتلغت'), 'close'),
        (e) => toast(errMsg(e, t('Could not cancel', 'مقدرناش نلغي')), 'alert'),
      );
    },
  });
  // Matrix 5.11: a confirmed viewing can be closed as done / no-show once its start time has passed.
  const startsAt = typeof r.startsAt === 'string' ? r.startsAt : '';
  const isConfirmedViewing = r.kind === 'viewing' && r.apiStatus === 'confirmed';
  const canClose = isConfirmedViewing && !!startsAt && new Date(startsAt).getTime() <= Date.now();
  // Matrix 5.11: answer a student's proposed time with another one (the student confirms it).
  const canPropose = r.kind === 'viewing' && r.apiStatus === 'proposed' && r.proposedByMe === false && typeof r.listingApiId === 'number';
  const closeViewing = (as: 'completed' | 'no_show') => confirm({
    title: as === 'completed' ? t('Mark this viewing as done?', 'تعلّم المعاينة إنها تمت؟') : t('Mark that the student didn’t come?', 'تعلّم إن الطالب محضرش؟'),
    body: t('The viewing will be closed. This can’t be undone.', 'المعاينة هتتقفل. مينفعش ترجّعها.'),
    label: as === 'completed' ? t('Viewing done', 'المعاينة تمت') : t('Didn’t come', 'محضرش'), danger: as === 'no_show',
    onOk: () => {
      const n = Number(r.id.slice(2));
      close();
      actions.remote<unknown>(as === 'completed' ? completeLandlordAppointment(n) : noShowLandlordAppointment(n)).then(
        () => toast(as === 'completed' ? t('Viewing marked as done', 'المعاينة اتعلّمت إنها تمت') : t('Viewing marked as no-show', 'المعاينة اتعلّمت إن الطالب محضرش'), 'check'),
        (e) => toast(errMsg(e, t('Could not update the viewing', 'مقدرناش نحدّث المعاينة')), 'alert'),
      );
    },
  });
  const phone = canSeePhone(db, r);
  const msg = lt(r.message);
  const reason = typeof r.rejectionReason === 'string' ? r.rejectionReason : '';
  const rows: [string, ReactNode][] = [
    [r.kind === 'viewing' ? t('Preferred viewing date', 'موعد المعاينة') : t('Preferred move-in date', 'تاريخ السكن'),
      fmt.fdate(r.preferredDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + (r.preferredTime ? ' · ' + r.preferredTime : '')],
    ...(r.kind === 'booking' ? [[t('Duration', 'المدة'), t(`${r.durationMonths} months`, `${num(r.durationMonths ?? 0)} شهور`)] as [string, ReactNode]] : []),
    [t('Occupants', 'عدد الأفراد'), num(r.occupants)],
    [t('Submitted', 'اتبعت'), fmt.fdate(r.submittedAt)],
    [t('Phone', 'الموبايل'), phone && s ? <span dir="ltr">{s.phone}</span> : <span className="muted-s"><Icon name="lock" size="xs" /> {t('Shown after you accept', 'بيظهر بعد القبول')}</span>],
    ...(reason ? [[t('Rejection reason', 'سبب الرفض'), reason] as [string, ReactNode]] : []),
  ];
  const saveNote = () => { actions.mutate((d) => { d.requests.find((x) => x.id === id)!.ownerNote = note; }); toast(t('Kept on this screen — it’s sent to the student with your decision', 'متسابة على الشاشة دي — بتتبعت للطالب مع قرارك'), 'info'); };
  return (
    <Overlay kind="drawer" onClose={close} title={`${lt(REQUEST_KIND[r.kind])} · ${r.id}`}
      body={<>
        <div className="row" style={{ ['--gap' as string]: '14px', marginBottom: 16 }}>
          <Avatar initials={s?.initials ?? '?'} size={56} i={avIndex(s?.id ?? '')} />
          <div><b style={{ fontSize: 17, color: 'var(--cedar)' }}>{lt(s?.name)}</b><div className="muted-s">{s ? `${lt(UNIVERSITY[s.university])} · ${lt(s.faculty)}` : ''}</div></div>
        </div>
        <div className="row wrap" style={{ ['--gap' as string]: '6px', marginBottom: 16 }}>
          <Pill tone={r.kind === 'viewing' ? 'info' : 'warning'} dot={false}>{lt(REQUEST_KIND[r.kind])}</Pill>
          <StatusPill map={REQUEST_STATUS} k={r.status} />
        </div>
        <OwnerPropCell p={p} sub={spaceLabel(i, api, r)} />
        <dl className="kv" style={{ marginTop: 14 }}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {msg && <div className="notice cedar" style={{ marginTop: 14 }}><Icon name="chat" /><span>“{msg}”</span></div>}
        {isConfirmedViewing && !canClose && <div className="notice" style={{ marginTop: 14 }}><Icon name="info" /><span>{t('After the viewing time you can mark it as done or that the student didn’t come.', 'بعد ميعاد المعاينة تقدر تعلّمها إنها تمت أو إن الطالب محضرش.')}</span></div>}
        {waitingForStudent && <div className="notice" style={{ marginTop: 14 }}><Icon name="info" /><span>{t('You proposed this viewing time — waiting for the student to confirm it.', 'إنت اللي اقترحت ميعاد المعاينة — مستنيين الطالب يأكده.')}</span></div>}
        <div className="field" style={{ marginTop: 16 }}>
          {/* D62: the backend stores this as the student-visible response note. */}
          <label className="label" htmlFor="ownerNote">{t('Note to the student (they will see it)', 'ملاحظة للطالب (هيشوفها)')}</label>
          <textarea className="textarea" id="ownerNote" style={{ minHeight: 80 }} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="ownerNoteHint" />
          <small id="ownerNoteHint" className="muted-s">{r.kind === 'booking'
            ? t('Sent to the student with your Accept or Reject.', 'بتتبعت للطالب مع القبول أو الرفض.')
            : t('Sent to the student only if you decline the viewing.', 'بتتبعت للطالب بس لو رفضت المعاينة.')}</small>
        </div>
        {r.status === 'accepted' && r.kind === 'booking' && (
          <div className="notice" style={{ marginTop: 14 }}><Icon name="info" />
            <span>{t('Accepted — this is not yet a rental. After you and the student sign the agreement, record it in Rentals.', 'اتقبل — لسه مش إيجار. بعد ما تمضوا العقد سجّله في الإيجارات.')}<br />
              <button type="button" className="link" style={{ marginTop: 6 }} onClick={() => open({ k: 'newRental', reqId: r.id })}><Icon name="doc" size="xs" />{t('Record rental after signing', 'سجّل الإيجار بعد الإمضاء')}</button>
            </span>
          </div>
        )}
      </>}
      foot={<>
        {isOpen && <>
          {!waitingForStudent && <button type="button" className="btn btn-cedar" onClick={() => reqStatus(r, 'accepted', note)}><Icon name="check" size="sm" />{t('Accept', 'قبول')}</button>}
          {r.status === 'new' && <button type="button" className="btn btn-outline" onClick={() => reqStatus(r, 'under_review', note)}><Icon name="eye" size="sm" />{t('Mark under review', 'قيد المراجعة')}</button>}
          <button type="button" className="btn btn-danger" onClick={() => reqStatus(r, 'rejected', note)}><Icon name="close" size="sm" />{t('Reject', 'رفض')}</button>
        </>}
        {canClose && <>
          <button type="button" className="btn btn-cedar" onClick={() => closeViewing('completed')}><Icon name="check" size="sm" />{t('Viewing done', 'المعاينة تمت')}</button>
          <button type="button" className="btn btn-outline" onClick={() => closeViewing('no_show')}><Icon name="close" size="sm" />{t('Student didn’t come', 'الطالب محضرش')}</button>
        </>}
        {canPropose && <button type="button" className="btn btn-outline" onClick={() => open({ k: 'propose', id: r.id })}><Icon name="calendar" size="sm" />{t('Suggest another time', 'اقترح ميعاد تاني')}</button>}
        {canCancel && <button type="button" className="btn btn-danger" onClick={cancelReq}><Icon name="close" size="sm" />{r.kind === 'booking' ? t('Cancel booking', 'الغي الحجز') : t('Cancel viewing', 'الغي المعاينة')}</button>}
        {s && <button type="button" className="btn btn-ghost" onClick={() => open({ k: 'contact', sid: s.id, reqId: r.id })}><Icon name="phone" size="sm" />{t('Contact student', 'كلّم الطالب')}</button>}
        <button type="button" className="btn btn-ghost" onClick={saveNote}><Icon name="save" size="sm" />{t('Save note', 'احفظ الملاحظة')}</button>
      </>} />
  );
}

/* ---------- propose another viewing time (matrix 5.11, `POST /landlord/appointments`) ---------- */
function ProposeViewingModal({ id, close }: { id: string; close: () => void }) {
  const { t } = useI18n();
  const { db, actions } = useOwner();
  const { toast } = useApp();
  const r = db.requests.find((x) => x.id === id);
  const [f, setF] = useState({ date: '', start: '', end: '', note: '', declineOriginal: true });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (!r || typeof r.listingApiId !== 'number') return null;
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setErr({}); };
  const save = () => {
    const e: Record<string, string> = {};
    const startsAt = f.date && f.start ? new Date(`${f.date}T${f.start}`) : null;
    const endsAt = f.date && f.end ? new Date(`${f.date}T${f.end}`) : null;
    if (!f.date) e.date = t('Required.', 'مطلوب.');
    if (!f.start) e.start = t('Required.', 'مطلوب.');
    else if (startsAt && startsAt.getTime() <= Date.now()) e.start = t('Choose a time in the future.', 'اختار ميعاد جاي.');
    if (!f.end) e.end = t('Required.', 'مطلوب.');
    else if (startsAt && endsAt && endsAt <= startsAt) e.end = t('End must be after the start.', 'النهاية لازم تبقى بعد البداية.');
    setErr(e);
    if (Object.keys(e).length || !startsAt || !endsAt) return;
    const original = Number(r.id.slice(2));
    const who = typeof r.bookingApiId === 'number' ? { booking_id: r.bookingApiId } : { tenant_id: r.tenantApiId as number };
    setBusy(true);
    proposeLandlordAppointment({ listing_id: r.listingApiId as number, ...who, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), ...(f.note.trim() ? { note: f.note.trim() } : {}) })
      .then(async () => {
        if (f.declineOriginal) {
          try { await cancelLandlordAppointment(original, f.note.trim() || undefined); }
          catch (x) { toast(errMsg(x, t('New time sent, but the original request could not be declined', 'الميعاد الجديد اتبعت، بس مقدرناش نرفض الطلب الأصلي')), 'alert'); }
        }
        close();
        toast(t('New time sent — waiting for the student to confirm', 'الميعاد الجديد اتبعت — مستنيين الطالب يأكده'), 'calendar');
        void actions.reload();
      }, (x) => {
        setBusy(false);
        if (x instanceof ApiError && Object.keys(x.errors).length) {
          const fe = { start: x.field('starts_at') ?? '', end: x.field('ends_at') ?? '', note: x.field('note') ?? '' };
          setErr({ ...fe, form: fe.start || fe.end || fe.note ? '' : x.field() ?? x.message });
        } else setErr({ form: errMsg(x, t('Could not send the new time', 'مقدرناش نبعت الميعاد الجديد')) });
      });
  };
  return (
    <Overlay onClose={close} title={t('Suggest another viewing time', 'اقترح ميعاد معاينة تاني')} sub={t('The student must confirm the new time.', 'الطالب لازم يأكد الميعاد الجديد.')}
      body={<form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field className="full" label={t('Date', 'اليوم')} htmlFor="pv-date" req error={err.date}>
          <input className="input" id="pv-date" type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label={t('From', 'من')} htmlFor="pv-start" req error={err.start}>
          <input className="input" id="pv-start" type="time" value={f.start} onChange={(e) => set({ start: e.target.value })} />
        </Field>
        <Field label={t('To', 'لحد')} htmlFor="pv-end" req error={err.end}>
          <input className="input" id="pv-end" type="time" value={f.end} onChange={(e) => set({ end: e.target.value })} />
        </Field>
        <Field className="full" label={t('Note to the student (optional)', 'ملاحظة للطالب (اختياري)')} htmlFor="pv-note" error={err.note}>
          <textarea className="textarea" id="pv-note" maxLength={500} style={{ minHeight: 70 }} value={f.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <label className="full row" style={{ ['--gap' as string]: '8px' }}>
          <input type="checkbox" checked={f.declineOriginal} onChange={(e) => set({ declineOriginal: e.target.checked })} />
          <span>{t('Also decline the time the student asked for', 'وارفض كمان الميعاد اللي الطالب طلبه')}</span>
        </label>
        {err.form && <p className="full err-m" role="alert">{err.form}</p>}
      </form>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-cedar ${busy ? 'is-loading' : ''}`} disabled={busy} aria-busy={busy} onClick={save}><Icon name="calendar" size="sm" />{t('Send new time', 'ابعت الميعاد')}</button>
      </>} />
  );
}

/* ---------- reject with reason (design confirmBox + optional reason) ---------- */
function RejectModal({ id, note, close }: { id: string; note?: string; close: () => void }) {
  const { t } = useI18n();
  const { db, actions } = useOwner();
  const { toast } = useApp();
  const [reason, setReason] = useState('');
  const r = db.requests.find((x) => x.id === id);
  if (!r) return null;
  const ok = () => {
    actions.mutate((d, { logAct }) => {
      const x = d.requests.find((q) => q.id === id)!;
      if (note !== undefined) x.ownerNote = note;
      x.status = 'rejected'; x.respondedAt = OWNER_TODAY;
      if (reason.trim()) x.rejectionReason = reason.trim();
      const st = d.students.find((s) => s.id === x.studentId);
      logAct('request', `Request rejected — ${st?.name.en ?? x.id}`, `الطلب اترفض — ${st?.name.ar ?? x.id}`);
    });
    const call = requestCall(id, 'rejected', reason.trim() || note);
    close();
    const done = () => toast(t('Request rejected', 'الطلب اترفض'), 'close');
    if (call) actions.remote(call).then(done, (e) => toast(errMsg(e, t('Could not reject the request', 'مقدرناش نرفض الطلب')), 'alert'));
    else done();
  };
  return (
    <Overlay size="sm" onClose={close} title={t('Reject this request?', 'ترفض الطلب؟')}
      body={<>
        <p className="muted" style={{ fontSize: 15 }}>{t('The student will be notified that you can’t accommodate this request.', 'الطالب هيتبلغ إنك مش هتقدر تلبي الطلب.')}</p>
        <Field label={t('Reason (optional — shared with the student)', 'السبب (اختياري — هيوصل للطالب)')} htmlFor="rejReason">
          <textarea className="textarea" id="rejReason" style={{ minHeight: 80 }} value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder={t('e.g. The room is no longer available on these dates.', 'مثلاً: الأوضة مش متاحة في المواعيد دي.')} />
        </Field>
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className="btn btn-danger" onClick={ok}>{t('Reject', 'رفض')}</button>
      </>} />
  );
}

/* ---------- contact student (D65: owners cannot open conversations, so this shows contact details only) ---------- */
function ContactModal({ sid, reqId, close }: { sid: string; reqId?: string; close: () => void }) {
  const { t, lt } = useI18n();
  const { db, api } = useOwner();
  const s = api.stu(sid);
  if (!s) return null;
  const r = reqId ? db.requests.find((x) => x.id === reqId) : undefined;
  const phone = r ? canSeePhone(db, r) : true;
  return (
    <Overlay onClose={close} title={t('Contact ', 'تواصل مع ') + lt(s.name)}
      body={<>
        <div className="notice"><Icon name="info" /><span>{t('In-app messages are started by students from your listing — owners can’t start a conversation. Use the phone number to reach the student.', 'الرسايل جوه التطبيق بيبدأها الطلاب من إعلانك — المالك مينفعش يبدأ محادثة. استخدم رقم الموبايل عشان توصل للطالب.')}</span></div>
        <p style={{ marginTop: 14 }}><Icon name="phone" size="xs" /> {phone && s.phone ? <a dir="ltr" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a> : <span className="muted-s">{phone ? t('No phone number on file.', 'مفيش رقم موبايل متسجل.') : t('Phone number is shared after you accept the request.', 'الرقم بيظهر بعد ما تقبل الطلب.')}</span>}</p>
      </>}
      foot={<button type="button" className="btn btn-ghost" onClick={close}>{t('Close', 'إغلاق')}</button>} />
  );
}

/* ---------- tenant drawer (design viewTenant) ---------- */
function TenantDrawer({ id, open, close }: { id: string; open: Open; close: () => void }) {
  const { t, lt, money } = useI18n();
  const { db, api, fmt } = useOwner();
  const r = db.rentals.find((x) => x.id === id);
  const s = r && api.stu(r.studentId);
  if (!r || !s) return null;
  const history = db.rentals.filter((x) => x.studentId === s.id);
  const pays = db.payments.filter((p) => p.rentalId === id).sort((a, b) => b.period.localeCompare(a.period));
  return (
    <Overlay kind="drawer" onClose={close} title={lt(s.name)}
      body={<>
        <div className="row" style={{ ['--gap' as string]: '14px', marginBottom: 14 }}>
          <Avatar initials={s.initials} size={56} i={avIndex(s.id)} />
          <div><div className="muted-s">{lt(UNIVERSITY[s.university])} · {lt(s.faculty)}</div><div dir="ltr" style={{ textAlign: 'start', fontWeight: 600, marginTop: 2 }}>{s.phone}</div></div>
        </div>
        <h3 className="h4" style={{ margin: '8px 0' }}>{t('Current rental', 'الإيجار الحالي')}</h3>
        <RentalKV r={r} />
        <h3 className="h4" style={{ margin: '20px 0 8px' }}>{t('Payments', 'المدفوعات')}</h3>
        {pays.length ? pays.slice(0, 6).map((p) => (
          <div key={p.id} className="row between" style={dashed}>
            <span>{fmt.fmonth(p.period)}</span>
            <span className="row" style={{ ['--gap' as string]: '8px' }}><b className="num">{money(p.amountPaid)}</b><StatusPill map={PAYMENT_STATUS} k={p.status} /></span>
          </div>
        )) : <p className="muted-s">—</p>}
        <h3 className="h4" style={{ margin: '20px 0 8px' }}>{t('Rental history', 'سجل الإيجار')}</h3>
        {history.map((h) => (
          <div key={h.id} className="row between" style={{ ...dashed, ['--gap' as string]: '10px' }}>
            <span><b style={{ fontWeight: 600, color: 'var(--cedar)' }}>{lt(api.prop(h.propertyId)?.name)}</b><br /><small className="muted-s">{fmt.fdate(h.startDate)} → {fmt.fdate(h.endDate)}</small></span>
            <StatusPill map={RENTAL_STATUS} k={h.status} />
          </div>
        ))}
      </>}
      foot={<>
        <button type="button" className="btn btn-primary" onClick={() => open({ k: 'contact', sid: s.id })}><Icon name="phone" size="sm" />{t('Contact', 'تواصل')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => open({ k: 'rental', id })}><Icon name="doc" size="sm" />{t('Open rental', 'افتح الإيجار')}</button>
      </>} />
  );
}

/* ---------- rental drawer + edit (design viewRental + ACT.saveRental) ---------- */
function RentalDrawer({ id, open, close }: { id: string; open: Open; close: () => void }) {
  const { t, lt } = useI18n();
  const { db, api, actions } = useOwner();
  const { toast } = useApp();
  const [loading, run] = useFakeLoad();
  const r = db.rentals.find((x) => x.id === id);
  const [f, setF] = useState({ endDate: r?.endDate ?? '', monthlyRent: String(r?.monthlyRent ?? ''), status: r?.status ?? 'active', notes: r?.notes ?? '', reason: 'owner_cancelled' });
  if (!r) return null;
  const s = api.stu(r.studentId);
  const editable = ['upcoming', 'active'].includes(r.status);
  const save = () => {
    if (!f.endDate || f.endDate <= r.startDate) { toast(t('End date must be after the start date', 'تاريخ النهاية لازم بعد البداية'), 'alert'); return; }
    if (!(+f.monthlyRent > 0)) { toast(t('Enter the monthly rent.', 'اكتب الإيجار الشهري.'), 'alert'); return; }
    run(() => {
      actions.mutate((d) => {
        const x = d.rentals.find((q) => q.id === id)!;
        Object.assign(x, { endDate: f.endDate, monthlyRent: +f.monthlyRent, status: f.status as OwnerRental['status'], notes: f.notes });
        const bd = x.bedId ? d.beds.find((b) => b.id === x.bedId) : undefined;
        if (bd) bd.status = f.status === 'active' ? 'occupied' : f.status === 'upcoming' ? 'reserved' : 'available';
      });
      // The API supports ending or cancelling a rental; dates/rent/notes are fixed once the rental exists.
      const call = f.status !== r.status && f.status === 'completed' ? endRental(Number(id))
        : f.status !== r.status && f.status === 'cancelled' ? cancelLandlordRental(Number(id), f.reason, f.notes.trim() || undefined) : null;
      if (call) actions.remote(call).catch((e) => toast(errMsg(e, t('Could not update the rental', 'مقدرناش نحدّث الإيجار')), 'alert'));
      else actions.reload();
      close();
      toast(call ? t('Rental updated', 'الإيجار اتحدث') : t('Only ending or cancelling a rental is saved', 'إنهاء أو إلغاء الإيجار بس هو اللي بيتحفظ'), call ? 'check' : 'info');
    });
  };
  return (
    <Overlay kind="drawer" onClose={close} title={`${t('Rental', 'إيجار')} · ${r.id}`}
      body={<>
        {s ? <PersonCell p={s} sub={lt(UNIVERSITY[s.university])} /> : '—'}
        <div style={{ height: 14 }} />
        <RentalKV r={r} />
        {/^\d+$/.test(id) && <RentalContracts role="landlord" rentalId={Number(id)} bare />}
        {editable ? <>
          <h3 className="h4" style={{ margin: '20px 0 10px' }}>{t('Update rental', 'تحديث الإيجار')}</h3>
          <div className="fg">
            <Field label={t('End date', 'تاريخ النهاية')} htmlFor="reEnd"><input id="reEnd" className="input" type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
            <Field label={t('Monthly rent', 'الإيجار الشهري')} htmlFor="reRent"><input id="reRent" className="input" type="number" min={0} value={f.monthlyRent} onChange={(e) => setF({ ...f, monthlyRent: e.target.value })} /></Field>
            <Field label={t('Status', 'الحالة')} htmlFor="reStatus">
              <select id="reStatus" className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as OwnerRental['status'] })}>
                {Object.keys(RENTAL_STATUS).map((k) => <option key={k} value={k}>{lt(RENTAL_STATUS[k].label)}</option>)}
              </select>
            </Field>
            {f.status === 'cancelled' && f.status !== r.status && (
              <Field label={t('Cancellation reason', 'سبب الإلغاء')} htmlFor="reReason" req>
                <select id="reReason" className="select" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  {Object.entries(RENTAL_CANCEL_REASON).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
                </select>
              </Field>
            )}
            <Field label={f.status === 'cancelled' && f.status !== r.status ? t('Note to the student (optional)', 'ملاحظة للطالب (اختياري)') : t('Notes', 'ملاحظات')} htmlFor="reNotes"><input id="reNotes" className="input" maxLength={500} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          </div>
        </> : <p className="muted-s" style={{ marginTop: 14 }}><Icon name="lock" size="xs" /> {t('Completed and cancelled rentals are read-only.', 'الإيجارات المنتهية والملغية للقراءة بس.')}</p>}
      </>}
      foot={editable ? <>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={save}><Icon name="save" size="sm" />{t('Save changes', 'احفظ')}</button>
        {db.payments.some((x) => x.rentalId === id && x.apiStatus === 'pending_confirmation') && (
          <button type="button" className="btn btn-ghost" onClick={() => open({ k: 'payment', rentalId: id })}><Icon name="wallet" size="sm" />{t('Review reported payment', 'راجع الدفعة المتبلّغ عنها')}</button>
        )}
      </> : undefined} />
  );
}

/* ---------- record a new rental (design newRentalModal + saveNewRental) ---------- */
function NewRentalModal({ reqId, close }: { reqId?: string; close: () => void }) {
  const { t, lt } = useI18n();
  const { db, api, actions, p } = useOwner();
  const { toast } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [saving, setSaving] = useState(false);
  // accepted booking requests not yet turned into a rental (optional link)
  const linkable = db.requests.filter((x) => x.kind === 'booking' && x.status === 'accepted' && (x.id === reqId || !db.rentals.some((rt) => rt.sourceRequestId === x.id)));
  const fromReq = (id?: string) => {
    const r = id ? db.requests.find((x) => x.id === id) : undefined;
    const b = r?.bedId ? api.bed(r.bedId) : undefined;
    return { req: r?.id ?? '', studentId: r?.studentId ?? '', bedId: r?.bedId ?? '', startDate: r ? r.preferredDate : '2026-12-01',
      monthlyRent: b ? String(b.monthlyPrice) : '', deposit: b ? String(b.monthlyPrice) : '' };
  };
  const [f, setF] = useState({ ...fromReq(reqId), endDate: '2027-06-30', signed: false });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setErr((e) => { const n = { ...e }; Object.keys(patch).forEach((k) => delete n[k]); return n; }); };
  const linkedReq = f.req ? db.requests.find((x) => x.id === f.req) : undefined;
  const freeBeds = db.beds.filter((b) => b.status === 'available' || (linkedReq && b.id === linkedReq.bedId));

  const save = () => {
    if (saving) return;
    const e: Record<string, string> = {};
    if (!f.studentId) e.studentId = t('Choose the student.', 'اختار الطالب.');
    if (!f.bedId) e.bedId = t('Choose the bed.', 'اختار السرير.');
    if (!f.startDate) e.startDate = t('Required.', 'مطلوب.');
    if (!f.endDate || f.endDate <= f.startDate) e.endDate = t('End date must be after the start date.', 'تاريخ النهاية لازم يبقى بعد البداية.');
    if (!f.signed) e.signed = t('A rental can only be recorded after the agreement is signed.', 'الإيجار بيتسجل بس بعد إمضاء العقد.');
    setErr(e);
    const first = Object.keys(e)[0];
    if (first) { const el = document.getElementById('nr-' + first); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => el?.focus({ preventScroll: true }), 300); return; }
    // A rental is created from an accepted booking (`POST /landlord/bookings/{id}/complete`).
    if (!f.req || !f.req.startsWith('b-')) { toast(t('Link the accepted booking request — rentals are created from bookings.', 'اربط طلب الحجز المقبول — الإيجار بيتعمل من الحجز.'), 'alert'); return; }
    // No optimistic rental (Stage B G4): the API takes the bed, rent and deposit from the booking's listing,
    // so the screen waits for the real rental and then reloads the portal data.
    const linked = db.requests.find((x) => x.id === f.req);
    setSaving(true);
    actions.remote(completeBooking(Number(f.req.slice(2)), { start_date: f.startDate, end_date: f.endDate, occupants_count: linked?.occupants })).then(() => {
      setSaving(false);
      close();
      if (!pathname?.endsWith('/rentals')) router.push(p('rentals'));
      toast(t('Rental recorded', 'الإيجار اتسجل'));
    }, (e) => {
      setSaving(false);
      toast(errMsg(e, t('Could not record the rental', 'مقدرناش نسجل الإيجار')), 'alert');
    });
  };

  return (
    <Overlay size="lg" onClose={close} title={t('Record a rental', 'تسجيل إيجار')} sub={t('Only after the rental agreement has been signed by both sides.', 'بس بعد ما الطرفين يمضوا عقد الإيجار.')}
      body={<form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
        {linkable.length > 0 && (
          <Field className="full" label={t('From accepted request (optional)', 'من طلب مقبول (اختياري)')} htmlFor="nr-req"
            hint={t('Accepting a booking doesn’t create a rental — linking it here keeps the history together.', 'قبول الحجز مش بيعمل إيجار — ربطه هنا بيحفظ السجل مع بعض.')}>
            <select id="nr-req" className="select" value={f.req} onChange={(e) => set({ ...fromReq(e.target.value || undefined) })}>
              <option value="">{t('No linked request', 'من غير طلب')}</option>
              {linkable.map((x) => <option key={x.id} value={x.id}>{x.id} · {lt(api.stu(x.studentId)?.name)} — {lt(api.prop(x.propertyId)?.name)}</option>)}
            </select>
          </Field>
        )}
        <Field label={t('Tenant (student)', 'الساكن (الطالب)')} htmlFor="nr-studentId" req error={err.studentId}>
          <select id="nr-studentId" className="select" value={f.studentId} onChange={(e) => set({ studentId: e.target.value })}>
            <option value="">{t('Select student', 'اختار الطالب')}</option>
            {db.students.map((s) => <option key={s.id} value={s.id}>{lt(s.name)}</option>)}
          </select>
        </Field>
        <Field label={t('Bed', 'السرير')} htmlFor="nr-bedId" req error={err.bedId} hint={t('Only available beds are listed.', 'السراير المتاحة بس.')}>
          <select id="nr-bedId" className="select" value={f.bedId} onChange={(e) => {
            const b = api.bed(e.target.value);
            set({ bedId: e.target.value, ...(b && !f.monthlyRent ? { monthlyRent: String(b.monthlyPrice) } : {}) });
          }}>
            <option value="">{t('Select property · room · bed', 'اختار العقار · الأوضة · السرير')}</option>
            {db.properties.filter((x) => x.status !== 'archived').map((x) => {
              const bs = freeBeds.filter((b) => b.propertyId === x.id);
              return bs.length ? (
                <optgroup key={x.id} label={lt(x.name)}>
                  {bs.map((b) => <option key={b.id} value={b.id}>{lt(api.room(b.roomId)?.name)} · {t('Bed', 'سرير')} {b.label}</option>)}
                </optgroup>
              ) : null;
            })}
          </select>
        </Field>
        <Field label={t('Start date', 'تاريخ البداية')} htmlFor="nr-startDate" req error={err.startDate}>
          <input id="nr-startDate" className="input" type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} />
        </Field>
        <Field label={t('End date', 'تاريخ النهاية')} htmlFor="nr-endDate" req error={err.endDate}>
          <input id="nr-endDate" className="input" type="date" value={f.endDate} onChange={(e) => set({ endDate: e.target.value })} />
        </Field>
        <Field label={t('Monthly rent (EGP)', 'الإيجار الشهري (ج.م)')} htmlFor="nr-monthlyRent" hint={t('Taken from the listing price when the rental is created.', 'بيتاخد من سعر الإعلان لما الإيجار يتسجل.')}>
          <input id="nr-monthlyRent" className="input" type="number" readOnly value={f.monthlyRent} />
        </Field>
        <Field label={t('Deposit (EGP)', 'التأمين (ج.م)')} htmlFor="nr-deposit" hint={t('Taken from the listing deposit when the rental is created.', 'بيتاخد من تأمين الإعلان لما الإيجار يتسجل.')}>
          <input id="nr-deposit" className="input" type="number" readOnly value={f.deposit} />
        </Field>
        <div className={`full ${err.signed ? 'field has-err' : ''}`}>
          <label className="check"><input id="nr-signed" type="checkbox" checked={f.signed} onChange={(e) => set({ signed: e.target.checked })} />
            {t('I confirm the rental agreement has been signed by me and the student.', 'أأكد إن عقد الإيجار اتمضى مني ومن الطالب.')}</label>
          {err.signed && <span className="err-m" role="alert">{err.signed}</span>}
        </div>
        <button type="submit" hidden />
      </form>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${saving ? 'is-loading' : ''}`} disabled={saving} onClick={save}><Icon name="doc" size="sm" />{t('Record rental', 'سجّل الإيجار')}</button>
      </>} />
  );
}

/* ---------- review a payment the student reported (D61: the student reports, the owner confirms or rejects) ---------- */
function PaymentModal({ rentalId, period, close }: { rentalId?: string; period?: string; close: () => void }) {
  const i = useI18n();
  const { t, lt, money } = i;
  const { db, api, actions, fmt } = useOwner();
  const { toast } = useApp();
  const [busy, setBusy] = useState<'' | 'confirm' | 'reject'>('');
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  // Only a payment in `pending_confirmation` can be confirmed or rejected (`POST /landlord/rent-payments/{id}/confirm|reject`).
  const reported = db.payments.filter((x) => x.apiStatus === 'pending_confirmation' && (!rentalId || x.rentalId === rentalId) && (!period || x.period === period));
  const [pickId, setPickId] = useState(reported[0]?.id ?? '');
  const x = reported.find((y) => y.id === pickId) ?? reported[0];
  const r = x ? db.rentals.find((y) => y.id === x.rentalId) : undefined;

  const confirm = () => {
    if (!x || busy) return;
    setBusy('confirm');
    actions.remote(confirmPayment(Number(x.id))).then(
      () => { close(); toast(t('Payment confirmed · Paid', 'الدفعة اتأكدت · مدفوع')); },
      (e) => { setBusy(''); toast(errMsg(e, t('Could not confirm the payment', 'مقدرناش نأكد الدفعة')), 'alert'); },
    );
  };
  const reject = () => {
    if (!x || busy) return;
    const v = note.trim();
    if (!v) { setErr(t('Tell the student why — they will see this note.', 'قول للطالب السبب — هيشوف الملاحظة دي.')); document.getElementById('py-note')?.focus(); return; }
    setBusy('reject');
    actions.remote(rejectPaymentReport(Number(x.id), v)).then(
      () => { close(); toast(t('Report rejected — the payment is due again', 'البلاغ اترفض — الدفعة رجعت مستحقة'), 'close'); },
      (e) => { setBusy(''); toast(errMsg(e, t('Could not reject the report', 'مقدرناش نرفض البلاغ')), 'alert'); },
    );
  };

  return (
    <Overlay onClose={close} title={t('Review reported payment', 'مراجعة دفعة متبلّغ عنها')}
      sub={t('The student reported paying you directly. Confirm it if you received the money, or reject it with a reason. MAKANZA doesn’t process rent.', 'الطالب بلّغ إنه دفعلك مباشرة. أكدها لو استلمت الفلوس، أو ارفضها مع السبب. مكانزا مش بتحصّل الإيجار.')}
      body={x && r ? <div className="fg">
        {reported.length > 1 && (
          <Field className="full" label={t('Reported payment', 'الدفعة المتبلّغ عنها')} htmlFor="py-pick">
            <select id="py-pick" className="select" value={x.id} onChange={(e) => { setPickId(e.target.value); setErr(''); }}>
              {reported.map((y) => <option key={y.id} value={y.id}>{lt(api.stu(y.studentId)?.name)} — {fmt.fmonth(y.period)} · {money(y.amountDue)}</option>)}
            </select>
          </Field>
        )}
        <div className="full">
          <dl className="kv">{([
            [t('Student', 'الطالب'), lt(api.stu(x.studentId)?.name) || '—'],
            [t('Property · space', 'العقار · المكان'), `${lt(api.prop(x.propertyId)?.name)} · ${spaceLabel(i, api, r)}`],
            [t('Period', 'الفترة'), fmt.fmonth(x.period)],
            [t('Amount', 'المبلغ'), money(x.amountDue)],
            [t('Paid on (reported)', 'تاريخ الدفع (حسب البلاغ)'), x.paidDate ? fmt.fdate(x.paidDate) : '—'],
            [t('Method', 'الطريقة'), x.method ? lt(PAYMENT_METHOD[x.method]) || x.method : '—'],
            [t('Notes', 'ملاحظات'), x.notes ?? '—'],
          ] as [string, ReactNode][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
        {rejecting && (
          <Field className="full" label={t('Reason for rejecting (the student will see it)', 'سبب الرفض (الطالب هيشوفه)')} htmlFor="py-note" req error={err}>
            <textarea id="py-note" className="textarea" rows={3} maxLength={500} value={note} onChange={(e) => { setNote(e.target.value); setErr(''); }} />
          </Field>
        )}
      </div> : <p className="muted-s">{t('There is no reported payment to review here. Students report the rent they paid you; you then confirm or reject it.', 'مفيش دفعة متبلّغ عنها للمراجعة هنا. الطلاب بيبلّغوا بالإيجار اللي دفعوه ليك، وإنت بتأكده أو ترفضه.')}</p>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Close', 'إغلاق')}</button>
        {x && (rejecting
          ? <button type="button" className={`btn btn-outline ${busy === 'reject' ? 'is-loading' : ''}`} disabled={!!busy} onClick={reject}><Icon name="close" size="sm" />{t('Reject report', 'ارفض البلاغ')}</button>
          : <button type="button" className="btn btn-outline" disabled={!!busy} onClick={() => setRejecting(true)}><Icon name="close" size="sm" />{t('Reject…', 'رفض…')}</button>)}
        {x && <button type="button" className={`btn btn-primary ${busy === 'confirm' ? 'is-loading' : ''}`} disabled={!!busy} onClick={confirm}><Icon name="check" size="sm" />{t('Confirm received', 'أكد الاستلام')}</button>}
      </>} />
  );
}

/* ---------- adjust a due payment's schedule (5.22 · `PATCH /landlord/rent-payments/{id}`; the API allows it only while `due`) ---------- */
const AMOUNT_RE = /^\d{1,11}(\.\d{1,3})?$/;
function EditPaymentModal({ id, close }: { id: string; close: () => void }) {
  const i = useI18n();
  const { t, lt, money } = i;
  const { db, api, actions, fmt } = useOwner();
  const { toast } = useApp();
  const x = db.payments.find((y) => y.id === id);
  // For `due` rows `notes` is the API `note` as-is (see lib/owner/sync.ts).
  const [f, setF] = useState({ due: x?.dueDate ?? '', amount: x ? String(x.amountDue) : '', note: x?.notes ?? '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setErr({}); };
  const editable = x?.apiStatus === 'due';

  const save = () => {
    if (!x || !editable || busy) return;
    const e: Record<string, string> = {};
    const amount = f.amount.trim();
    if (!f.due) e.due = t('Required.', 'مطلوب.');
    if (!amount) e.amount = t('Required.', 'مطلوب.');
    else if (!AMOUNT_RE.test(amount)) e.amount = t('Enter a number with up to 3 decimals.', 'اكتب رقم بحد أقصى ٣ أرقام عشرية.');
    else if (Number(amount) <= 0) e.amount = t('The amount must be more than zero.', 'المبلغ لازم يكون أكبر من صفر.');
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    actions.remote(updatePaymentSchedule(Number(x.id), { due_date: f.due, amount, note: f.note.trim() || null })).then(
      () => { close(); toast(t('Payment schedule updated', 'ميعاد الدفعة اتعدّل'), 'check'); },
      (y) => {
        setBusy(false);
        if (y instanceof ApiError) {
          const fe = { due: y.field('due_date') ?? '', amount: y.field('amount') ?? '', note: y.field('note') ?? '' };
          const anyField = fe.due || fe.amount || fe.note;
          setErr({ ...fe, form: anyField ? '' : `${y.message}${y.code ? ` (${y.code})` : ''}` });
        } else setErr({ form: t('Could not update the payment', 'مقدرناش نعدّل الدفعة') });
      },
    );
  };

  return (
    <Overlay onClose={close} title={t('Edit payment schedule', 'تعديل ميعاد الدفعة')}
      sub={t('You can change the due date, amount or note while the payment is still due. The student sees the new schedule.', 'تقدر تغيّر تاريخ الاستحقاق أو المبلغ أو الملاحظة طول ما الدفعة لسه مستحقة. الطالب هيشوف الميعاد الجديد.')}
      body={x ? <form className="fg" onSubmit={(ev) => { ev.preventDefault(); save(); }}>
        <div className="full">
          <dl className="kv">{([
            [t('Student', 'الطالب'), lt(api.stu(x.studentId)?.name) || '—'],
            [t('Property', 'العقار'), lt(api.prop(x.propertyId)?.name) || '—'],
            [t('Period', 'الفترة'), fmt.fmonth(x.period)],
            [t('Current amount', 'المبلغ الحالي'), money(x.amountDue)],
          ] as [string, ReactNode][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
        {editable ? <>
          <Field label={t('Due date', 'تاريخ الاستحقاق')} htmlFor="pe-due" req error={err.due}>
            <input className="input" id="pe-due" type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} />
          </Field>
          <Field label={t('Amount', 'المبلغ')} htmlFor="pe-amount" req error={err.amount}>
            <input className="input" id="pe-amount" inputMode="decimal" dir="ltr" value={f.amount} onChange={(e) => set({ amount: e.target.value })} />
          </Field>
          <Field className="full" label={t('Note (optional — the student will see it)', 'ملاحظة (اختياري — الطالب هيشوفها)')} htmlFor="pe-note" error={err.note}>
            <textarea className="textarea" id="pe-note" rows={3} maxLength={500} value={f.note} onChange={(e) => set({ note: e.target.value })} />
          </Field>
        </> : <p className="full muted-s">{t('Only a payment that is still due can be edited.', 'مينفعش تعدّل غير دفعة لسه مستحقة.')}</p>}
        {err.form && <p className="full err-m" role="alert">{err.form}</p>}
      </form> : <p className="muted-s">{t('This payment is no longer available.', 'الدفعة دي مبقتش موجودة.')}</p>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>
        {x && editable && <button type="button" className={`btn btn-cedar ${busy ? 'is-loading' : ''}`} disabled={busy} aria-busy={busy} onClick={save}><Icon name="check" size="sm" />{t('Save changes', 'احفظ التعديلات')}</button>}
      </>} />
  );
}
