'use client';

/* "My referral code" card (8.4, D84): GET /me/referral. Friends sign up with the code (or the ?ref= link); when their
   first rental starts the referral qualifies, and a reward coupon for your platform fee appears here when rewards are
   configured. A load failure is shown, not hidden. */
import { useCallback, useEffect, useState } from 'react';
import { myReferral, type MyReferral } from '@/lib/api/portal';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';

export function ReferralCard() {
  const { t, num, href } = useI18n();
  const { toast } = useApp();
  const [r, setR] = useState<MyReferral | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); myReferral().then(setR).catch(() => setFailed(true)); }, []);
  useEffect(load, [load]);

  const link = r && typeof window !== 'undefined' ? `${window.location.origin}${href('/signup')}?ref=${r.code}` : '';
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast(t('Copied', 'اتنسخ'), 'check'); }
    catch { toast(t('Could not copy — select it and copy it yourself.', 'معرفناش ننسخ — حدده وانسخه بنفسك.'), 'alert'); }
  };

  return (
    <section className="cb" style={{ marginBottom: 18 }}>
      <div className="cb-h"><h3>{t('Invite a friend', 'ادعي صاحبك')}</h3><Icon name="users" size="sm" /></div>
      {failed ? (
        <p className="muted-s" role="alert">{t('Could not load your referral code.', 'معرفناش نحمّل كود الدعوة بتاعك.')} <button type="button" className="link" onClick={load}>{t('Retry', 'جرّب تاني')}</button></p>
      ) : !r ? <p className="muted-s">{t('Loading…', 'بيحمّل…')}</p> : (
        <>
          <p className="muted-s" style={{ marginTop: 0 }}>{t('Share your code. When a friend signs up with it and their first rental starts, you can get a discount on your platform fee.', 'شارك الكود بتاعك. لما صاحبك يسجّل بيه وأول إيجار ليه يبدأ، ممكن تاخد خصم على رسوم المنصة.')}</p>
          <div className="row" style={{ ['--gap' as string]: '8px', alignItems: 'center' }}>
            <b dir="ltr" className="num" style={{ fontSize: 22, letterSpacing: '.08em' }}>{r.code}</b>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { void copy(r.code); }}><Icon name="copy" size="sm" />{t('Copy code', 'انسخ الكود')}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void copy(link); }}>{t('Copy link', 'انسخ اللينك')}</button>
          </div>
          <div className="tk-row" style={{ marginTop: 12 }}>
            <div><small>{t('Signed up', 'سجّلوا')}</small><b className="num">{num(r.counts.pending + r.counts.qualified + r.counts.rewarded)}</b></div>
            <div><small>{t('Qualified', 'اتأهلوا')}</small><b className="num">{num(r.counts.qualified + r.counts.rewarded)}</b></div>
            <div><small>{t('Rewards', 'مكافآت')}</small><b className="num">{num(r.counts.rewarded)}</b></div>
          </div>
          {r.rewards.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <small className="muted-s">{t('Your reward coupons — use one on a due platform fee:', 'كوبونات مكافآتك — استخدم واحد على رسوم منصة مستحقة:')}</small>
              {r.rewards.map((c) => (
                <div key={c.code} className="row between" style={{ marginTop: 6 }}>
                  <b dir="ltr">{c.code}</b>
                  <span className="muted-s">{c.discount_type === 'percent' ? `${num(Number(c.value))}%` : `${num(Number(c.value))} ${c.currency_code}`} · {c.used ? t('used', 'اتستخدم') : c.status !== 'active' ? t('disabled', 'مقفول') : c.valid_until ? `${t('until', 'لحد')} ${c.valid_until.slice(0, 10)}` : t('available', 'متاح')}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
