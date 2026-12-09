'use client';

/* Platform fee card (8.3, D84): the student's `due` commissions (GET /tenant/commissions) with a coupon field
   (POST /tenant/coupons/redeem). One coupon per commission; the API answers `coupon_invalid` for any unusable code.
   Hidden when nothing is due; a load failure is shown, not hidden. */
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { redeemCoupon, tenantCommissions, type ApiTenantCommission } from '@/lib/api/portal';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';

export function CommissionCard() {
  const { t, num } = useI18n();
  const { toast } = useApp();
  const [rows, setRows] = useState<ApiTenantCommission[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [errs, setErrs] = useState<Record<number, string>>({});

  const load = useCallback(() => {
    setFailed(false);
    tenantCommissions('due').then(setRows).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const amt = (m: { amount: string; currency: string }) => `${num(Number(m.amount))} ${m.currency}`;
  const apply = async (c: ApiTenantCommission) => {
    const code = (codes[c.id] ?? '').trim();
    if (!code) return;
    setBusy(c.id); setErrs((e) => ({ ...e, [c.id]: '' }));
    try {
      const r = await redeemCoupon(code, c.id);
      setRows((x) => x?.map((y) => (y.id === c.id ? r : y)) ?? null);
      toast(t(`Coupon applied — you saved ${amt(r.discount)}`, `الكوبون اتطبق — وفّرت ${amt(r.discount)}`), 'check');
    } catch (e) {
      const msg = e instanceof ApiError && e.code === 'coupon_invalid' ? t('This coupon is not valid.', 'الكوبون ده مش صالح.')
        : e instanceof ApiError && e.code === 'coupon_already_applied' ? t('A coupon is already applied here.', 'فيه كوبون متطبق هنا خلاص.')
        : e instanceof ApiError && e.status === 429 ? t('Too many tries — wait a minute.', 'محاولات كتير — استنى دقيقة.')
        : t('Could not apply the coupon — try again.', 'الكوبون ما اتطبقش — جرّب تاني.');
      setErrs((x) => ({ ...x, [c.id]: msg }));
    } finally { setBusy(null); }
  };

  if (failed) {
    return (
      <section className="cb" style={{ marginBottom: 18 }}>
        <div className="cb-h"><h3>{t('Platform fee', 'رسوم المنصة')}</h3></div>
        <p className="muted-s" role="alert">{t('Could not load your platform fee.', 'معرفناش نحمّل رسوم المنصة.')} <button type="button" className="link" onClick={load}>{t('Retry', 'جرّب تاني')}</button></p>
      </section>
    );
  }
  if (!rows || rows.length === 0) return null;

  return (
    <section className="cb" style={{ marginBottom: 18 }}>
      <div className="cb-h"><h3>{t('Platform fee', 'رسوم المنصة')}</h3><span className="pill tone-warning dot">{t('Due', 'مستحقة')}</span></div>
      <p className="muted-s" style={{ marginTop: 0 }}>{t('MAKANZA’s commission for your rental. Have a coupon? Apply it before you pay.', 'عمولة مكانزا على إيجارك. معاك كوبون؟ طبّقه قبل ما تدفع.')}</p>
      {rows.map((c) => (
        <div key={c.id} style={{ borderTop: '1px dashed rgba(184,164,140,.45)', paddingTop: 12, marginTop: 12 }}>
          <div className="row between">
            <div><small className="muted-s">{c.due_date ? `${t('Due', 'مستحقة')} ${c.due_date}` : t('Due', 'مستحقة')}</small><div className="num" style={{ fontSize: 22, fontWeight: 600 }}>{amt(c.amount)}</div></div>
            {c.coupon_code && <span className="badge badge-soft"><Icon name="tag" size="xs" /> {c.coupon_code} · −{amt(c.discount)}</span>}
          </div>
          {!c.coupon_code && (
            <form className="row" style={{ ['--gap' as string]: '8px', marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); void apply(c); }}>
              <label className="sr-only" htmlFor={`cpn-${c.id}`}>{t('Coupon code', 'كود الكوبون')}</label>
              <input id={`cpn-${c.id}`} className="input" dir="ltr" maxLength={40} placeholder={t('Coupon code', 'كود الكوبون')} style={{ flex: 1, textTransform: 'uppercase' }}
                value={codes[c.id] ?? ''} onChange={(e) => setCodes((x) => ({ ...x, [c.id]: e.target.value }))} aria-invalid={!!errs[c.id]} />
              <button type="submit" className={`btn btn-outline btn-sm ${busy === c.id ? 'is-loading' : ''}`} disabled={busy === c.id || !(codes[c.id] ?? '').trim()}>{t('Apply', 'طبّق')}</button>
            </form>
          )}
          {errs[c.id] && <small role="alert" style={{ color: 'var(--danger)', display: 'block', marginTop: 6 }}>{errs[c.id]}</small>}
        </div>
      ))}
      <small className="muted-s" style={{ display: 'block', marginTop: 12 }}>{t('Pay it as agreed with the MAKANZA team; this is not an online payment.', 'ادفعها زي ما اتفقت مع فريق مكانزا؛ ده مش دفع أونلاين.')}</small>
    </section>
  );
}
