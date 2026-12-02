'use client';

/* ==========================================================
   Money helpers for Payments / Revenue / Analytics (design a-money.js + money ACT handlers in a-main.js).
   Three money concepts are never mixed:
   A) rent student → owner (owner's money, recorded by owners) — never MAKANZA revenue
   B) MAKANZA commissions (platform revenue only when collected)
   C) other platform records (refunds, adjustments, expenses — proposed only; no payment gateway)
   ========================================================== */
import Link from 'next/link';
import { useCallback, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Overlay, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { L } from '@/lib/i18n';
import { OWNER_TYPE, PAYMENT_METHOD, PAYMENT_STATUS, RENTAL_STATUS } from '@/lib/portal/labels';
import { COM_ST } from '@/lib/admin/labels';
import { PTYPE, UNIVERSITY, pimg } from '@/lib/admin/data';
import { TODAY, diffD } from '@/lib/admin/dates';
import type { Commission, Property, Rental } from '@/lib/admin/types';
import { useAdmin } from '../AdminPortal';
import { KV, UserLink } from '../ui';
import type { DataTableFilter } from '../DataTable';

/** Amounts-hidden notice for roles without finance access (design `finGuard()`). */
export function FinGuard() {
  const { t } = useI18n();
  return <div className="rule-b"><Icon name="lock" /><div>{t('Amounts are hidden for this role.', 'المبالغ مخفية للدور ده.')}</div></div>;
}

/** Area / property-type select filters (design `areaFilter()` / `typeFilter()` from a-props.js). */
export function useMoneyFilters() {
  const { t, lt } = useI18n();
  const { db } = useAdmin();
  const areaFilter = <T,>(get: (r: T) => string | undefined): DataTableFilter<T> => ({ key: 'area', label: t('Any area', 'أي منطقة'), options: db.areas.map(a => [a.id, lt(a.name)]), test: (r, v) => get(r) === v });
  const typeFilter = <T,>(get: (r: T) => string | undefined): DataTableFilter<T> => ({ key: 'type', label: t('Any type', 'أي نوع'), options: Object.entries(PTYPE).map(([k, v]) => [k, lt(v)]), test: (r, v) => get(r) === v });
  return { areaFilter, typeFilter };
}

/** Logs + toasts after a CSV export (design `dtExport()` / `exportSeries()`). */
export function useExportLog() {
  const { t, num } = useI18n();
  const { actions, toastMsg } = useAdmin();
  const tableExported = useCallback((count: number, name: string) => {
    actions.mutate((_, { log }) => log('export_report', L('Exported report', 'صدّر تقرير'), name));
    toastMsg(t(`Exported ${num(count)} rows (mock data)`, `اتصدّر ${num(count)} صف (بيانات تجريبية)`), 'download');
  }, [actions, toastMsg, t, num]);
  const chartExported = useCallback((name: string) => {
    actions.mutate((_, { log }) => log('export_report', L('Exported report', 'صدّر تقرير'), name));
    toastMsg(t('Report exported as CSV (mock data)', 'التقرير اتصدّر CSV (بيانات تجريبية)'), 'download');
  }, [actions, toastMsg, t]);
  return { tableExported, chartExported };
}

/** Property cell (design `propCell(p, sub)`). */
export function PropCellA({ p, sub }: { p?: Property | null; sub?: ReactNode }) {
  const { lt } = useI18n();
  const { db } = useAdmin();
  if (!p) return <>—</>;
  return (
    <div className="cell-prop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pimg(p)} alt="" />
      <div><b>{lt(p.name)}</b><small>{sub ?? lt(db.areas.find(a => a.id === p.area)?.name)}</small></div>
    </div>
  );
}

/** Link-styled button that opens a rental record drawer. */
export function RentalLink({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const { api } = useAdmin();
  return <button type="button" className="link" onClick={() => onOpen(id)}>{api.rental(id)?.ref ?? id}</button>;
}

type OvState =
  | { k: 'pay'; id: string }
  | { k: 'com'; id: string }
  | { k: 'rental'; id: string }
  | { k: 'collect'; id: string }
  | { k: 'waive'; id: string };

const COLLECT_METHODS = ['instapay', 'bank_transfer', 'cash', 'vodafone_cash'] as const;

/**
 * Drawers and confirmations of the money pages (design ACT.payOpen / comOpen / rentalOpen /
 * comCollect(+Ok) / comRemind / comWaive(+Ok)). Returns openers + the overlay node to render.
 */
export function useMoneyOverlays() {
  const [ov, setOv] = useState<OvState | null>(null);
  const close = useCallback(() => setOv(null), []);
  const openPay = useCallback((id: string) => setOv({ k: 'pay', id }), []);
  const openCom = useCallback((id: string) => setOv({ k: 'com', id }), []);
  const openRental = useCallback((id: string) => setOv({ k: 'rental', id }), []);
  const node = ov ? <MoneyOverlay key={ov.k + ov.id} ov={ov} set={setOv} close={close} /> : null;
  return { openPay, openCom, openRental, node };
}

function MoneyOverlay({ ov, set, close }: { ov: OvState; set: (o: OvState | null) => void; close: () => void }) {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, actions, toastMsg, fmt, p, canFinance } = useAdmin();
  const [method, setMethod] = useState<string>('instapay');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const openRental = (id: string) => set({ k: 'rental', id });
  const cancelBtn = <button type="button" className="btn btn-ghost" onClick={close}>{t('Cancel', 'إلغاء')}</button>;

  if (ov.k === 'pay') {
    const x = db.rentPayments.find(r => r.id === ov.id);
    if (!x) return null;
    return (
      <Overlay kind="drawer" onClose={close} title={x.ref} sub={t('Rent record · student → owner', 'سجل إيجار · طالب ← مالك')} body={<>
        <div className="rule-b sm"><Icon name="info" size="sm" /><span>{t('Recorded by the owner. This is the owner’s money, not MAKANZA revenue. No payment gateway is involved.', 'المالك اللي سجّله. دي فلوس المالك مش إيرادات مكانزا. مفيش بوابة دفع.')}</span></div>
        <KV rows={[
          [t('Status', 'الحالة'), <StatusPill key="s" map={PAYMENT_STATUS} k={x.status} />],
          [t('Period', 'الفترة'), fmt.fmonth(x.period)],
          [t('Amount due', 'المستحق'), money(x.amountDue)],
          [t('Amount paid', 'المدفوع'), money(x.amountPaid)],
          [t('Paid on', 'اتدفع'), x.paidAt ? fmt.fdate(x.paidAt) : '—'],
          [t('Method', 'الطريقة'), x.method ? lt(PAYMENT_METHOD[x.method]) : '—'],
          [t('Student', 'الطالب'), <UserLink key="u" u={api.stu(x.studentId)} sub="" />],
          [t('Owner', 'المالك'), <UserLink key="o" u={api.own(x.ownerId)} sub="" />],
          [t('Rental', 'الإيجار'), <RentalLink key="r" id={x.rentalId} onOpen={openRental} />],
        ]} />
      </>} />
    );
  }

  if (ov.k === 'com') {
    const c = db.commissions.find(r => r.id === ov.id);
    if (!c) return null;
    const open = c.status === 'pending' || c.status === 'overdue';
    const r = api.rental(c.rentalId);
    const remind = () => {
      actions.mutate((_, { log }) => log('commission_reminder', L('Sent commission reminder', 'بعت تذكير عمولة'), c.ref));
      const o = api.own(c.ownerId);
      toastMsg(t(`Reminder queued to ${o?.name.en ?? ''} (demo — no SMS service)`, `التذكير اتجهّز لـ ${o?.name.ar ?? ''} (تجريبي — مفيش خدمة SMS)`), 'send');
    };
    return (
      <Overlay kind="drawer" onClose={close} title={c.ref} sub={t('MAKANZA commission', 'عمولة مكانزا')} body={<>
        <KV rows={[
          [t('Status', 'الحالة'), <StatusPill key="s" map={COM_ST} k={c.status} />],
          [t('Amount', 'المبلغ'), <><b>{money(c.amount)}</b> <small className="muted-s">{fmt.pct(c.rate)} × {money(c.base)} ({t('first month', 'أول شهر')})</small></>],
          [t('Earned on', 'استُحقت'), fmt.fdate(c.accruedAt)],
          [t('Due', 'الاستحقاق'), <>{fmt.fdate(c.due)}{c.status === 'overdue' && <> <small style={{ color: 'var(--rust)' }}>· {num(diffD(c.due, TODAY))} {t('days late', 'يوم تأخير')}</small></>}</>],
          [t('Collected', 'اتحصّلت'), c.collectedAt ? `${fmt.fdate(c.collectedAt)} · ${c.method ? lt(PAYMENT_METHOD[c.method]) : '—'}` : '—'],
          [t('Owed by', 'على'), <UserLink key="o" u={api.own(c.ownerId)} sub="" />],
          [t('Rental contract', 'عقد الإيجار'), <><RentalLink id={c.rentalId} onOpen={openRental} />{r && <> · <StatusPill map={RENTAL_STATUS} k={r.status} /></>}</>],
        ]} />
        <p className="muted-s">{t('Generated from a confirmed rental record — never from a request or viewing.', 'اتعملت من عقد إيجار مؤكد — مش من طلب أو معاينة.')}</p>
      </>} foot={open ? <>
        <button type="button" className="btn btn-ghost" onClick={() => set({ k: 'waive', id: c.id })}>{t('Waive', 'اتنازل')}</button>
        <button type="button" className="btn btn-outline" onClick={remind}><Icon name="send" size="sm" />{t('Send reminder', 'ابعت تذكير')}</button>
        <button type="button" className="btn btn-primary" onClick={() => set({ k: 'collect', id: c.id })}><Icon name="check" size="sm" />{t('Mark collected', 'سجّل تحصيل')}</button>
      </> : undefined} />
    );
  }

  if (ov.k === 'collect') {
    const c = db.commissions.find(r => r.id === ov.id);
    if (!c) return null;
    const o = api.own(c.ownerId);
    const ok = () => {
      actions.mutate((d, { log }) => {
        const x = d.commissions.find(r => r.id === c.id); if (!x) return;
        x.status = 'collected'; x.collectedAt = TODAY; x.method = method as Commission['method'];
        log('mark_collected', L('Marked commission collected', 'سجّل تحصيل عمولة'), x.ref);
      });
      close(); toastMsg(t('Commission recorded as collected', 'العمولة اتسجّلت محصّلة'), 'coins');
    };
    return (
      <Overlay size="sm" onClose={close} title={t('Record commission as collected?', 'تسجّل العمولة إنها اتحصّلت؟')} body={<>
        <p className="muted">{t(`${money(c.amount)} from ${o?.name.en ?? ''} will count as MAKANZA revenue today.`, `${money(c.amount)} من ${o?.name.ar ?? ''} هتتحسب إيرادات لمكانزا النهارده.`)}</p>
        <div className="field">
          <label className="label" htmlFor="comMethod">{t('Received via', 'اتستلمت عن طريق')}</label>
          <select className="select" id="comMethod" value={method} onChange={e => setMethod(e.target.value)}>
            {COLLECT_METHODS.map(k => <option key={k} value={k}>{lt(PAYMENT_METHOD[k])}</option>)}
          </select>
        </div>
      </>} foot={<>{cancelBtn}<button type="button" className="btn btn-primary" onClick={ok}>{t('Mark collected', 'سجّل التحصيل')}</button></>} />
    );
  }

  if (ov.k === 'waive') {
    const ok = () => {
      if (reason.trim().length < 5) { setErr(t('Write a short reason (5+ characters).', 'اكتب سبب قصير (٥ حروف أو أكتر).')); return; }
      actions.mutate((d, { log }) => {
        const x = d.commissions.find(r => r.id === ov.id); if (!x) return;
        x.status = 'waived';
        log('waive_commission', L('Waived commission', 'اتنازل عن عمولة'), x.ref);
      });
      close(); toastMsg(t('Commission waived', 'اتنازلت عن العمولة'), 'close');
    };
    return (
      <Overlay size="sm" onClose={close} title={t('Waive this commission?', 'تتنازل عن العمولة دي؟')} body={<>
        <p className="muted">{t('It will never count as revenue. This is a financial change and is logged.', 'عمرها ما هتتحسب إيرادات. ده تغيير مالي وبيتسجّل.')}</p>
        <div className={`field ${err ? 'has-err' : ''}`}>
          <label className="label" htmlFor="rsn">{t('Reason', 'السبب')} <span style={{ color: 'var(--terracotta)' }}>*</span></label>
          <textarea className="textarea" id="rsn" value={reason} aria-invalid={!!err} onChange={e => { setReason(e.target.value); if (err) setErr(null); }} />
          {err && <span className="err-m" role="alert">{err}</span>}
        </div>
      </>} foot={<>{cancelBtn}<button type="button" className="btn btn-danger" onClick={ok}>{t('Waive commission', 'اتنازل')}</button></>} />
    );
  }

  // rental record drawer (design ACT.rentalOpen + rentalDrawer())
  const r = api.rental(ov.id);
  if (!r) return null;
  return (
    <Overlay kind="drawer" onClose={close} title={t('Rental record', 'عقد إيجار') + ' ' + r.ref}
      body={<RentalBody r={r} fin={canFinance()} />}
      foot={<>
        <Link className="btn btn-ghost" href={p(`properties/${r.propertyId}`)}>{t('Open property', 'افتح العقار')}</Link>
        <Link className="btn btn-outline" href={p(`students/${r.studentId}`)}>{t('Open student', 'افتح الطالب')}</Link>
      </>} />
  );
}

function RentalBody({ r, fin }: { r: Rental; fin: boolean }) {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, fmt, p } = useAdmin();
  const s = api.stu(r.studentId), pr = api.prop(r.propertyId), o = api.own(r.ownerId), q = db.requests.find(x => x.id === r.requestId);
  const ps = db.rentPayments.filter(x => x.rentalId === r.id), c = db.commissions.find(x => x.rentalId === r.id);
  return <>
    <div className="dw-sec"><StatusPill map={RENTAL_STATUS} k={r.status} /> <code>{r.ref}</code></div>
    <div className="dw-grid">
      <div><small>{t('Student', 'الطالب')}</small><UserLink u={s} sub={s ? lt(UNIVERSITY[s.university]) : ''} /></div>
      <div><small>{t('Owner', 'المالك')}</small><UserLink u={o} sub={o ? lt(OWNER_TYPE[o.type]) : ''} /></div>
    </div>
    {pr && <Link href={p(`properties/${pr.id}`)} className="dw-prop"><PropCellA p={pr} sub={api.unitText(i18n, r)} /></Link>}
    <KV rows={[
      [t('Period', 'المدة'), <>{fmt.fdate(r.start)} → {fmt.fdate(r.end)} <small className="muted-s">({num(Math.round(diffD(r.start, r.end) / 30.4))} {t('months', 'شهور')})</small></>],
      fin && [t('Monthly rent', 'الإيجار الشهري'), money(r.rent)],
      fin && [t('Deposit', 'التأمين'), money(r.deposit)],
      [t('Recorded by owner', 'المالك سجّله'), fmt.fdate(r.recordedAt)],
      [t('Source request', 'الطلب الأصلي'), q ? <Link className="link" href={p(`requests?open=${q.id}`)}>{q.id}</Link> : '—'],
      r.cancelReason && [t('Cancellation', 'الإلغاء'), lt(r.cancelReason)],
    ]} />
    {fin ? <>
      <h3 className="h-s">{t('Rent records (student → owner)', 'سجلات الإيجار (طالب ← مالك)')}</h3>
      <p className="muted-s" style={{ marginTop: -6 }}>{t('Owner’s money — not MAKANZA revenue', 'فلوس المالك — مش إيرادات مكانزا')}</p>
      <div className="pay-strip">
        {ps.length ? ps.map(x => <span key={x.id} className={`ps-m ps-${x.status}`} title={`${fmt.fmonth(x.period)} · ${lt(PAYMENT_STATUS[x.status]?.label)}`}>{fmt.fdate(x.period + '-01', { month: 'short' })}</span>)
          : <span className="muted-s">{t('No payments due yet.', 'مفيش دفعات مستحقة لسه.')}</span>}
      </div>
      <h3 className="h-s">{t('MAKANZA commission', 'عمولة مكانزا')}</h3>
      {c ? <KV rows={[
        [t('Record', 'السجل'), <><code>{c.ref}</code> <StatusPill map={COM_ST} k={c.status} /></>],
        [t('Amount', 'المبلغ'), <>{money(c.amount)} <small className="muted-s">({fmt.pct(c.rate)} {t('of first month', 'من أول شهر')} · {t('demo model', 'نموذج تجريبي')})</small></>],
        [t('Due', 'الاستحقاق'), fmt.fdate(c.due)],
        !!c.collectedAt && [t('Collected', 'اتحصّلت'), fmt.fdate(c.collectedAt)],
      ]} /> : '—'}
    </> : <div className="rule-b sm"><Icon name="lock" size="sm" /><span>{t('Financial details are visible to Finance and Founder roles only.', 'التفاصيل المالية ظاهرة لأدوار الماليات والمؤسس بس.')}</span></div>}
  </>;
}
