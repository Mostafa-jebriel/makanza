'use client';

/* ==========================================================
   Owner operations overlays (design B2 p-ops.js viewReq / contactStudent / viewTenant /
   viewRental / newRentalModal / paymentModal + main.js ACT handlers).
   Each page calls useOps() and renders `ops.node`; the overlays read live data from the
   owner store, so they update after every actions.mutate().
   ========================================================== */
import { useCallback, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BED_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, REQUEST_KIND, REQUEST_STATUS, RENTAL_STATUS, UNIVERSITY } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import type { OwnerRental, OwnerRequest, PaymentRecord } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Avatar, DemoTag, Field, Overlay, PersonCell, Pill, StatusPill, avIndex, useFakeLoad } from '@/components/portal/ui';
import { useOwner } from '../OwnerPortal';
import { OPEN_REQ, OwnerPropCell, RentalKV, THIS_MONTH, canSeePhone } from './shared';

export type OpsOv =
  | { k: 'req'; id: string }
  | { k: 'reject'; id: string; note?: string }
  | { k: 'contact'; sid: string; reqId?: string }
  | { k: 'tenant'; id: string }
  | { k: 'rental'; id: string }
  | { k: 'newRental'; reqId?: string }
  | { k: 'payment'; rentalId?: string; period?: string };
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
    close();
    const msgs: Record<string, string> = {
      accepted: r.kind === 'viewing' ? t('Viewing accepted — the student will be notified (demo)', 'المعاينة اتقبلت — الطالب هيتبلغ (تجريبي)') : t('Booking accepted in principle — record the rental after signing', 'الحجز اتقبل مبدئياً — سجّل الإيجار بعد الإمضاء'),
      rejected: t('Request rejected', 'الطلب اترفض'), under_review: t('Marked as under review', 'بقى قيد المراجعة'),
    };
    toast(msgs[v] || t('Updated', 'اتحدث'), v === 'rejected' ? 'close' : 'check');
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
  const { db, api, fmt, actions } = useOwner();
  const { toast } = useApp();
  const reqStatus = useReqStatus(open, close);
  const r = db.requests.find((x) => x.id === id);
  const [note, setNote] = useState(r?.ownerNote ?? '');
  if (!r) return null;
  const s = api.stu(r.studentId), p = api.prop(r.propertyId), isOpen = OPEN_REQ.includes(r.status);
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
  const saveNote = () => { actions.mutate((d) => { d.requests.find((x) => x.id === id)!.ownerNote = note; }); toast(t('Note saved', 'الملاحظة اتحفظت')); };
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
        <div className="field" style={{ marginTop: 16 }}>
          <label className="label" htmlFor="ownerNote">{t('Private note (only you see this)', 'ملاحظة خاصة (إنت بس اللي بتشوفها)')}</label>
          <textarea className="textarea" id="ownerNote" style={{ minHeight: 80 }} value={note} onChange={(e) => setNote(e.target.value)} />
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
          <button type="button" className="btn btn-cedar" onClick={() => reqStatus(r, 'accepted', note)}><Icon name="check" size="sm" />{t('Accept', 'قبول')}</button>
          {r.status === 'new' && <button type="button" className="btn btn-outline" onClick={() => reqStatus(r, 'under_review', note)}><Icon name="eye" size="sm" />{t('Mark under review', 'قيد المراجعة')}</button>}
          <button type="button" className="btn btn-danger" onClick={() => reqStatus(r, 'rejected', note)}><Icon name="close" size="sm" />{t('Reject', 'رفض')}</button>
        </>}
        {s && <button type="button" className="btn btn-ghost" onClick={() => open({ k: 'contact', sid: s.id, reqId: r.id })}><Icon name="chat" size="sm" />{t('Contact student', 'كلّم الطالب')}</button>}
        <button type="button" className="btn btn-ghost" onClick={saveNote}><Icon name="save" size="sm" />{t('Save note', 'احفظ الملاحظة')}</button>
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
    close();
    toast(t('Request rejected', 'الطلب اترفض'), 'close');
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

/* ---------- contact student (design contactStudent + quickMsg + sendMsg) ---------- */
function ContactModal({ sid, reqId, close }: { sid: string; reqId?: string; close: () => void }) {
  const { t, lt } = useI18n();
  const { db, api } = useOwner();
  const { toast } = useApp();
  const [text, setText] = useState('');
  const [loading, run] = useFakeLoad();
  const s = api.stu(sid);
  if (!s) return null;
  const r = reqId ? db.requests.find((x) => x.id === reqId) : undefined;
  const phone = r ? canSeePhone(db, r) : true;
  const quick = [t('The place is still available.', 'المكان لسه متاح.'), t('Can you come on Saturday at 4 pm?', 'ينفع تيجي السبت الساعة ٤؟'), t('Please bring your university ID.', 'هات كارنيه الجامعة معاك.')];
  const send = () => {
    if (!text.trim()) { document.getElementById('msgText')?.focus(); toast(t('Write a message first', 'اكتب رسالة الأول'), 'alert'); return; }
    run(() => { close(); toast(t('Message sent through MAKANZA (demo)', 'الرسالة اتبعتت من خلال مكانزا (تجريبي)'), 'send'); });
  };
  return (
    <Overlay onClose={close} title={t('Message ', 'رسالة لـ') + lt(s.name)} sub={t('Messages are sent through MAKANZA.', 'الرسايل بتتبعت من خلال مكانزا.')}
      body={<>
        <div className="field"><label className="label" htmlFor="msgText">{t('Message', 'الرسالة')}</label>
          <textarea className="textarea" id="msgText" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Hi, thanks for your request…', 'أهلاً، شكراً على طلبك…')} /></div>
        <div className="row wrap" style={{ ['--gap' as string]: '6px', marginTop: 10 }}>
          {quick.map((q) => <button key={q} type="button" className="chip chip-sm" onClick={() => { setText((v) => (v ? v + ' ' : '') + q); document.getElementById('msgText')?.focus(); }}>{q}</button>)}
        </div>
        <p className="muted-s" style={{ marginTop: 14 }}><Icon name="phone" size="xs" /> {phone ? <span dir="ltr">{s.phone}</span> : t('Phone number is shared after you accept the request.', 'الرقم بيظهر بعد ما تقبل الطلب.')}</p>
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={send}><Icon name="send" size="sm" />{t('Send', 'ابعت')}</button>
      </>} />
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
        <h3 className="h4" style={{ margin: '20px 0 8px' }}>{t('Payments', 'المدفوعات')} <DemoTag /></h3>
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
        <button type="button" className="btn btn-primary" onClick={() => open({ k: 'contact', sid: s.id })}><Icon name="chat" size="sm" />{t('Contact', 'تواصل')}</button>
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
  const [f, setF] = useState({ endDate: r?.endDate ?? '', monthlyRent: String(r?.monthlyRent ?? ''), status: r?.status ?? 'active', notes: r?.notes ?? '' });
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
      close();
      toast(t('Rental updated', 'الإيجار اتحدث'));
    });
  };
  return (
    <Overlay kind="drawer" onClose={close} title={`${t('Rental', 'إيجار')} · ${r.id}`}
      body={<>
        {s ? <PersonCell p={s} sub={lt(UNIVERSITY[s.university])} /> : '—'}
        <div style={{ height: 14 }} />
        <RentalKV r={r} />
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
            <Field label={t('Notes', 'ملاحظات')} htmlFor="reNotes"><input id="reNotes" className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          </div>
        </> : <p className="muted-s" style={{ marginTop: 14 }}><Icon name="lock" size="xs" /> {t('Completed and cancelled rentals are read-only.', 'الإيجارات المنتهية والملغية للقراءة بس.')}</p>}
      </>}
      foot={editable ? <>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={save}><Icon name="save" size="sm" />{t('Save changes', 'احفظ')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => open({ k: 'payment', rentalId: id })}><Icon name="wallet" size="sm" />{t('Record payment', 'تسجيل دفعة')}</button>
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
  const [loading, run] = useFakeLoad();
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
    const e: Record<string, string> = {};
    if (!f.studentId) e.studentId = t('Choose the student.', 'اختار الطالب.');
    if (!f.bedId) e.bedId = t('Choose the bed.', 'اختار السرير.');
    if (!f.startDate) e.startDate = t('Required.', 'مطلوب.');
    if (!f.endDate || f.endDate <= f.startDate) e.endDate = t('End date must be after the start date.', 'تاريخ النهاية لازم يبقى بعد البداية.');
    if (!(+f.monthlyRent > 0)) e.monthlyRent = t('Enter the monthly rent.', 'اكتب الإيجار الشهري.');
    if (!f.signed) e.signed = t('A rental can only be recorded after the agreement is signed.', 'الإيجار بيتسجل بس بعد إمضاء العقد.');
    setErr(e);
    const first = Object.keys(e)[0];
    if (first) { const el = document.getElementById('nr-' + first); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => el?.focus({ preventScroll: true }), 300); return; }
    run(() => {
      const status: OwnerRental['status'] = f.startDate <= OWNER_TODAY ? 'active' : 'upcoming';
      const bedStatus = status === 'active' ? 'occupied' : 'reserved';
      actions.mutate((d, { uid, logAct }) => {
        const b = d.beds.find((x) => x.id === f.bedId)!;
        const st = d.students.find((x) => x.id === f.studentId);
        d.rentals.unshift({ id: uid('rent'), ownerId: d.owner.id, propertyId: b.propertyId, roomId: b.roomId, bedId: b.id, studentId: f.studentId,
          sourceRequestId: f.req || undefined, startDate: f.startDate, endDate: f.endDate, monthlyRent: +f.monthlyRent, deposit: +f.deposit || 0,
          status, agreementSigned: true, createdAt: OWNER_TODAY });
        b.status = bedStatus;
        logAct('rental', `Rental recorded for ${st?.name.en ?? ''}`, `إيجار اتسجل لـ${st?.name.ar ?? ''}`);
      });
      close();
      if (!pathname?.endsWith('/rentals')) router.push(p('rentals'));
      toast(t('Rental recorded — bed marked as ', 'الإيجار اتسجل — السرير بقى ') + lt(BED_STATUS[bedStatus].label));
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
        <Field label={t('Monthly rent (EGP)', 'الإيجار الشهري (ج.م)')} htmlFor="nr-monthlyRent" req error={err.monthlyRent}>
          <input id="nr-monthlyRent" className="input" type="number" min={0} value={f.monthlyRent} onChange={(e) => set({ monthlyRent: e.target.value })} />
        </Field>
        <Field label={t('Deposit (EGP)', 'التأمين (ج.م)')} htmlFor="nr-deposit">
          <input id="nr-deposit" className="input" type="number" min={0} value={f.deposit} onChange={(e) => set({ deposit: e.target.value })} />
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
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={save}><Icon name="doc" size="sm" />{t('Record rental', 'سجّل الإيجار')}</button>
      </>} />
  );
}

/* ---------- record a payment (design paymentModal + savePayment) ---------- */
function PaymentModal({ rentalId, period, close }: { rentalId?: string; period?: string; close: () => void }) {
  const i = useI18n();
  const { t, lt, money } = i;
  const { db, api, actions } = useOwner();
  const { toast } = useApp();
  const [loading, run] = useFakeLoad();
  const rs = db.rentals.filter((r) => ['active', 'upcoming'].includes(r.status));
  const r0 = rentalId ? db.rentals.find((r) => r.id === rentalId) : rs[0];
  const options = r0 && !rs.includes(r0) ? [r0, ...rs] : rs;
  const existing = (rid: string, per: string): PaymentRecord | undefined => db.payments.find((x) => x.rentalId === rid && x.period === per);
  const defAmount = (rid: string, per: string) => {
    const ex = existing(rid, per), r = db.rentals.find((x) => x.id === rid);
    return ex ? String(ex.amountDue - ex.amountPaid) : r ? String(r.monthlyRent) : '';
  };
  const per0 = period || THIS_MONTH;
  const [f, setF] = useState({ rentalId: r0?.id ?? '', period: per0, amount: r0 ? defAmount(r0.id, per0) : '', paidDate: OWNER_TODAY, method: 'cash', notes: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setErr((e) => { const n = { ...e }; Object.keys(patch).forEach((k) => delete n[k]); return n; }); };
  const ex = f.rentalId && f.period ? existing(f.rentalId, f.period) : undefined;

  const save = () => {
    const e: Record<string, string> = {};
    if (!f.rentalId) e.rentalId = t('Choose a rental.', 'اختار إيجار.');
    if (!(+f.amount > 0)) e.amount = t('Enter an amount greater than 0.', 'اكتب مبلغ أكبر من صفر.');
    if (!f.period) e.period = t('Required.', 'مطلوب.');
    if (!f.paidDate) e.paidDate = t('Required.', 'مطلوب.');
    setErr(e);
    const first = Object.keys(e)[0];
    if (first) { document.getElementById('py-' + first)?.focus(); return; }
    run(() => {
      const status = actions.mutate((d, { uid, logAct }) => {
        const r = d.rentals.find((x) => x.id === f.rentalId)!;
        let pr = d.payments.find((x) => x.rentalId === r.id && x.period === f.period);
        if (pr) pr.amountPaid = Math.min(pr.amountDue, pr.amountPaid + +f.amount);
        else {
          pr = { id: uid('pay'), ownerId: d.owner.id, rentalId: r.id, studentId: r.studentId, propertyId: r.propertyId, amountDue: r.monthlyRent,
            amountPaid: Math.min(+f.amount, r.monthlyRent), dueDate: f.period + '-01', period: f.period, status: 'pending', isDemo: true };
          d.payments.unshift(pr);
        }
        pr.status = pr.amountPaid >= pr.amountDue ? 'paid' : 'partially_paid';
        pr.paidDate = f.paidDate; pr.method = f.method;
        if (f.notes) pr.notes = f.notes;
        logAct('payment', `Payment recorded — EGP ${f.amount}`, `دفعة اتسجلت — ${i.num(+f.amount)} ج.م`);
        return pr.status;
      });
      close();
      toast(t('Payment recorded · ', 'الدفعة اتسجلت · ') + lt(PAYMENT_STATUS[status].label));
    });
  };

  return (
    <Overlay onClose={close} title={t('Record a payment', 'تسجيل دفعة')} sub={t('A manual record of rent the tenant paid you. Not processed by MAKANZA.', 'تسجيل يدوي لإيجار دفعه الساكن ليك. مكانزا مش بتعالجه.')}
      body={<form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field className="full" label={t('Rental', 'الإيجار')} htmlFor="py-rentalId" error={err.rentalId}
          hint={options.length ? undefined : t('Record a rental first — payments belong to a rental.', 'سجّل إيجار الأول — الدفعات بتتسجل على إيجار.')}>
          <select id="py-rentalId" className="select" value={f.rentalId} onChange={(e) => set({ rentalId: e.target.value, amount: defAmount(e.target.value, f.period) })}>
            {!options.length && <option value="">—</option>}
            {options.map((r) => <option key={r.id} value={r.id}>{lt(api.stu(r.studentId)?.name)} — {lt(api.prop(r.propertyId)?.name)} ({spaceLabel(i, api, r)})</option>)}
          </select>
        </Field>
        <Field label={t('Period', 'الفترة')} htmlFor="py-period" req error={err.period}>
          <input id="py-period" className="input" type="month" value={f.period} onChange={(e) => set({ period: e.target.value, amount: f.rentalId ? defAmount(f.rentalId, e.target.value) : f.amount })} />
        </Field>
        <Field label={t('Amount paid (EGP)', 'المبلغ المدفوع (ج.م)')} htmlFor="py-amount" req error={err.amount}
          hint={ex ? t(`Remaining for this month: ${money(ex.amountDue - ex.amountPaid)}`, `الباقي للشهر ده: ${money(ex.amountDue - ex.amountPaid)}`) : undefined}>
          <input id="py-amount" className="input" type="number" min={1} value={f.amount} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field label={t('Payment date', 'تاريخ الدفع')} htmlFor="py-paidDate" req error={err.paidDate}>
          <input id="py-paidDate" className="input" type="date" value={f.paidDate} onChange={(e) => set({ paidDate: e.target.value })} />
        </Field>
        <Field label={t('Method', 'الطريقة')} htmlFor="py-method">
          <select id="py-method" className="select" value={f.method} onChange={(e) => set({ method: e.target.value })}>
            {Object.entries(PAYMENT_METHOD).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
          </select>
        </Field>
        <Field className="full" label={t('Notes', 'ملاحظات')} htmlFor="py-notes">
          <input id="py-notes" className="input" value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder={t('Optional', 'اختياري')} />
        </Field>
        <button type="submit" hidden />
      </form>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={save}><Icon name="save" size="sm" />{t('Save record', 'احفظ السجل')}</button>
      </>} />
  );
}
