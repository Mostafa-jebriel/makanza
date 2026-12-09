'use client';

/* ==========================================================
   Payments (design B2 p-ops.js ROUTES.payments + paymentModal).
   Rent paid by tenants directly to the owner — records only, not MAKANZA revenue,
   no payment gateway. Records come from /landlord/rent-payments (no demo tag since INT-10).
   ========================================================== */
import { PAYMENT_METHOD, PAYMENT_STATUS } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { EmptyState, PageHead, PersonCell, StatCard, StatusPill } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';
import { THIS_MONTH, useModuleFilter } from './ops/shared';
import { useOps } from './ops/overlays';

const PYF = { status: '', prop: '', month: '' };
const nextMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };

export function OwnerPayments() {
  const i = useI18n();
  const { t, lt, num, money, isAr } = i;
  const { db, api, fmt } = useOwner();
  const ops = useOps();
  const [f, setF] = useModuleFilter(PYF);

  const all = db.payments, cur = all.filter((x) => x.period === THIS_MONTH);
  const total = all.reduce((s, x) => s + x.amountPaid, 0), month = cur.reduce((s, x) => s + x.amountPaid, 0), monthDue = cur.reduce((s, x) => s + x.amountDue, 0);
  const late = all.filter((x) => ['overdue', 'partially_paid'].includes(x.status));
  const outstanding = all.filter((x) => ['overdue', 'partially_paid'].includes(x.status) || (x.status === 'pending' && x.dueDate <= OWNER_TODAY)).reduce((s, x) => s + (x.amountDue - x.amountPaid), 0);
  const upcoming = all.filter((x) => x.status === 'pending' && x.dueDate > OWNER_TODAY);
  const reported = all.filter((x) => x.apiStatus === 'pending_confirmation');
  const months = [...new Set(all.map((x) => x.period))].sort().reverse();
  const list = all.filter((x) => (!f.status || x.status === f.status) && (!f.prop || x.propertyId === f.prop) && (!f.month || x.period === f.month))
    .sort((a, b) => b.period.localeCompare(a.period) || a.status.localeCompare(b.status));
  const series = months.slice(0, 6).reverse().map((m) => ({ m, v: all.filter((x) => x.period === m).reduce((s, x) => s + x.amountPaid, 0), due: all.filter((x) => x.period === m).reduce((s, x) => s + x.amountDue, 0) }));
  const max = Math.max(...series.map((s) => s.due), 1);
  const monthName = fmt.fdate(THIS_MONTH, { month: 'long' });
  const upDate = fmt.fdate(nextMonth(THIS_MONTH) + '-01', { day: 'numeric', month: 'short' });
  const short = (v: number) => (v >= 1000 ? num(Math.round(v / 100) / 10) + (isAr ? ' ألف' : 'k') : num(v));
  const sw = (bg: string) => <i style={{ width: 12, height: 12, borderRadius: 3, background: bg }} />;

  return (
    <>
      <PageHead title={t('Payments', 'المدفوعات')}
        sub={t('Rent paid by tenants directly to you. These are your records — not MAKANZA revenue or commission. No payment gateway is connected.', 'الإيجار اللي السكان بيدفعوه ليك مباشرة. دي سجلاتك — مش إيرادات أو عمولة مكانزا. مفيش بوابة دفع متوصلة.')}
        actions={reported.length ? <button type="button" className="btn btn-primary" onClick={() => ops.open({ k: 'payment' })}><Icon name="check" size="sm" />{t(`Review reported (${reported.length})`, `راجع المتبلّغ عنه (${num(reported.length)})`)}</button> : undefined} />
      <div className="stats">
        <StatCard icon="wallet" tone="t-succ" value={money(total)} label={t('Total recorded income', 'إجمالي المسجل')} />
        <StatCard icon="chart" tone="t-cedar" value={money(month)} label={t(`Collected · ${monthName}`, `المحصل · ${monthName}`)} hint={t(`of ${money(monthDue)} due`, `من ${money(monthDue)} مستحق`)} />
        <StatCard icon="alert" tone="t-terra" value={money(outstanding)} label={t('Outstanding rent', 'إيجار متأخر')} hint={t(`${late.length} records`, `${num(late.length)} سجل`)} />
        <StatCard icon="calendar" tone="t-saff" value={money(upcoming.reduce((s, x) => s + x.amountDue, 0))} label={t(`Upcoming · ${upDate}`, `قادم · ${upDate}`)} hint={t(`${upcoming.length} payments`, `${num(upcoming.length)} دفعة`)} />
      </div>

      <section className="c" style={{ marginBottom: 20 }}>
        <div className="c-h"><div><h2>{t('Monthly collection', 'التحصيل الشهري')}</h2><p>{t('Collected vs due, last 6 months', 'المحصل مقابل المستحق، آخر ٦ شهور')}</p></div></div>
        <div className="c-b">
          {series.length ? <>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 170, paddingTop: 10 }} role="img"
              aria-label={series.map((s) => `${fmt.fmonth(s.m)}: ${money(s.v)} / ${money(s.due)}`).join('; ')}>
              {series.map((s) => (
                <div key={s.m} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }} title={`${fmt.fmonth(s.m)}: ${money(s.v)} / ${money(s.due)}`}>
                  <small className="num muted-s">{short(s.v)}</small>
                  <div style={{ width: '100%', maxWidth: 56, height: (s.due / max) * 120, background: 'var(--sand)', borderRadius: '8px 8px 4px 4px', position: 'relative', overflow: 'hidden' }}>
                    <i style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${s.due ? (s.v / s.due) * 100 : 0}%`, background: 'var(--cedar)', borderRadius: '8px 8px 4px 4px' }} />
                  </div>
                  <small className="muted-s">{fmt.fdate(s.m, { month: 'short' })}</small>
                </div>
              ))}
            </div>
            <div className="row" style={{ ['--gap' as string]: '16px', marginTop: 10, fontSize: 13 }}>
              <span className="row" style={{ ['--gap' as string]: '6px' }}>{sw('var(--cedar)')}{t('Collected', 'المحصل')}</span>
              <span className="row" style={{ ['--gap' as string]: '6px' }}>{sw('var(--sand)')}{t('Due', 'المستحق')}</span>
            </div>
          </> : <p className="muted-s">{t('Your monthly collection chart appears once payments are confirmed.', 'رسم التحصيل الشهري هيظهر لما الدفعات تتأكد.')}</p>}
        </div>
      </section>

      {all.length ? <>
        <div className="fbar">
          <select className="select" value={f.status} onChange={(e) => setF({ status: e.target.value })} aria-label={t('Status', 'الحالة')}>
            <option value="">{t('All statuses', 'كل الحالات')}</option>
            {/* D61: partial payment is hidden (the API has none); the status stays defined for a later feature. */}
            {Object.entries(PAYMENT_STATUS).filter(([k]) => k !== 'partially_paid').map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
          </select>
          <select className="select" value={f.prop} onChange={(e) => setF({ prop: e.target.value })} aria-label={t('Property', 'العقار')}>
            <option value="">{t('All properties', 'كل العقارات')}</option>
            {db.properties.filter((x) => all.some((y) => y.propertyId === x.id)).map((x) => <option key={x.id} value={x.id}>{lt(x.name)}</option>)}
          </select>
          <select className="select" value={f.month} onChange={(e) => setF({ month: e.target.value })} aria-label={t('Period', 'الفترة')}>
            <option value="">{t('All periods', 'كل الشهور')}</option>
            {months.map((m) => <option key={m} value={m}>{fmt.fmonth(m)}</option>)}
          </select>
          <span className="fcount">{t(`${list.length} records`, `${num(list.length)} سجل`)}</span>
        </div>
        {list.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr>
              <th>{t('Student', 'الطالب')}</th><th>{t('Property · space', 'العقار · المكان')}</th><th>{t('Period', 'الفترة')}</th><th>{t('Amount', 'المبلغ')}</th>
              <th>{t('Paid on', 'تاريخ الدفع')}</th><th>{t('Method', 'الطريقة')}</th><th>{t('Status', 'الحالة')}</th><th>{t('Notes', 'ملاحظات')}</th><th><span className="sr-only">{t('Actions', 'إجراءات')}</span></th>
            </tr></thead>
            <tbody>
              {list.slice(0, 40).map((x) => {
                const r = db.rentals.find((y) => y.id === x.rentalId), s = api.stu(x.studentId);
                return (
                  <tr key={x.id}>
                    <td>{s ? <PersonCell p={s} /> : '—'}</td>
                    <td><b style={{ color: 'var(--cedar)', fontWeight: 600 }}>{lt(api.prop(x.propertyId)?.name)}</b><br /><small className="muted-s">{r ? spaceLabel(i, api, r) : ''}</small></td>
                    <td className="nowrap">{fmt.fmonth(x.period)}</td>
                    <td className="num nowrap"><b style={{ color: 'var(--cedar)' }}>{money(x.amountPaid)}</b><small className="muted-s"> / {money(x.amountDue)}</small></td>
                    <td className="nowrap muted-s">{fmt.fdate(x.paidDate)}</td>
                    <td className="nowrap">{x.method ? lt(PAYMENT_METHOD[x.method]) : '—'}</td>
                    <td><StatusPill map={PAYMENT_STATUS} k={x.status} /></td>
                    <td className="muted-s" style={{ maxWidth: 160 }}>{x.notes ?? ''}</td>
                    <td className="nowrap">{x.apiStatus === 'pending_confirmation' && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => ops.open({ k: 'payment', rentalId: x.rentalId, period: x.period })}><Icon name="check" size="sm" />{t('Review', 'راجع')}</button>
                    )}{x.apiStatus === 'due' && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => ops.open({ k: 'editPayment', id: x.id })}><Icon name="edit" size="sm" />{t('Edit', 'تعديل')}</button>
                    )}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        ) : (
          <EmptyState title={t('No records match', 'مفيش سجلات مطابقة')} body={t('Try clearing the filters.', 'جرب تمسح الفلاتر.')}
            action={<button type="button" className="btn btn-outline" onClick={() => setF({ status: '', prop: '', month: '' })}>{t('Clear filters', 'امسح الفلاتر')}</button>} />
        )}
        {list.length > 40 && <p className="muted-s" style={{ marginTop: 10 }}>{t(`Showing 40 of ${list.length}. Use the filters to narrow down.`, `عرض ٤٠ من ${num(list.length)}. استخدم الفلاتر.`)}</p>}
      </> : (
        <EmptyState title={t('No payment records yet', 'لسه مفيش سجلات دفع')}
          body={t('Rent records appear once you record a rental. Students report the rent they pay you directly; you confirm or reject it here. MAKANZA doesn’t process payments.', 'سجلات الإيجار بتظهر لما تسجل إيجار. الطلاب بيبلّغوا بالإيجار اللي بيدفعوه ليك مباشرة، وإنت بتأكده أو ترفضه هنا. مكانزا مش بتعالج مدفوعات.')} />
      )}
      {ops.node}
    </>
  );
}
