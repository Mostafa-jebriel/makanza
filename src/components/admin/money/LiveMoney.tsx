'use client';

/* Admin money — live (roadmap 7.3-C, matrix 5.23, 5.25, 5.27). Same money rules as the design:
   A) rent student → owner is the owner's money; B) commissions are MAKANZA revenue (collected only);
   C) refunds are records only — no payment gateway (Q19).
   API: /admin/rent-payments[/summary] (`payments.view`), …/record (`payments.record`), …/mark-platform-collected
   (`payments.record_platform`); /admin/commissions[/summary] (`commissions.view`), …/collect|waive, PATCH (`commissions.manage`);
   /admin/refunds (`refunds.view`), …/approve|reject|process (`refunds.manage`).
   Payment and commission rows carry only `rental_id`; names come from /admin/rentals when the role has `rentals.view_all`. */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  adjustCommission, adminCommissions, adminRefunds, adminRentals, adminRentPayments, collectCommission, commissionSummary,
  decideRefund, markPlatformCollected, processRefund, recordRentPayment, rentSummary, waiveCommission,
  type ApiCommission, type CommissionSummaryRow, type RentSummaryRow,
} from '@/lib/api/admin';
import type { Money } from '@/lib/api/client';
import type { ApiRental, ApiRentPayment } from '@/lib/api/portal';
import type { ApiRefund } from '@/lib/api/refunds';
import { COM_API_ST, REFUND_API_ST, RENT_API_ST } from '@/lib/admin/labels';
import { PAYMENT_METHOD } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { EmptyState, Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { C, HBars } from '../charts';
import { DataTable } from '../DataTable';
import { KV, Section } from '../ui';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff, type Live } from '../ops/live';

/** Summary rows have no id; `useLive` keys rows by id. */
const withIds = <T,>(rows: T[]) => rows.map((r, i) => ({ ...r, id: i + 1 }));
const today = () => new Date().toISOString().slice(0, 10);
const isLate = (c: ApiCommission) => c.status === 'due' && !!c.due_date && c.due_date < today();

function useFmtMoney() {
  const { num } = useI18n();
  return useCallback((m: Money | null | undefined) => (m ? `${num(Math.round(Number(m.amount)))} ${m.currency}` : '—'), [num]);
}
/** Per-currency totals as one line, e.g. "9,500 EGP · 120 USD". */
function useTotals() {
  const { num } = useI18n();
  return useCallback((rows: { currency: string; v: number }[]) => {
    const by = new Map<string, number>();
    rows.forEach((r) => by.set(r.currency, (by.get(r.currency) ?? 0) + r.v));
    return by.size ? [...by].map(([c, v]) => `${num(Math.round(v))} ${c}`).join(' · ') : '0';
  }, [num]);
}

/** Rental id → names, when the role may read rentals; otherwise rows show `#rental`. */
function useRentalNames() {
  const { has } = useStaff();
  const can = has('rentals.view_all');
  const load = useCallback(() => (can ? adminRentals() : Promise.resolve([] as ApiRental[])), [can]);
  const live = useLive<ApiRental>(load);
  return useMemo(() => new Map(live.rows.map((r) => [r.id, r])), [live.rows]);
}

function NoAccess({ title }: { title: string }) {
  const { t } = useI18n();
  return <div className="c" style={{ padding: 8 }}><EmptyState title={title} body={t('Your role can’t see these financial records.', 'دورك مايقدرش يشوف السجلات المالية دي.')} /></div>;
}

/* ================= Payments & transactions ================= */
type PayTab = 'rent' | 'com' | 'refunds';

export function LivePaymentsScreen() { return <Suspense fallback={null}><LivePayments /></Suspense>; }

function LivePayments() {
  const { t } = useI18n();
  const { has } = useStaff();
  const sp = useSearchParams();
  const router = useRouter();
  const q = sp.get('tab');
  const [tab, setTab] = useState<PayTab>(q === 'com' || q === 'refunds' ? q : 'rent');
  const totals = useTotals();
  const canRent = has('payments.view'), canCom = has('commissions.view'), canRef = has('refunds.view');
  const rs = useLive<RentSummaryRow & { id: number }>(useCallback(() => (canRent ? rentSummary().then(withIds) : Promise.resolve([])), [canRent]));
  const cs = useLive<CommissionSummaryRow & { id: number }>(useCallback(() => (canCom ? commissionSummary().then(withIds) : Promise.resolve([])), [canCom]));
  const names = useRentalNames();
  const pick = (k: PayTab) => { setTab(k); router.replace(`?tab=${k}`, { scroll: false }); };
  const card = (k: PayTab, n: string, ttl: string, sub: string, big: ReactNode, tone: string) => (
    <button type="button" className={`fx ${tab === k ? 'is-on' : ''} fx-${tone}`} aria-pressed={tab === k} onClick={() => pick(k)}>
      <span className="fx-n">{n}</span>
      <span className="fx-t"><b>{ttl}</b><small>{sub}</small></span>
      <span className="fx-v num">{big}</span>
    </button>
  );

  return <>
    <PageHead title={t('Payments & transactions', 'المدفوعات والمعاملات')}
      sub={t('Three kinds of money, kept strictly apart. No payment gateway is connected — these are records only.', 'تلات أنواع فلوس منفصلين تماماً. مفيش بوابة دفع متوصلة — دي سجلات بس.')} />
    <div className="fx3">
      {card('rent', 'A', t('Rent · student → owner', 'إيجار · طالب ← مالك'), t('Owners’ money. Not MAKANZA revenue.', 'فلوس الملاك. مش إيرادات مكانزا.'), canRent ? totals(rs.rows.map((r) => ({ currency: r.currency, v: Number(r.paid) }))) : '—', 'rent')}
      {card('com', 'B', t('MAKANZA commissions', 'عمولات مكانزا'), t('Owed to MAKANZA per rental.', 'مستحقة لمكانزا عن كل إيجار.'), canCom ? totals(cs.rows.filter((r) => r.status !== 'waived').map((r) => ({ currency: r.currency, v: Number(r.amount) }))) : '—', 'com')}
      {card('refunds', 'C', t('Refunds', 'المرتجعات'), t('Requested by students, decided by admins.', 'الطلاب بيطلبوها والأدمن بيقرر.'), '', 'other')}
    </div>
    {tab === 'rent' ? (canRent ? <RentSection summary={rs} names={names} /> : <NoAccess title={t('Rent payments', 'مدفوعات الإيجار')} />)
      : tab === 'com' ? (canCom ? <CommissionSection summary={cs} names={names} /> : <NoAccess title={t('Commissions', 'العمولات')} />)
      : (canRef ? <RefundSection /> : <NoAccess title={t('Refunds', 'المرتجعات')} />)}
  </>;
}

function RentSection({ summary, names }: { summary: Live<RentSummaryRow & { id: number }>; names: Map<number, ApiRental> }) {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const totals = useTotals(), m = useFmtMoney();
  const live = useLive<ApiRentPayment>(adminRentPayments);
  const [openId, setOpenId] = useState<number | null>(null);
  const S = summary.rows, R = live.rows;
  const who = (p: ApiRentPayment) => names.get(p.rental_id);
  const open = R.find((p) => p.id === openId);
  return <>
    <div className="stats">
      <StatCard icon="wallet" tone="t-succ" value={totals(S.map((r) => ({ currency: r.currency, v: Number(r.paid) })))} label={t('Recorded as paid', 'متسجّل مدفوع')} />
      <StatCard icon="doc" tone="t-cedar" value={totals(S.map((r) => ({ currency: r.currency, v: Number(r.outstanding) })))} label={t('Outstanding to owners', 'باقي للملاك')} />
      <StatCard icon="alert" tone="t-terra" value={totals(S.map((r) => ({ currency: r.currency, v: Number(r.overdue) })))} label={t('Overdue amount', 'المبلغ المتأخر')} />
      <StatCard icon="clock" tone="t-saff" value={num(R.filter((p) => p.status === 'overdue').length)} label={t('Overdue records', 'سجلات متأخرة')} />
    </div>
    <LiveState live={live}>
      <DataTable<ApiRentPayment>
        id="live-rent" rows={R} rowKey={(p) => String(p.id)} exportName="rent-payments"
        placeholder={t('Search student, property or ID…', 'دوّر بالطالب أو العقار أو الكود…')}
        search={(p) => `${p.id} ${p.rental_id} ${who(p)?.student?.name ?? ''} ${who(p)?.property?.title ?? ''}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(RENT_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (p: ApiRentPayment) => p.status === k }))]}
        dateFilter={{ label: t('Due', 'الاستحقاق'), get: (p) => p.due_date }}
        columns={[
          { key: 'who', header: t('Student · property', 'الطالب · العقار'), render: (p) => <span><b>{who(p)?.student?.name ?? `${t('Rental', 'إيجار')} #${p.rental_id}`}</b><small className="muted-s" style={{ display: 'block' }}>{who(p)?.property?.title ?? ''}</small></span>, sortValue: (p) => who(p)?.student?.name ?? '', csv: (p) => who(p)?.student?.name ?? p.rental_id },
          { key: 'kind', header: t('Kind', 'النوع'), render: (p) => (p.kind === 'deposit' ? t('Deposit', 'تأمين') : t('Rent', 'إيجار')), sortValue: (p) => p.kind, csv: (p) => p.kind },
          { key: 'due', header: t('Due', 'الاستحقاق'), render: (p) => fmt.fdate(p.due_date), sortValue: (p) => p.due_date, csv: (p) => p.due_date },
          { key: 'amount', header: t('Amount', 'المبلغ'), render: (p) => <span className="num">{m(p.amount)}</span>, sortValue: (p) => Number(p.amount.amount), csv: (p) => `${p.amount.amount} ${p.amount.currency}` },
          { key: 'status', header: t('Status', 'الحالة'), render: (p) => <StatusPill map={RENT_API_ST} k={p.status} />, sortValue: (p) => p.status, csv: (p) => p.status },
          { key: 'id', header: 'ID', render: (p) => <code>{p.id}</code>, sortValue: (p) => p.id, csv: (p) => p.id },
        ]}
        onRowClick={(p) => setOpenId(p.id)}
      />
    </LiveState>
    {open && <RentDrawer p={open} rental={who(open)} onClose={() => setOpenId(null)} onChanged={() => { void live.reload(); void summary.reload(); }} />}
  </>;
}

function RentDrawer({ p, rental, onClose, onChanged }: { p: ApiRentPayment; rental?: ApiRental; onClose: () => void; onChanged: () => void }) {
  const { t, lt } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const m = useFmtMoney();
  const [record, setRecord] = useState(false);
  const canRecord = has('payments.record') && (p.status === 'due' || p.status === 'overdue' || p.status === 'pending_confirmation');
  const canPlatform = has('payments.record_platform') && p.status === 'paid' && !p.collected_via_platform;
  const platform = () => confirm({
    title: t('Mark as collected via MAKANZA?', 'تعلّمه إنه اتحصّل عن طريق مكانزا؟'),
    body: t('Use this only when the money actually passed through the platform. This is recorded in the audit log.', 'استخدمه بس لو الفلوس عدّت فعلاً على المنصة. ده بيتسجّل في سجل النشاط.'),
    label: t('Mark collected', 'علّمه متحصّل'),
    onOk: async () => {
      try { await markPlatformCollected(p.id); toastMsg(t('Marked as collected via MAKANZA', 'اتعلّم إنه اتحصّل عن طريق مكانزا')); onChanged(); }
      catch (e) { toastMsg(apiErrText(e, t('Could not update the payment', 'معرفناش نحدّث الدفعة')), 'alert'); }
    },
  });
  return <>
    {!record && <Overlay kind="drawer" onClose={onClose} title={`${p.kind === 'deposit' ? t('Deposit', 'تأمين') : t('Rent payment', 'دفعة إيجار')} #${p.id}`}
      body={<>
        <div className="dw-sec"><StatusPill map={RENT_API_ST} k={p.status} /></div>
        <KV rows={[
          [t('Rental', 'الإيجار'), rental ? `#${p.rental_id} · ${rental.student?.name ?? ''} → ${rental.owner?.name ?? ''}` : `#${p.rental_id}`],
          !!rental?.property && [t('Property', 'العقار'), rental.property.title],
          [t('Amount', 'المبلغ'), m(p.amount)],
          !!p.period.start && [t('Period', 'الفترة'), `${fmt.fdate(p.period.start)} → ${p.period.end ? fmt.fdate(p.period.end) : '—'}`],
          [t('Due', 'الاستحقاق'), fmt.fdate(p.due_date)],
          !!p.paid_at && [t('Paid on', 'اتدفع يوم'), fmt.fdate(day(p.paid_at))],
          !!p.method && [t('Method', 'الطريقة'), lt(PAYMENT_METHOD[p.method]) || p.method],
          !!p.reference && [t('Reference', 'المرجع'), p.reference],
          [t('Via MAKANZA', 'عن طريق مكانزا'), p.collected_via_platform ? t('Yes', 'أيوه') : t('No', 'لأ')],
          !!p.note && [t('Note', 'ملاحظة'), `“${p.note}”`],
        ]} />
      </>}
      foot={canRecord || canPlatform ? <>
        {canPlatform && <button type="button" className="btn btn-ghost" onClick={platform}>{t('Mark collected via MAKANZA', 'علّمه متحصّل عن طريق مكانزا')}</button>}
        {canRecord && <button type="button" className="btn btn-primary" onClick={() => setRecord(true)}><Icon name="check" size="sm" />{t('Record payment', 'سجّل الدفع')}</button>}
      </> : undefined} />}
    {record && <RecordForm p={p} onClose={() => setRecord(false)} onDone={() => { toastMsg(t('Payment recorded', 'الدفع اتسجّل')); onChanged(); }} />}
  </>;
}

function RecordForm({ p, onClose, onDone }: { p: ApiRentPayment; onClose: () => void; onDone: () => void }) {
  const { t, lt } = useI18n();
  const [f, setF] = useState({ paid_at: today(), method: '', reference: '', note: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.paid_at || !f.method) { setErr(t('Choose the date and the method.', 'اختار التاريخ والطريقة.')); return; }
    setBusy(true); setErr(null);
    try {
      await recordRentPayment(p.id, { paid_at: f.paid_at, method: f.method, ...(f.reference.trim() ? { reference: f.reference.trim() } : {}), ...(f.note.trim() ? { note: f.note.trim() } : {}) });
      onDone(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not record the payment', 'معرفناش نسجّل الدفع'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay size="sm" title={t('Record this payment', 'سجّل الدفعة دي')} onClose={onClose}
      body={<div className="fg">
        <p className="muted full" style={{ fontSize: 15 }}>{t('Records that the student paid the owner. No money moves through MAKANZA.', 'بيسجّل إن الطالب دفع للمالك. مفيش فلوس بتعدّي على مكانزا.')}</p>
        <Field label={t('Paid on', 'اتدفع يوم')} htmlFor="rp-at" req><input id="rp-at" className="input" type="date" value={f.paid_at} max={today()} onChange={(e) => setF({ ...f, paid_at: e.target.value })} /></Field>
        <Field label={t('Method', 'الطريقة')} htmlFor="rp-m" req>
          <select id="rp-m" className="select" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
            <option value="">{t('Choose', 'اختار')}</option>
            {Object.entries(PAYMENT_METHOD).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
          </select>
        </Field>
        <Field label={t('Reference (optional)', 'المرجع (اختياري)')} htmlFor="rp-ref" className="full"><input id="rp-ref" className="input" maxLength={100} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field label={t('Note (optional)', 'ملاحظة (اختياري)')} htmlFor="rp-note" className="full"><textarea id="rp-note" className="textarea" maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        {err && <p role="alert" className="full" style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy} onClick={() => void save()}>{t('Record payment', 'سجّل الدفع')}</button>
      </>} />
  );
}

/* ---------- commissions (shared by Payments tab B and Revenue) ---------- */
function CommissionTable({ live, names, onOpen, tab }: { live: Live<ApiCommission>; names: Map<number, ApiRental>; onOpen: (id: number) => void; tab?: string }) {
  const { t, lt } = useI18n();
  const { fmt } = useAdmin();
  const m = useFmtMoney();
  const payer = (c: ApiCommission) => { const r = names.get(c.rental_id); return c.payer_type === 'owner' ? r?.owner?.name : r?.student?.name; };
  return (
    <LiveState live={live}>
      <DataTable<ApiCommission>
        id="live-commissions" rows={live.rows} rowKey={(c) => String(c.id)} exportName="commissions" tab={tab}
        placeholder={t('Search payer, rental or ID…', 'دوّر بالدافع أو الإيجار أو الكود…')}
        search={(c) => `${c.id} ${c.rental_id} ${payer(c) ?? ''}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          ...Object.entries(COM_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (c: ApiCommission) => c.status === k })),
          { value: 'overdue', label: t('Overdue', 'متأخرة'), test: isLate },
        ]}
        dateFilter={{ label: t('Due', 'الاستحقاق'), get: (c) => c.due_date ?? '' }}
        columns={[
          { key: 'payer', header: t('Payer', 'الدافع'), render: (c) => <span><b>{payer(c) ?? `#${c.payer_id}`}</b><small className="muted-s" style={{ display: 'block' }}>{c.payer_type === 'owner' ? t('Owner', 'مالك') : t('Student', 'طالب')} · {t('Rental', 'إيجار')} #{c.rental_id}</small></span>, sortValue: (c) => payer(c) ?? '', csv: (c) => payer(c) ?? c.payer_id },
          { key: 'amount', header: t('Amount', 'المبلغ'), render: (c) => <span className="num">{m(c.amount)}</span>, sortValue: (c) => Number(c.amount.amount), csv: (c) => `${c.amount.amount} ${c.amount.currency}` },
          { key: 'due', header: t('Due', 'الاستحقاق'), render: (c) => (c.due_date ? <span style={isLate(c) ? { color: 'var(--danger)' } : undefined}>{fmt.fdate(c.due_date)}</span> : '—'), sortValue: (c) => c.due_date ?? '', csv: (c) => c.due_date ?? '' },
          { key: 'status', header: t('Status', 'الحالة'), render: (c) => <StatusPill map={COM_API_ST} k={c.status} />, sortValue: (c) => c.status, csv: (c) => c.status },
          { key: 'id', header: 'ID', render: (c) => <code>{c.id}</code>, sortValue: (c) => c.id, csv: (c) => c.id },
        ]}
        onRowClick={(c) => onOpen(c.id)}
      />
    </LiveState>
  );
}

function CommissionSection({ summary, names }: { summary: Live<CommissionSummaryRow & { id: number }>; names: Map<number, ApiRental> }) {
  const { t, num } = useI18n();
  const totals = useTotals();
  const live = useLive<ApiCommission>(adminCommissions);
  const [openId, setOpenId] = useState<number | null>(null);
  const sum = (st: string) => totals(summary.rows.filter((r) => r.status === st).map((r) => ({ currency: r.currency, v: Number(r.amount) })));
  const open = live.rows.find((c) => c.id === openId);
  return <>
    <div className="stats">
      <StatCard icon="check" tone="t-succ" value={sum('collected')} label={t('Collected', 'المحصّل')} />
      <StatCard icon="clock" tone="t-saff" value={sum('due')} label={t('Due', 'مستحق')} />
      <StatCard icon="alert" tone="t-terra" value={num(live.rows.filter(isLate).length)} label={t('Overdue records', 'سجلات متأخرة')} />
      <StatCard icon="close" tone="t-cedar" value={sum('waived')} label={t('Waived', 'اتسامح فيه')} />
    </div>
    <CommissionTable live={live} names={names} onOpen={setOpenId} />
    {open && <CommissionDrawer c={open} rental={names.get(open.rental_id)} onClose={() => setOpenId(null)} onChanged={() => { void live.reload(); void summary.reload(); }} />}
  </>;
}

function CommissionDrawer({ c, rental, onClose, onChanged }: { c: ApiCommission; rental?: ApiRental; onClose: () => void; onChanged: () => void }) {
  const { t } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has } = useStaff();
  const m = useFmtMoney();
  const [prompt, setPrompt] = useState<'collect' | 'waive' | 'adjust' | null>(null);
  const can = has('commissions.manage') && c.status === 'due';
  const payer = c.payer_type === 'owner' ? rental?.owner?.name : rental?.student?.name;
  const done = (msg: string) => { toastMsg(msg); onChanged(); return null; };
  return <>
    {prompt == null && <Overlay kind="drawer" onClose={onClose} title={`${t('Commission', 'عمولة')} #${c.id}`}
      body={<>
        <div className="dw-sec"><StatusPill map={COM_API_ST} k={c.status} />{isLate(c) && <> <span className="badge badge-soft" style={{ color: 'var(--danger)' }}>{t('Overdue', 'متأخرة')}</span></>}</div>
        <KV rows={[
          [t('Payer', 'الدافع'), `${payer ?? `#${c.payer_id}`} · ${c.payer_type === 'owner' ? t('Owner', 'مالك') : t('Student', 'طالب')}`],
          [t('Rental', 'الإيجار'), rental?.property ? `#${c.rental_id} · ${rental.property.title}` : `#${c.rental_id}`],
          [t('Amount', 'المبلغ'), m(c.amount)],
          [t('Due', 'الاستحقاق'), c.due_date ? fmt.fdate(c.due_date) : '—'],
          !!c.collected_at && [t('Collected', 'اتحصّلت'), fmt.fdate(day(c.collected_at))],
          !!c.collection_note && [t('Collection note', 'ملاحظة التحصيل'), `“${c.collection_note}”`],
          !!c.waived_at && [t('Waived', 'اتسامح فيها'), fmt.fdate(day(c.waived_at))],
          !!c.waive_reason && [t('Waive reason', 'سبب المسامحة'), `“${c.waive_reason}”`],
        ]} />
      </>}
      foot={can ? <>
        <button type="button" className="btn btn-ghost" onClick={() => setPrompt('adjust')}>{t('Adjust amount', 'عدّل المبلغ')}</button>
        <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => setPrompt('waive')}>{t('Waive', 'سامح')}</button>
        <button type="button" className="btn btn-primary" onClick={() => setPrompt('collect')}><Icon name="check" size="sm" />{t('Mark collected', 'علّمها متحصّلة')}</button>
      </> : undefined} />}
    {prompt === 'collect' && <TextPrompt title={t('Mark this commission collected?', 'تعلّم العمولة دي متحصّلة؟')} body={t('It counts as MAKANZA revenue from now on.', 'هتتحسب من إيرادات مكانزا من دلوقتي.')}
      label={t('Note (optional)', 'ملاحظة (اختياري)')} required={false} max={500} okLabel={t('Mark collected', 'علّمها متحصّلة')} onClose={() => setPrompt(null)}
      onSubmit={async (note) => { try { await collectCommission(c.id, note || null); return done(t('Commission collected', 'العمولة اتحصّلت')); } catch (e) { return apiErrText(e, t('Could not update the commission', 'معرفناش نحدّث العمولة')); } }} />}
    {prompt === 'waive' && <TextPrompt title={t('Waive this commission?', 'تسامح في العمولة دي؟')} body={t('It will never be collected. This is recorded in the audit log.', 'مش هتتحصّل خالص. ده بيتسجّل في سجل النشاط.')}
      label={t('Reason', 'السبب')} required max={500} okLabel={t('Waive', 'سامح')} danger onClose={() => setPrompt(null)}
      onSubmit={async (reason) => { try { await waiveCommission(c.id, reason); return done(t('Commission waived', 'اتسامح في العمولة')); } catch (e) { return apiErrText(e, t('Could not update the commission', 'معرفناش نحدّث العمولة')); } }} />}
    {prompt === 'adjust' && <AdjustForm c={c} onClose={() => setPrompt(null)} onDone={() => done(t('Amount updated', 'المبلغ اتعدّل'))} />}
  </>;
}

function AdjustForm({ c, onClose, onDone }: { c: ApiCommission; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [amount, setAmount] = useState(c.amount.amount);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!/^\d{1,11}(\.\d{1,3})?$/.test(amount.trim())) { setErr(t('Enter a valid amount, e.g. 450 or 450.50.', 'اكتب مبلغ صحيح، زي 450 أو 450.50.')); return; }
    setBusy(true); setErr(null);
    try { await adjustCommission(c.id, amount.trim(), note.trim() || null); onDone(); onClose(); }
    catch (e) { setErr(apiErrText(e, t('Could not update the amount', 'معرفناش نعدّل المبلغ'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay size="sm" title={t('Adjust the commission', 'عدّل العمولة')} onClose={onClose}
      body={<div className="fg">
        <Field label={`${t('Amount', 'المبلغ')} (${c.amount.currency})`} htmlFor="ca-amt" req className="full"><input id="ca-amt" className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={t('Note (optional)', 'ملاحظة (اختياري)')} htmlFor="ca-note" className="full"><textarea id="ca-note" className="textarea" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {err && <p role="alert" className="full" style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy} onClick={() => void save()}>{t('Save', 'احفظ')}</button>
      </>} />
  );
}

/* ---------- refunds ---------- */
function RefundSection() {
  const { t, lt, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has } = useStaff();
  const m = useFmtMoney(), totals = useTotals();
  const live = useLive<ApiRefund>(adminRefunds);
  const [openId, setOpenId] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<'approve' | 'reject' | 'process' | null>(null);
  const R = live.rows, x = R.find((r) => r.id === openId);
  const can = has('refunds.manage');
  const done = (msg: string) => { toastMsg(msg); void live.reload(); return null; };
  const sumOf = (st: string) => totals(R.filter((r) => r.status === st).map((r) => ({ currency: r.amount.currency, v: Number(r.amount.amount) })));
  return <>
    <div className="stats">
      <StatCard icon="clock" tone="t-saff" value={num(R.filter((r) => r.status === 'requested').length)} label={t('Waiting for a decision', 'مستنية قرار')} />
      <StatCard icon="check" tone="t-cedar" value={sumOf('approved')} label={t('Approved, not refunded yet', 'اتوافق ولسه مااتردّش')} />
      <StatCard icon="wallet" tone="t-succ" value={sumOf('processed')} label={t('Refunded', 'اترد')} />
      <StatCard icon="close" tone="t-terra" value={num(R.filter((r) => r.status === 'rejected').length)} label={t('Rejected', 'اترفضت')} />
    </div>
    <LiveState live={live}>
      <DataTable<ApiRefund>
        id="live-refunds" rows={R} rowKey={(r) => String(r.id)} exportName="refunds"
        placeholder={t('Search reason or ID…', 'دوّر بالسبب أو الكود…')}
        search={(r) => `${r.id} ${r.rent_payment_id} ${r.reason}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(REFUND_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (r: ApiRefund) => r.status === k }))]}
        dateFilter={{ label: t('Requested', 'اتطلب'), get: (r) => day(r.created_at) }}
        columns={[
          { key: 'pay', header: t('Payment', 'الدفعة'), render: (r) => <code>#{r.rent_payment_id}</code>, sortValue: (r) => r.rent_payment_id, csv: (r) => r.rent_payment_id },
          { key: 'amount', header: t('Amount', 'المبلغ'), render: (r) => <span className="num">{m(r.amount)}</span>, sortValue: (r) => Number(r.amount.amount), csv: (r) => `${r.amount.amount} ${r.amount.currency}` },
          { key: 'reason', header: t('Reason', 'السبب'), render: (r) => <span className="muted-s">{r.reason.length > 60 ? `${r.reason.slice(0, 60)}…` : r.reason}</span>, csv: (r) => r.reason },
          { key: 'status', header: t('Status', 'الحالة'), render: (r) => <StatusPill map={REFUND_API_ST} k={r.status} />, sortValue: (r) => r.status, csv: (r) => r.status },
          { key: 'date', header: t('Requested', 'اتطلب'), render: (r) => <span className="muted-s">{fmt.fdate(day(r.created_at))}</span>, sortValue: (r) => r.created_at, csv: (r) => r.created_at },
          { key: 'id', header: 'ID', render: (r) => <code>{r.id}</code>, sortValue: (r) => r.id, csv: (r) => r.id },
        ]}
        onRowClick={(r) => setOpenId(r.id)}
      />
    </LiveState>
    {x && prompt == null && <Overlay kind="drawer" onClose={() => setOpenId(null)} title={`${t('Refund', 'استرداد')} #${x.id}`}
      body={<>
        <div className="dw-sec"><StatusPill map={REFUND_API_ST} k={x.status} /></div>
        <KV rows={[
          [t('Payment', 'الدفعة'), `#${x.rent_payment_id}`],
          [t('Amount', 'المبلغ'), m(x.amount)],
          [t('Requested', 'اتطلب'), fmt.fdate(day(x.created_at))],
          !!x.decided_at && [t('Decided', 'اتقرر'), fmt.fdate(day(x.decided_at))],
          !!x.decision_note && [t('Decision note', 'ملاحظة القرار'), `“${x.decision_note}”`],
          !!x.processed_at && [t('Refunded', 'اترد'), fmt.fdate(day(x.processed_at))],
          !!x.processing_reference && [t('Reference', 'المرجع'), x.processing_reference],
        ]} />
        <h4 style={{ margin: '20px 0 8px' }}>{t('Reason from the student', 'سبب الطالب')}</h4>
        <p className="muted">“{x.reason}”</p>
      </>}
      foot={can && (x.status === 'requested' || x.status === 'approved') ? <>
        {x.status === 'requested' && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => setPrompt('reject')}>{t('Reject', 'ارفض')}</button>}
        {x.status === 'requested' && <button type="button" className="btn btn-primary" onClick={() => setPrompt('approve')}><Icon name="check" size="sm" />{t('Approve', 'وافق')}</button>}
        {x.status === 'approved' && <button type="button" className="btn btn-primary" onClick={() => setPrompt('process')}><Icon name="wallet" size="sm" />{t('Mark refunded', 'علّمه اترد')}</button>}
      </> : undefined} />}
    {x && prompt === 'approve' && <TextPrompt title={t('Approve this refund?', 'توافق على الاسترداد ده؟')} body={t('The student is told. Mark it refunded once the money is returned.', 'الطالب هيتبلّغ. علّمه اترد لما الفلوس ترجع فعلاً.')}
      label={t('Note (optional)', 'ملاحظة (اختياري)')} required={false} max={500} okLabel={t('Approve', 'وافق')} onClose={() => setPrompt(null)}
      onSubmit={async (note) => { try { await decideRefund(x.id, 'approve', note || null); return done(t('Refund approved', 'الاسترداد اتوافق عليه')); } catch (e) { return apiErrText(e, t('Could not save the decision', 'معرفناش نحفظ القرار')); } }} />}
    {x && prompt === 'reject' && <TextPrompt title={t('Reject this refund?', 'ترفض الاسترداد ده؟')} body={t('The student sees your note.', 'الطالب هيشوف ملاحظتك.')}
      label={t('Note to the student', 'ملاحظة للطالب')} required max={500} okLabel={t('Reject', 'ارفض')} danger onClose={() => setPrompt(null)}
      onSubmit={async (note) => { try { await decideRefund(x.id, 'reject', note); return done(t('Refund rejected', 'الاسترداد اترفض')); } catch (e) { return apiErrText(e, t('Could not save the decision', 'معرفناش نحفظ القرار')); } }} />}
    {x && prompt === 'process' && <TextPrompt title={t('Mark as refunded?', 'تعلّمه إنه اترد؟')} body={t('Use this once the money is actually back with the student. MAKANZA does not move money.', 'استخدمه لما الفلوس ترجع للطالب فعلاً. مكانزا مش بتحوّل فلوس.')}
      label={t('Reference (optional)', 'المرجع (اختياري)')} required={false} max={100} okLabel={t('Mark refunded', 'علّمه اترد')} onClose={() => setPrompt(null)}
      onSubmit={async (ref) => { try { await processRefund(x.id, ref || null); return done(t('Refund marked as refunded', 'الاسترداد اتعلّم إنه اترد')); } catch (e) { return apiErrText(e, t('Could not update the refund', 'معرفناش نحدّث الاسترداد')); } }} />}
  </>;
}

/* ================= Revenue & commissions ================= */
export function LiveRevenueScreen() { return <Suspense fallback={null}><LiveRevenue /></Suspense>; }

function LiveRevenue() {
  const { t, num } = useI18n();
  const { has } = useStaff();
  const { p } = useAdmin();
  const sp = useSearchParams();
  const title = t('Revenue & commissions', 'الإيرادات والعمولات');
  if (!has('commissions.view')) return <><PageHead title={title} /><NoAccess title={title} /></>;
  return <LiveRevenueBody title={title} tab={sp.get('tab') ?? undefined} settingsHref={p('settings')} num={num} />;
}

function LiveRevenueBody({ title, tab, settingsHref, num }: { title: string; tab?: string; settingsHref: string; num: (n: number) => string }) {
  const { t } = useI18n();
  const totals = useTotals();
  const cs = useLive<CommissionSummaryRow & { id: number }>(useCallback(() => commissionSummary().then(withIds), []));
  const live = useLive<ApiCommission>(adminCommissions);
  const names = useRentalNames();
  const [openId, setOpenId] = useState<number | null>(null);
  const sum = (st: string) => totals(cs.rows.filter((r) => r.status === st).map((r) => ({ currency: r.currency, v: Number(r.amount) })));
  const open = live.rows.filter((c) => c.status === 'due');
  const now = today();
  const ageDays = (d: string) => Math.floor((Date.parse(now) - Date.parse(d)) / 86400000);
  const aging: [string, (c: ApiCommission) => boolean, string][] = [
    [t('Not yet due', 'لسه ما استحقتش'), (c) => !c.due_date || c.due_date >= now, C.sage],
    [t('1–15 days late', '١–١٥ يوم تأخير'), (c) => !!c.due_date && c.due_date < now && ageDays(c.due_date) <= 15, C.saff],
    [t('16–30 days late', '١٦–٣٠ يوم'), (c) => !!c.due_date && ageDays(c.due_date) > 15 && ageDays(c.due_date) <= 30, C.terra],
    [t('30+ days late', 'أكتر من ٣٠ يوم'), (c) => !!c.due_date && ageDays(c.due_date) > 30, C.rust],
  ];
  const paidBy = new Map<string, number>();
  live.rows.filter((c) => c.status === 'collected').forEach((c) => {
    const r = names.get(c.rental_id);
    const who = (c.payer_type === 'owner' ? r?.owner?.name : r?.student?.name) ?? `#${c.payer_id}`;
    paidBy.set(who, (paidBy.get(who) ?? 0) + Number(c.amount.amount));
  });
  const top = [...paidBy].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, v]) => ({ label, v, color: C.saff }));
  const x = live.rows.find((c) => c.id === openId);
  return <>
    <PageHead title={title}
      sub={t('MAKANZA’s platform income. Revenue = commissions actually collected. Rent between students and owners is never counted here.', 'دخل منصة مكانزا. الإيرادات = العمولات المحصّلة فعلاً. الإيجار بين الطلاب والملاك عمره ما بيتحسب هنا.')}
      actions={<Link href={settingsHref} className="btn btn-ghost btn-sm"><Icon name="gear" size="sm" />{t('Commission model', 'نموذج العمولة')}</Link>} />
    <div className="stats">
      <StatCard icon="coins" tone="t-cedar" value={sum('collected')} label={t('Revenue · collected', 'الإيرادات · المحصّل')} />
      <StatCard icon="clock" tone="t-saff" value={sum('due')} label={t('Due', 'مستحقة')} />
      <StatCard icon="alert" tone="t-terra" value={num(live.rows.filter(isLate).length)} label={t('Overdue records', 'سجلات متأخرة')} />
      <StatCard icon="close" tone="t-succ" value={sum('waived')} label={t('Waived', 'اتسامح فيه')} />
    </div>
    <LiveState live={live}>
      <div className="ogrid">
        <Section title={t('Open commissions by age', 'العمولات المفتوحة حسب المدة')} sub={t(`${num(open.length)} records`, `${num(open.length)} سجل`)}>
          <HBars items={aging.map(([label, f, color]) => ({ label, v: open.filter(f).reduce((s, c) => s + Number(c.amount.amount), 0), color }))} />
        </Section>
        <Section title={t('Top payers by commission collected', 'أكتر ناس دفعوا عمولة')} sub={t('All time', 'كل الوقت')}>
          {top.length ? <HBars items={top} /> : <p className="muted-s">{t('No collected commissions yet.', 'مفيش عمولات اتحصّلت لسه.')}</p>}
        </Section>
      </div>
    </LiveState>
    <h2 className="h-sec">{t('Commission records', 'سجلات العمولات')}</h2>
    <CommissionTable live={live} names={names} onOpen={setOpenId} tab={tab} />
    {x && <CommissionDrawer c={x} rental={names.get(x.rental_id)} onClose={() => setOpenId(null)} onChanged={() => { void live.reload(); void cs.reload(); }} />}
  </>;
}
