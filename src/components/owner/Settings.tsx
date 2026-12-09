'use client';

/* Owner settings (design B2 p-more.js ROUTES['account-settings']): language, notification preferences,
   password-change UI (demo — nothing is stored) and account actions. */
import { updatePassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useLangSwitch } from '@/components/layout/Chrome';
import { useSignOut } from '@/components/account/useSignOut';
import { Field, PageHead, useFakeLoad } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';

const pwStrength = (v: string) => {
  if (!v) return 0;
  let s = 0;
  if (v.length >= 8) s++;
  if (/\d/.test(v)) s++;
  if (/[A-Z]/.test(v) || /[^\w]/.test(v)) s++;
  if (v.length >= 12) s++;
  return Math.max(1, s);
};

export function OwnerSettings() {
  const { t, isAr } = useI18n();
  const { toast } = useApp();
  const { prefs, actions, confirm } = useOwner();
  const switchLang = useLangSwitch();
  const signOut = useSignOut();

  const toggle = (k: string, v: boolean) => {
    actions.setPref(k, v);
    toast(v ? t('Turned on', 'اتفعّل') : t('Turned off', 'اتقفل'), 'bell');
  };
  const prefRow = ([k, l]: [string, string]) => (
    <label key={k} className="set-row" style={{ cursor: 'pointer' }}>
      <span>{l}</span>
      <span className="switch"><input type="checkbox" checked={prefs[k] ?? false} onChange={(e) => toggle(k, e.target.checked)} /></span>
    </label>
  );
  const logout = () => confirm({
    title: t('Log out of MAKANZA?', 'تخرج من مكانزا؟'),
    body: t('You’ll need to sign in again to manage your properties.', 'هتحتاج تدخل تاني عشان تدير عقاراتك.'),
    label: t('Log out', 'خروج'), danger: true, onOk: signOut,
  });

  return (
    <>
      <PageHead title={t('Settings', 'الإعدادات')} sub={t('Language, notifications and account security.', 'اللغة والإشعارات وأمان الحساب.')} />
      <div className="grid-2e" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <section className="c set-sec">
            <h3>{t('Language', 'اللغة')}</h3>
            <p className="muted-s">{t('Arabic uses a right-to-left layout.', 'العربي بيستخدم اتجاه من اليمين للشمال.')}</p>
            <div className="seg" role="group" aria-label={t('Language', 'اللغة')} style={{ display: 'flex', marginTop: 14 }}>
              <button type="button" lang="en" style={{ flex: 1, justifyContent: 'center' }} className={!isAr ? 'is-on' : ''} aria-pressed={!isAr} onClick={() => isAr && switchLang()}>English</button>
              <button type="button" lang="ar" style={{ flex: 1, justifyContent: 'center', fontFamily: 'var(--font-ar)' }} className={isAr ? 'is-on' : ''} aria-pressed={isAr} onClick={() => !isAr && switchLang()}>العربية</button>
            </div>
          </section>
          <section className="c set-sec">
            <h3>{t('Notification preferences', 'تفضيلات الإشعارات')}</h3>
            {([
              ['booking', t('New booking requests', 'طلبات حجز جديدة')],
              ['viewing', t('New viewing requests', 'طلبات معاينة جديدة')],
              ['approval', t('Approval & rejection updates', 'الموافقة والرفض')],
              ['payment', t('Upcoming & overdue rent', 'الإيجار القادم والمتأخر')],
              ['maintenance', t('Maintenance requests', 'طلبات الصيانة')],
            ] as [string, string][]).map(prefRow)}
            <h3 style={{ marginTop: 18, fontSize: 15 }}>{t('Channels', 'طرق الإشعار')}</h3>
            {([
              ['email', t('Email', 'إيميل')],
              ['sms', t('SMS for urgent items', 'SMS للحاجات العاجلة')],
              ['digest', t('Weekly summary', 'ملخص أسبوعي')],
            ] as [string, string][]).map(prefRow)}
          </section>
        </div>

        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <PasswordForm />
          <section className="c set-sec">
            <h3>{t('Account', 'الحساب')}</h3>
            <div className="set-row">
              <span><b>{t('Two-step verification', 'التحقق بخطوتين')}</b><br /><small className="muted-s">{t('Code by SMS when signing in on a new device.', 'كود SMS لما تدخل من جهاز جديد.')}</small></span>
              <span className="switch"><input type="checkbox" aria-label={t('Two-step verification', 'التحقق بخطوتين')} checked={prefs['2fa'] ?? true} onChange={(e) => toggle('2fa', e.target.checked)} /></span>
            </div>
            <div className="set-row">
              <span><b>{t('Download my data', 'تنزيل بياناتي')}</b><br /><small className="muted-s">{t('Properties, rentals and payment records.', 'العقارات والإيجارات والمدفوعات.')} · {t('Not available yet', 'مش متاح لسه')}</small></span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => toast(t('Data export is not available yet', 'تنزيل البيانات مش متاح لسه'), 'info')}><Icon name="upload" size="sm" />{t('Request', 'اطلب')}</button>
            </div>
            <div className="set-row">
              <span><b>{t('Log out', 'تسجيل الخروج')}</b><br /><small className="muted-s">{t('Sign out of your owner account on this device.', 'اخرج من حساب المالك على الجهاز ده.')}</small></span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={logout}><Icon name="logout" size="sm" />{t('Log out', 'خروج')}</button>
            </div>
            <div className="set-row">
              <span><b style={{ color: 'var(--rust)' }}>{t('Close account', 'قفل الحساب')}</b><br /><small className="muted-s">{t('Handled by MAKANZA support after active rentals end.', 'بيتعمل من دعم مكانزا بعد ما الإيجارات الحالية تخلص.')}</small></span>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => toast(t('Support request opened (demo)', 'اتفتح طلب للدعم (تجريبي)'), 'chat')}>{t('Contact support', 'كلّم الدعم')}</button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

type Pw = { cur: string; nw: string; cf: string };
const EMPTY: Pw = { cur: '', nw: '', cf: '' };

/** Password change — UI only; the auth provider handles passwords, nothing is stored here. */
function PasswordForm() {
  const { t } = useI18n();
  const { toast } = useApp();
  const [f, setF] = useState<Pw>(EMPTY);
  const [err, setErr] = useState<Partial<Record<keyof Pw, string>>>({});
  const [loading, run] = useFakeLoad();
  const set = (k: keyof Pw) => (e: { target: { value: string } }) => {
    const v = e.target.value;
    setF((s) => ({ ...s, [k]: v }));
    if (err[k]) setErr((x) => ({ ...x, [k]: undefined }));
  };

  const submit = () => {
    const er: Partial<Record<keyof Pw, string>> = {};
    if (!f.cur) er.cur = t('Enter your current password.', 'اكتب الباسورد الحالي.');
    if (!(f.nw.length >= 8 && /\d/.test(f.nw) && /[a-z]/i.test(f.nw))) er.nw = t('Use 8+ characters with letters and numbers.', 'استخدم ٨ حروف أو أكتر فيها حروف وأرقام.');
    if (f.cf !== f.nw) er.cf = t('Passwords don’t match.', 'الباسورد مش متطابق.');
    setErr(er);
    const first = Object.keys(er)[0];
    if (first) { document.getElementById('pw-' + first)?.focus(); return; }
    run(() => {
      updatePassword(f.cur, f.nw).then(
        () => { setF(EMPTY); toast(t('Password updated', 'الباسورد اتغير'), 'lock'); },
        (e: unknown) => {
          const ae = e instanceof ApiError ? e : null;
          if (ae?.errors.current_password) setErr({ cur: ae.field('current_password') });
          else toast(ae?.field() ?? t('Could not update the password', 'مقدرناش نغير الباسورد'), 'alert');
        },
      );
    });
  };

  return (
    <section className="c set-sec">
      <h3>{t('Change password', 'تغيير الباسورد')}</h3>
      <p className="muted-s">{t('Sent to the MAKANZA API (`PUT /me/password`); passwords are never stored in the browser.', 'بيتبعت لسيرفر مكانزا؛ الباسورد عمره ما بيتخزن في المتصفح.')}</p>
      <form className="stack" style={{ ['--gap' as string]: '14px', marginTop: 14 }} noValidate autoComplete="off" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label={t('Current password', 'الباسورد الحالي')} htmlFor="pw-cur" error={err.cur}>
          <input id="pw-cur" className="input" type="password" autoComplete="current-password" value={f.cur} onChange={set('cur')} />
        </Field>
        <Field label={t('New password', 'الباسورد الجديد')} htmlFor="pw-nw" error={err.nw} hint={t('8+ characters with a number and a letter.', '٨ حروف أو أكتر فيها رقم وحرف.')}>
          <input id="pw-nw" className="input" type="password" autoComplete="new-password" value={f.nw} onChange={set('nw')} />
        </Field>
        <div className="pw-meter" data-s={pwStrength(f.nw)} aria-hidden="true"><i /><i /><i /><i /></div>
        <Field label={t('Confirm new password', 'أكّد الباسورد الجديد')} htmlFor="pw-cf" error={err.cf}>
          <input id="pw-cf" className="input" type="password" autoComplete="new-password" value={f.cf} onChange={set('cf')} />
        </Field>
        <div>
          <button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading}><Icon name="lock" size="sm" />{t('Update password', 'غيّر الباسورد')}</button>
        </div>
      </form>
    </section>
  );
}
