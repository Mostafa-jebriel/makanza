'use client';

/* Request / rental drawers (design a-props.js reqDrawer + rentalDrawer, a-main.js reqOpen / addNote / reqCancel / rentalOpen).
   Rendered locally (not via the shell's openOverlay) because they read live data and hold form state. */
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { L } from '@/lib/i18n';
import { PTYPE, UNIVERSITY } from '@/lib/admin/data';
import { addD, diffD } from '@/lib/admin/dates';
import { COM_ST } from '@/lib/admin/labels';
import type { AdminDB, Request } from '@/lib/admin/types';
import { AREA, OWNER_TYPE, PAYMENT_STATUS, RENTAL_STATUS, REQUEST_KIND, REQUEST_STATUS } from '@/lib/portal/labels';
import { Icon, type IconName } from '@/components/Icon';
import { Field, Overlay, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { KV, UserLink } from '../ui';
import { APropCell, ReasonModal } from './common';

export const rentalOfReq = (db: AdminDB, r: Pick<Request, 'id'>) => db.rentals.find((x) => x.requestId === r.id);

type Open = { kind: 'req' | 'rental' | 'reqCancel'; id: string } | null;

/** `{ openReq, openRental, node }` — render `node` once in the page. */
export function useRecordDrawers() {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const openReq = (id: string) => setOpen({ kind: 'req', id });
  const openRental = (id: string) => setOpen({ kind: 'rental', id });
  const node: ReactNode = !open ? null
    : open.kind === 'req' ? <ReqDrawer key={'q' + open.id} id={open.id} onClose={close} onRental={openRental} onCancel={(id) => setOpen({ kind: 'reqCancel', id })} />
      : open.kind === 'rental' ? <RentalDrawer key={'r' + open.id} id={open.id} onClose={close} onReq={openReq} />
        : <ReqCancel id={open.id} onClose={close} />;
  return { openReq, openRental, node };
}

function ReqDrawer({ id, onClose, onRental, onCancel }: { id: string; onClose: () => void; onRental: (id: string) => void; onCancel: (id: string) => void }) {
  const i18n = useI18n();
  const { t, lt } = i18n;
  const { db, api, p, fmt, can, actions, toastMsg } = useAdmin();
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const r = db.requests.find((x) => x.id === id);
  if (!r) return null;
  const s = api.stu(r.studentId), pr = api.prop(r.propertyId), o = api.own(r.ownerId), x = rentalOfReq(db, r);
  const d0 = r.at.slice(0, 10);
  const hist: [string, string, IconName][] = [
    [r.at, t('Request sent by student', 'الطالب بعت الطلب'), 'send'],
    ...(r.status !== 'new' ? [[addD(d0, 1) + 'T10:00:00', t('Owner opened the request', 'المالك فتح الطلب'), 'eye'] as [string, string, IconName]] : []),
    ...(['accepted', 'rejected'].includes(r.status) ? [[addD(d0, 2) + 'T12:00:00', r.status === 'accepted' ? t('Owner accepted', 'المالك قبل') : t('Owner declined', 'المالك رفض'), r.status === 'accepted' ? 'check' : 'close'] as [string, string, IconName]] : []),
    ...(r.status === 'cancelled' ? [[addD(d0, 2) + 'T12:00:00', t('Cancelled by student', 'الطالب لغاه'), 'close'] as [string, string, IconName]] : []),
    ...(r.status === 'expired' ? [[addD(d0, 14) + 'T00:00:00', t('Expired without a rental record', 'انتهى من غير عقد'), 'clock'] as [string, string, IconName]] : []),
    ...(x ? [[x.recordedAt + 'T15:00:00', t(`Rental record ${x.ref} created by owner`, `المالك سجّل العقد ${x.ref}`), 'doc'] as [string, string, IconName]] : []),
  ];
  const addNote = () => {
    const v = text.trim();
    if (v.length < 3) { setErr(t('Write a note first.', 'اكتب الملاحظة الأول.')); return; }
    actions.mutate((d, { log }) => {
      const q = d.requests.find((y) => y.id === id); if (!q) return;
      q.adminNotes.push({ by: d.admins[0].id, at: '2026-11-28T11:30:00', text: v });
      log('add_note', L('Added note to request', 'ضاف ملاحظة لطلب'), q.id);
    });
    setText(''); setErr(null);
    toastMsg(t('Note added (internal)', 'الملاحظة اتضافت (داخلية)'));
  };
  const canCancel = ['new', 'under_review'].includes(r.status) && can('requests');
  return (
    <Overlay kind="drawer" onClose={onClose} title={`${lt(REQUEST_KIND[r.kind])} · ${r.id}`}
      body={<>
        <div className="dw-sec"><StatusPill map={REQUEST_STATUS} k={r.status} /> <span className="muted-s">{lt(REQUEST_KIND[r.kind])} · {fmt.fdate(d0)}</span></div>
        {r.kind === 'viewing'
          ? <div className="rule-b sm"><Icon name="info" size="sm" /><span>{t('Viewing request — this never creates a rental.', 'طلب معاينة — عمره ما بيعمل إيجار.')}</span></div>
          : x ? <div className="rule-b sm ok"><Icon name="doc" size="sm" /><span>{t('A rental record exists for this booking:', 'فيه عقد إيجار للحجز ده:')} <button type="button" className="link" onClick={() => onRental(x.id)}>{x.ref}</button></span></div>
            : r.status === 'accepted' ? <div className="rule-b sm warn"><Icon name="clock" size="sm" /><span>{t('Accepted, but no rental record yet — not counted as a rental.', 'اتقبل بس لسه مفيش عقد — مش محسوب إيجار.')}</span></div> : null}
        <div className="dw-grid">
          <div><small>{t('Student', 'الطالب')}</small><UserLink u={s} sub={s ? lt(UNIVERSITY[s.university]) : ''} /></div>
          <div><small>{t('Owner', 'المالك')}</small><UserLink u={o} sub={o ? lt(OWNER_TYPE[o.type]) : ''} /></div>
        </div>
        {pr && <Link href={p('properties/' + pr.id)} className="dw-prop" onClick={onClose}><APropCell p={pr} sub={`${lt(PTYPE[pr.type])} · ${lt(AREA[pr.area])}`} /></Link>}
        <KV rows={[
          [t('Request ID', 'رقم الطلب'), <code key="c">{r.id}</code>],
          r.viewingDate ? [t('Preferred viewing', 'ميعاد المعاينة'), fmt.fdate(r.viewingDate)] : null,
          [t('Student message', 'رسالة الطالب'), `“${lt(r.note)}”`],
        ]} />
        <h3 className="h-s">{t('History', 'السجل')}</h3>
        <ol className="vt">{hist.map(([d, tx, ic], k) => <li key={k}><span className="vt-ic"><Icon name={ic} size="xs" /></span><b>{tx}</b><small>{fmt.fdate(d.slice(0, 10))}</small></li>)}</ol>
        <h3 className="h-s">{t('Admin notes', 'ملاحظات الأدمن')} <small className="muted-s">({t('internal', 'داخلية')})</small></h3>
        <div id="notes" aria-live="polite">
          {r.adminNotes.length ? r.adminNotes.map((n, k) => <div key={k} className="note-i"><b>{lt(api.adm(n.by)?.name)}</b><small>{fmt.rel(n.at)}</small><p>{n.text}</p></div>)
            : <p className="muted-s">{t('No notes yet.', 'مفيش ملاحظات.')}</p>}
        </div>
        <Field error={err}>
          <textarea className="textarea" id="noteText" aria-label={t('Add an internal note…', 'اكتب ملاحظة داخلية…')} placeholder={t('Add an internal note…', 'اكتب ملاحظة داخلية…')}
            value={text} onChange={(e) => { setText(e.target.value); if (err) setErr(null); }} aria-invalid={!!err} />
        </Field>
      </>}
      foot={<>
        {canCancel && <button type="button" className="btn btn-ghost" onClick={() => onCancel(r.id)}>{t('Cancel as admin', 'الغيه كأدمن')}</button>}
        <button type="button" className="btn btn-primary" onClick={addNote}><Icon name="plus" size="sm" />{t('Add note', 'ضيف ملاحظة')}</button>
      </>} />
  );
}

function ReqCancel({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  const { actions, toastMsg } = useAdmin();
  return (
    <ReasonModal onClose={onClose} title={t('Cancel this request as admin?', 'تلغي الطلب ده كأدمن؟')}
      intro={<p className="muted">{t('Use for spam or duplicate requests. The student and owner are notified (demo).', 'استخدمها للطلبات السبام أو المكررة. الطالب والمالك هيتبلّغوا (تجريبي).')}</p>}
      label={t('Reason', 'السبب')} okLabel={t('Cancel request', 'الغي الطلب')}
      onOk={(v) => {
        actions.mutate((d, { log }) => {
          const r = d.requests.find((x) => x.id === id); if (!r) return;
          r.status = 'cancelled';
          r.adminNotes.push({ by: d.admins[0].id, at: '2026-11-28T11:30:00', text: t('Cancelled by admin: ', 'اتلغى بواسطة الأدمن: ') + v });
          log('cancel_request', L('Cancelled request', 'لغى طلب'), r.id);
        });
        onClose(); toastMsg(t('Request cancelled', 'الطلب اتلغى'), 'close');
      }} />
  );
}

function RentalDrawer({ id, onClose, onReq }: { id: string; onClose: () => void; onReq: (id: string) => void }) {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, p, fmt, canFinance } = useAdmin();
  const r = api.rental(id);
  if (!r) return null;
  const s = api.stu(r.studentId), pr = api.prop(r.propertyId), o = api.own(r.ownerId), q = db.requests.find((x) => x.id === r.requestId), fin = canFinance();
  const ps = db.rentPayments.filter((x) => x.rentalId === r.id), c = db.commissions.find((x) => x.rentalId === r.id);
  return (
    <Overlay kind="drawer" onClose={onClose} title={t('Rental record', 'عقد إيجار') + ' ' + r.ref}
      body={<>
        <div className="dw-sec"><StatusPill map={RENTAL_STATUS} k={r.status} /> <code>{r.ref}</code></div>
        <div className="dw-grid">
          <div><small>{t('Student', 'الطالب')}</small><UserLink u={s} sub={s ? lt(UNIVERSITY[s.university]) : ''} /></div>
          <div><small>{t('Owner', 'المالك')}</small><UserLink u={o} sub={o ? lt(OWNER_TYPE[o.type]) : ''} /></div>
        </div>
        {pr && <Link href={p('properties/' + pr.id)} className="dw-prop" onClick={onClose}><APropCell p={pr} sub={api.unitText(i18n, r)} /></Link>}
        <KV rows={[
          [t('Period', 'المدة'), <>{fmt.fdate(r.start)} → {fmt.fdate(r.end)} <small className="muted-s">({num(Math.round(diffD(r.start, r.end) / 30.4))} {t('months', 'شهور')})</small></>],
          fin ? [t('Monthly rent', 'الإيجار الشهري'), money(r.rent)] : null,
          fin ? [t('Deposit', 'التأمين'), money(r.deposit)] : null,
          [t('Recorded by owner', 'المالك سجّله'), fmt.fdate(r.recordedAt)],
          [t('Source request', 'الطلب الأصلي'), q ? <button type="button" className="link" onClick={() => onReq(q.id)}>{q.id}</button> : '—'],
          r.cancelReason ? [t('Cancellation', 'الإلغاء'), lt(r.cancelReason)] : null,
        ]} />
        {fin ? <>
          <h3 className="h-s">{t('Rent records (student → owner)', 'سجلات الإيجار (طالب ← مالك)')}</h3>
          <p className="muted-s" style={{ marginTop: -6 }}>{t('Owner’s money — not MAKANZA revenue', 'فلوس المالك — مش إيرادات مكانزا')}</p>
          <div className="pay-strip">
            {ps.length ? ps.map((x) => <span key={x.id} className={`ps-m ps-${x.status}`} title={`${fmt.fmonth(x.period)} · ${lt(PAYMENT_STATUS[x.status].label)}`}>{fmt.fdate(x.period + '-01', { month: 'short' })}</span>)
              : <span className="muted-s">{t('No payments due yet.', 'مفيش دفعات مستحقة لسه.')}</span>}
          </div>
          <h3 className="h-s">{t('MAKANZA commission', 'عمولة مكانزا')}</h3>
          {c ? <KV rows={[
            [t('Record', 'السجل'), <><code>{c.ref}</code> <StatusPill map={COM_ST} k={c.status} /></>],
            [t('Amount', 'المبلغ'), <>{money(c.amount)} <small className="muted-s">({fmt.pct(c.rate)} {t('of first month', 'من أول شهر')} · {t('demo model', 'نموذج تجريبي')})</small></>],
            [t('Due', 'الاستحقاق'), fmt.fdate(c.due)],
            c.collectedAt ? [t('Collected', 'اتحصّلت'), fmt.fdate(c.collectedAt)] : null,
          ]} /> : '—'}
        </> : <div className="rule-b sm"><Icon name="lock" size="sm" /><span>{t('Financial details are visible to Finance and Founder roles only.', 'التفاصيل المالية ظاهرة لأدوار الماليات والمؤسس بس.')}</span></div>}
      </>}
      foot={<>
        <Link className="btn btn-ghost" href={p('properties/' + r.propertyId)} onClick={onClose}>{t('Open property', 'افتح العقار')}</Link>
        <Link className="btn btn-outline" href={p('students/' + r.studentId)}>{t('Open student', 'افتح الطالب')}</Link>
      </>} />
  );
}
