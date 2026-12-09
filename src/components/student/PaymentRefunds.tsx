'use client';

/* Matrix 5.26: refund requests for one rent payment (`GET /tenant/refunds`, `POST /tenant/rent-payments/{id}/refunds`).
   D34: only a paid payment collected through MAKANZA can be refunded, up to what is not already requested. */
import { useCallback, useEffect, useState } from 'react';
import { REFUND_STATUS } from '@/lib/portal/labels';
import type { Payment } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Field, StatusPill } from '@/components/portal/ui';
import { ApiError } from '@/lib/api/client';
import { requestRefund, tenantRefunds, type ApiRefund } from '@/lib/api/refunds';

const minor = (v: string | number) => Math.round(Number(v) * 100);

export function PaymentRefunds({ payment: x }: { payment: Payment }) {
  const { t, money, fdate } = useI18n();
  const { toast } = useApp();
  const [rows, setRows] = useState<ApiRefund[] | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ amount: '', reason: '' });
  const [err, setErr] = useState<{ amount?: string; reason?: string; form?: string }>({});
  const paymentId = Number(x.id);

  const load = useCallback(() => {
    setLoadErr(null);
    tenantRefunds().then(
      (all) => setRows(all.filter((r) => r.rent_payment_id === paymentId)),
      (e) => { setRows(null); setLoadErr(e instanceof ApiError ? e.message : t('Could not load refunds.', 'مقدرناش نحمّل طلبات الاسترداد.')); },
    );
  }, [paymentId, t]);
  useEffect(() => { if (/^\d+$/.test(x.id)) load(); }, [x.id, load]);

  if (!/^\d+$/.test(x.id)) return null;
  const eligible = x.apiStatus === 'paid' && x.collectedViaPlatform === true;
  if (!eligible && !rows?.length && !loadErr) {
    return x.apiStatus === 'paid'
      ? <p className="muted-s" style={{ marginTop: 14 }}><Icon name="info" size="xs" /> {t('Refunds through MAKANZA are only for payments MAKANZA collected. For this payment, talk to your landlord.', 'الاسترداد عن طريق مكانزا بس للدفعات اللي مكانزا حصّلتها. للدفعة دي اتكلم مع المالك.')}</p>
      : null;
  }

  const taken = (rows ?? []).filter((r) => r.status !== 'rejected').reduce((s, r) => s + minor(r.amount.amount), 0);
  const leftMinor = Math.max(0, minor(x.amountDue) - taken);
  const canRequest = eligible && rows !== null && leftMinor > 0;

  const submit = () => {
    if (busy) return;
    const e: typeof err = {};
    const a = f.amount.trim();
    if (!/^\d{1,11}(\.\d{1,2})?$/.test(a) || minor(a) <= 0) e.amount = t('Enter an amount like 500 or 500.50.', 'اكتب مبلغ زي 500 أو 500.50.');
    else if (minor(a) > leftMinor) e.amount = t(`At most ${money(leftMinor / 100)}.`, `أقصى حاجة ${money(leftMinor / 100)}.`);
    if (!f.reason.trim()) e.reason = t('Tell us why.', 'قولنا السبب.');
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    requestRefund(paymentId, { amount: a, reason: f.reason.trim() }).then(
      () => { setBusy(false); setOpen(false); setF({ amount: '', reason: '' }); toast(t('Refund requested — MAKANZA will review it', 'طلب الاسترداد اتبعت — مكانزا هتراجعه'), 'check'); load(); },
      (ex: unknown) => {
        setBusy(false);
        if (ex instanceof ApiError) setErr({ amount: ex.field('amount'), reason: ex.field('reason'), form: ex.field('amount') || ex.field('reason') ? undefined : ex.message });
        else setErr({ form: t('Could not send the refund request.', 'مقدرناش نبعت طلب الاسترداد.') });
      },
    );
  };

  return (
    <div style={{ marginTop: 18 }}>
      <h3 className="h4" style={{ marginBottom: 10 }}>{t('Refunds', 'الاسترداد')}</h3>
      {loadErr && <p className="muted-s" role="alert">{loadErr} <button type="button" className="link" onClick={load}>{t('Try again', 'حاول تاني')}</button></p>}
      {rows === null && !loadErr && <p className="muted-s">{t('Loading…', 'بنحمّل…')}</p>}
      {rows && rows.length > 0 && (
        <ul className="stack" style={{ ['--gap' as string]: '10px', listStyle: 'none', padding: 0, margin: '0 0 12px' }}>
          {rows.map((r) => (
            <li key={r.id} className="notice" style={{ display: 'block' }}>
              <div className="row between"><b className="num">{money(Number(r.amount.amount))}</b><StatusPill map={REFUND_STATUS} k={r.status} /></div>
              <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{r.reason}</p>
              {r.decision_note && <p className="muted-s" style={{ marginTop: 6 }}>{t('MAKANZA note:', 'ملاحظة مكانزا:')} {r.decision_note}</p>}
              <small className="muted-s">{fdate(r.created_at.slice(0, 10))}{r.processed_at ? ' · ' + t('Refunded on ', 'اترجّع في ') + fdate(r.processed_at.slice(0, 10)) : ''}</small>
            </li>
          ))}
        </ul>
      )}
      {canRequest && !open && (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}><Icon name="wallet" size="sm" />{t('Request a refund', 'اطلب استرداد')}</button>
      )}
      {canRequest && open && (
        <form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t('Amount', 'المبلغ')} htmlFor="rf-amount" req error={err.amount} hint={t(`Up to ${money(leftMinor / 100)}`, `لحد ${money(leftMinor / 100)}`)}>
            <input id="rf-amount" className="input" inputMode="decimal" dir="ltr" value={f.amount} onChange={(e) => { setF({ ...f, amount: e.target.value }); setErr({}); }} />
          </Field>
          <Field className="full" label={t('Reason', 'السبب')} htmlFor="rf-reason" req error={err.reason}>
            <textarea id="rf-reason" className="textarea" maxLength={500} style={{ minHeight: 70 }} value={f.reason} onChange={(e) => { setF({ ...f, reason: e.target.value }); setErr({}); }} />
          </Field>
          {err.form && <p className="full err-m" role="alert">{err.form}</p>}
          <div className="full row" style={{ ['--gap' as string]: '8px' }}>
            <button type="submit" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}><Icon name="check" size="sm" />{t('Send request', 'ابعت الطلب')}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setOpen(false); setErr({}); }}>{t('Cancel', 'إلغاء')}</button>
          </div>
        </form>
      )}
    </div>
  );
}
