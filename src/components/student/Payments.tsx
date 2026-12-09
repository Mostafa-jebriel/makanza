'use client';

/* ==========================================================
   My Rent & Payments · Payment details (design B2 p-money.js)
   Only the logged-in student's own records (api.* is scoped). Records, not online payments:
   no gateway, no commission. A record shows "Paid" only when its status is 'paid'.
   ========================================================== */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PAYMENT_METHOD, PAYMENT_STATUS } from '@/lib/portal/labels';
import type { Payment } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { BackLink, EmptyState, Field, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { ApiError } from '@/lib/api/client';
import { PORTAL_TODAY } from '@/lib/student/api';
import { Kv, NoRentalState, PF } from './money/shared';
import { PaymentRefunds } from './PaymentRefunds';

export function Payments() {
  const { t, lt, num, money } = useI18n();
  const { api, fmt, p } = usePortal();
  const [f, setF] = useState(() => ({ ...PF }));
  const setFilter = (k: keyof typeof PF, v: string) => { PF[k] = v; setF({ ...PF }); };

  const title = t('My Rent & Payments', 'الإيجار والمدفوعات');
  const a = api.activeRental();
  const all = api.payments();
  if (!all.length) return <><PageHead title={title} /><NoRentalState title={t('No payment records', 'مفيش مدفوعات')} body={t('Rent payments appear here once you have a rental.', 'المدفوعات بتظهر هنا لما يبقى عندك إيجار.')} /></>;

  const fin = a ? api.finance(a.id) : null;
  const cur = fin?.current;
  const rentals = api.rentals().filter((r) => all.some((x) => x.rentalId === r.id));
  // a rental filter left over from another state (e.g. demo switch) must not hide everything
  const rentalF = rentals.some((r) => r.id === f.rental) ? f.rental : '';
  const q = f.q.toLowerCase();
  const l = all.filter((x) => (!f.status || x.status === f.status) && (!rentalF || x.rentalId === rentalF) && (!q || (x.ref + fmt.periodText(x)).toLowerCase().includes(q)));

  return (
    <>
      <PageHead title={title}
        sub={t('Your own rent payments to your landlord. These are records, not online payments — MAKANZA doesn’t process rent or take commission from it here.', 'مدفوعات إيجارك للمالك بتاعك. دي سجلات، مش دفع أونلاين — مكانزا مش بتحصّل الإيجار ولا بتاخد منه عمولة هنا.')}
      />
      {a && fin ? (
        <>
          <div className="stats stats-5">
            <StatCard icon="home" tone="t-cedar" value={money(a.rent)} label={t('Monthly rent', 'الإيجار الشهري')} />
            <StatCard icon="receipt" tone="t-info" value={money(fin.totalDue)} label={t('Total due so far', 'المستحق لحد دلوقتي')} hint={t('Incl. deposit', 'شامل التأمين')} />
            <StatCard icon="check" tone="t-succ" value={money(fin.paid)} label={t('Total paid', 'إجمالي المدفوع')} />
            <StatCard icon="alert" tone={fin.outstanding ? 't-terra' : 't-succ'} value={money(fin.outstanding)} label={t('Outstanding balance', 'المتبقي')} />
            <StatCard icon="calendar" tone="t-saff" value={fin.next ? fmt.fdate(fin.next.dueDate, { day: 'numeric', month: 'short' }) : '—'} label={t('Next payment due', 'الدفعة الجاية')} hint={fin.next ? money(fin.next.amountDue) : undefined} />
          </div>
          {cur && (
            <section className={`paystat tone-${PAYMENT_STATUS[cur.status]?.tone ?? 'muted'}`}>
              <span className="paystat-ic"><Icon name={cur.status === 'paid' ? 'check' : cur.status === 'overdue' ? 'alert' : 'clock'} /></span>
              <div style={{ flex: 1 }}>
                <small>{t('Current period', 'الفترة الحالية')} · {fmt.periodText(cur)}</small>
                <b>{cur.status === 'paid' ? t('Paid in full', 'مدفوع بالكامل')
                  : cur.status === 'partially_paid' ? t(`Partially paid — ${money(cur.amountDue - cur.amountPaid)} outstanding`, `مدفوع جزئياً — فاضل ${money(cur.amountDue - cur.amountPaid)}`)
                  : cur.status === 'overdue' ? t(`Overdue — ${money(cur.amountDue - cur.amountPaid)}`, `متأخر — ${money(cur.amountDue - cur.amountPaid)}`)
                  : t('Pending', 'مستحق')}</b>
                {lt(cur.notes) && <p>{lt(cur.notes)}</p>}
              </div>
              <StatusPill map={PAYMENT_STATUS} k={cur.status} />
              <Link href={p('payments/' + cur.id)} className="btn btn-light btn-sm">{t('Details', 'التفاصيل')}</Link>
            </section>
          )}
        </>
      ) : (
        <div className="notice cedar" style={{ marginBottom: 18 }}><Icon name="info" /><span>{t('You have no active rental. Below are payment records from your previous rentals.', 'معندكش إيجار حالي. تحت سجلات المدفوعات من إيجاراتك السابقة.')}</span></div>
      )}

      <h2 className="h3" style={{ margin: '28px 0 14px', fontSize: 22 }}>{t('Payment history', 'سجل المدفوعات')}</h2>
      <div className="fbar">
        <div className="search-in"><Icon name="search" />
          <input type="search" value={f.q} onChange={(e) => setFilter('q', e.target.value)} placeholder={t('Search by payment ID or month', 'ابحث برقم الدفعة أو الشهر')} aria-label={t('Search by payment ID or month', 'ابحث برقم الدفعة أو الشهر')} />
        </div>
        <select className="select" value={f.status} onChange={(e) => setFilter('status', e.target.value)} aria-label={t('Status', 'الحالة')}>
          <option value="">{t('All statuses', 'كل الحالات')}</option>
          {/* D61: partial payment is hidden (the API has none); the status stays defined for a later feature. */}
          {Object.entries(PAYMENT_STATUS).filter(([k]) => k !== 'partially_paid').map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
        </select>
        {rentals.length > 1 && (
          <select className="select" value={rentalF} onChange={(e) => setFilter('rental', e.target.value)} aria-label={t('Rental', 'الإيجار')}>
            <option value="">{t('All rentals', 'كل الإيجارات')}</option>
            {rentals.map((r) => <option key={r.id} value={r.id}>{lt(api.property(r.propertyId)?.name)}</option>)}
          </select>
        )}
        <span className="fcount">{t(`${l.length} records`, `${num(l.length)} سجل`)}</span>
      </div>
      <div id="payList"><PayTable l={l} /></div>
    </>
  );
}

function PayTable({ l }: { l: Payment[] }) {
  const { t, lt, money } = useI18n();
  const { api, fmt, p } = usePortal();
  const router = useRouter();
  if (!l.length) return <EmptyState title={t('No payments match', 'مفيش مدفوعات مطابقة')} body={t('Try other filters.', 'جرب فلاتر تانية.')} />;
  const go = (id: string) => router.push(p('payments/' + id));
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead><tr>
          <th>{t('Payment ID', 'رقم الدفعة')}</th><th>{t('Period covered', 'الفترة')}</th><th>{t('Amount', 'المبلغ')}</th><th>{t('Payment date', 'تاريخ الدفع')}</th><th>{t('Method', 'الطريقة')}</th><th>{t('Status', 'الحالة')}</th><th><span className="sr-only">{t('Actions', 'إجراءات')}</span></th>
        </tr></thead>
        <tbody>
          {l.map((x) => (
            <tr key={x.id} className="clickable" tabIndex={0} aria-label={`${t('Payment', 'دفعة')} ${x.ref} · ${fmt.periodText(x)}`}
              onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) go(x.id); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) go(x.id); }}>
              <td className="nowrap"><b className="num" style={{ color: 'var(--cedar)' }}>{x.ref}</b><br /><small className="muted-s">{lt(api.property(api.rental(x.rentalId)?.propertyId)?.name)}</small></td>
              <td className="nowrap">{fmt.periodText(x)}</td>
              <td className="num nowrap"><b style={{ color: 'var(--cedar)' }}>{money(x.amountPaid)}</b><small className="muted-s"> / {money(x.amountDue)}</small></td>
              <td className="nowrap muted-s">{x.paidDate ? fmt.fdate(x.paidDate) : t('Due ', 'مستحق ') + fmt.fdate(x.dueDate, { day: 'numeric', month: 'short' })}</td>
              <td className="nowrap">{x.method ? lt(PAYMENT_METHOD[x.method]) : '—'}</td>
              <td><StatusPill map={PAYMENT_STATUS} k={x.status} /></td>
              <td className="nowrap"><Link className="btn btn-ghost btn-sm" href={p('payments/' + x.id)} tabIndex={-1}><Icon name={x.receipt ? 'receipt' : 'eye'} size="sm" />{x.receipt ? t('Receipt', 'الإيصال') : t('Details', 'تفاصيل')}</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PaymentDetail({ id }: { id: string }) {
  const { t, lt, money } = useI18n();
  const { toast } = useApp();
  const { api, db, fmt, p } = usePortal();
  const back = <BackLink href={p('payments')}>{t('Back to payments', 'رجوع للمدفوعات')}</BackLink>;
  const x = api.payment(id);
  const r = x ? api.rental(x.rentalId) : null;
  if (!x || !r) return <>{back}<EmptyState title={t('Payment not found', 'الدفعة مش موجودة')} body={t('It may not belong to your account.', 'ممكن متكونش تبع حسابك.')} /></>;
  const pr = api.property(r.propertyId), l = api.landlord(r.ownerId), rem = x.amountDue - x.amountPaid;
  return (
    <>
      {back}
      <PageHead title={<>{t('Payment', 'دفعة')} <span className="num">{x.ref}</span></>} sub={fmt.periodText(x) + ' · ' + lt(pr?.name)}
        actions={<StatusPill map={PAYMENT_STATUS} k={x.status} />} />
      <div className="grid-2 grid-side-r">
        <section className="c">
          <div className="c-h"><h2>{t('Payment details', 'تفاصيل الدفعة')}</h2></div>
          <div className="c-b">
            <div className="paybig">
              <small>{t('Amount paid', 'المبلغ المدفوع')}</small><b className="num">{money(x.amountPaid)}</b>
              <span className="muted-s">{t('of', 'من')} {money(x.amountDue)}{rem > 0 && <> · <span style={{ color: 'var(--rust)', fontWeight: 600 }}>{t(`${money(rem)} remaining`, `فاضل ${money(rem)}`)}</span></>}</span>
            </div>
            <Kv rows={[
              [t('Payment reference', 'رقم المرجع'), <span key="r" className="num">{x.ref}</span>],
              [t('Type', 'النوع'), x.kind === 'deposit' ? t('Security deposit', 'تأمين') : t('Monthly rent', 'إيجار شهري')],
              [t('Rental period', 'الفترة'), fmt.periodText(x)],
              [t('Due date', 'تاريخ الاستحقاق'), fmt.fdate(x.dueDate)],
              [t('Payment date', 'تاريخ الدفع'), x.paidDate ? fmt.fdate(x.paidDate) : '—'],
              [t('Method', 'الطريقة'), x.method ? lt(PAYMENT_METHOD[x.method]) : '—'],
              [t('Status', 'الحالة'), <StatusPill key="s" map={PAYMENT_STATUS} k={x.status} />],
              [t('Paid to', 'اتدفع لـ'), lt(l?.name) || '—'],
              [t('Notes', 'ملاحظات'), lt(x.notes) || '—'],
            ]} />
            {x.apiStatus === 'pending_confirmation' ? (
              <div className="notice" style={{ marginTop: 14 }}><Icon name="clock" /><span>{t('You reported this payment. It shows as Paid once your landlord confirms it.', 'إنت بلّغت بالدفعة دي. هتظهر «مدفوع» لما المالك يأكدها.')}</span></div>
            ) : x.apiStatus === 'due' || x.apiStatus === 'overdue' ? (
              <ReportPaid id={x.id} />
            ) : null}
            <PaymentRefunds payment={x} />
          </div>
        </section>
        <section className="c">
          <div className="c-h"><h2>{t('Receipt', 'الإيصال')}</h2></div>
          <div className="c-b">
            {x.receipt && x.amountPaid ? (
              <>
                <div className="receipt">
                  <div className="row between"><span style={{ width: 110, display: 'block' }}><Logo height={22} /></span><span className="muted-s num">{x.ref}</span></div>
                  <p className="muted-s" style={{ margin: '14px 0 4px' }}>{t('Received from', 'استلمنا من')}</p><b>{lt(db.student.name)}</b>
                  <p className="muted-s" style={{ margin: '10px 0 4px' }}>{t('For', 'عن')}</p><b>{fmt.periodText(x)} · {lt(pr?.name)} · {fmt.spaceText(r)}</b>
                  <div className="receipt-amt num">{money(x.amountPaid)}</div>
                  <div className="row between muted-s"><span>{x.paidDate ? fmt.fdate(x.paidDate) : ''}</span><span>{x.method ? lt(PAYMENT_METHOD[x.method]) : ''}</span></div>
                  <p className="receipt-note">{t('Payment record — not a tax invoice.', 'سجل دفع — مش فاتورة ضريبية.')}</p>
                </div>
                <button type="button" className="btn btn-outline btn-block" style={{ marginTop: 12 }} onClick={() => toast(t('Receipt download is not available yet', 'تنزيل الإيصال مش متاح لسه'), 'info')}>
                  <Icon name="upload" size="sm" />{t('Download receipt', 'تنزيل الإيصال')} <small className="muted-s">· {t('Not available yet', 'مش متاح لسه')}</small>
                </button>
              </>
            ) : (
              <EmptyState title={t('No receipt yet', 'مفيش إيصال لسه')} body={t('A receipt appears once a payment is recorded.', 'الإيصال بيظهر لما الدفعة تتسجل.')} />
            )}
          </div>
        </section>
      </div>
    </>
  );
}

/** D61: the student reports a payment made directly to the landlord; the landlord confirms or rejects it. */
function ReportPaid({ id }: { id: string }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { actions } = usePortal();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ paidAt: PORTAL_TODAY, method: 'cash', reference: '' });
  const [err, setErr] = useState('');
  const submit = () => {
    if (busy) return;
    if (!f.paidAt || f.paidAt > PORTAL_TODAY) { setErr(t('Choose the date you paid (not in the future).', 'اختار تاريخ الدفع (مش في المستقبل).')); return; }
    setBusy(true);
    actions.reportPayment(id, { paid_at: f.paidAt, method: f.method, reference: f.reference.trim() || undefined }).then(
      () => { setBusy(false); setOpen(false); toast(t('Payment reported — waiting for your landlord to confirm', 'الدفعة اتبلّغ عنها — مستنيين المالك يأكدها')); },
      (e: unknown) => { setBusy(false); toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not report the payment', 'مقدرناش نبلّغ بالدفعة'), 'alert'); },
    );
  };
  if (!open) return (
    <div className="notice" style={{ marginTop: 14 }}><Icon name="info" />
      <span style={{ flex: 1 }}>{t('Pay your landlord directly as agreed, then report it here. It shows as Paid once they confirm. There is no online payment.', 'ادفع للمالك مباشرة زي ما اتفقتوا، وبعدين بلّغ هنا. هتظهر «مدفوع» لما يأكدها. مفيش دفع أونلاين.')}</span>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Icon name="check" size="sm" />{t('I paid this', 'دفعت الدفعة دي')}</button>
    </div>
  );
  return (
    <form className="fg" style={{ marginTop: 14 }} noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label={t('Payment date', 'تاريخ الدفع')} htmlFor="rp-date" req error={err}>
        <input id="rp-date" className="input" type="date" max={PORTAL_TODAY} value={f.paidAt} onChange={(e) => { setF({ ...f, paidAt: e.target.value }); setErr(''); }} />
      </Field>
      <Field label={t('Method', 'الطريقة')} htmlFor="rp-method">
        <select id="rp-method" className="select" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
          {Object.entries(PAYMENT_METHOD).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
        </select>
      </Field>
      <Field className="full" label={t('Reference', 'رقم المرجع')} htmlFor="rp-ref" hint={t('Optional — e.g. transfer number', 'اختياري — مثلاً رقم التحويل')}>
        <input id="rp-ref" className="input" maxLength={100} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      </Field>
      <div className="full row" style={{ ['--gap' as string]: '8px' }}>
        <button type="submit" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}><Icon name="check" size="sm" />{t('Report payment', 'بلّغ بالدفعة')}</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setOpen(false)}>{t('Cancel', 'إلغاء')}</button>
      </div>
    </form>
  );
}
