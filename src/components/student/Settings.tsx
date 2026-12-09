'use client';

/* ==========================================================
   Settings (design B2 p-account.js + main.js setLang/prefs/changePw/logout):
   language, notification/privacy preferences, password-change UI (demo — nothing stored), account.
   ========================================================== */
import { updatePassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import Link from 'next/link';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useLangSwitch } from '@/components/layout/Chrome';
import { useSignOut } from '@/components/account/useSignOut';
import { usePortal } from '@/components/portal/StudentPortal';
import { Field, PageHead, useFakeLoad } from '@/components/portal/ui';
import { focusFirstError, pwScore, type Errors } from './account/form';

const gap = (g: string) => ({ '--gap': g }) as CSSProperties;

export function Settings() {
  const { t, isAr } = useI18n();
  const { toast } = useApp();
  const { prefs, actions, db, p, confirm } = usePortal();
  const switchLang = useLangSwitch();
  const signOut = useSignOut();

  const sw = (k: string, label: ReactNode, desc?: ReactNode) => (
    <label className="set-row" style={{ cursor: 'pointer' }}>
      <span><b style={{ fontWeight: 600 }}>{label}</b>{desc && <><br /><small className="muted-s">{desc}</small></>}</span>
      <span className="switch"><input type="checkbox" checked={!!prefs[k]} onChange={(e) => {
        actions.setPref(k, e.target.checked);
        toast(e.target.checked ? t('Turned on', 'اتفعّل') : t('Turned off', 'اتقفل'), 'bell');
      }} /></span>
    </label>
  );
  const setLang = (ar: boolean) => { if (ar !== isAr) switchLang(); };
  const logout = () => confirm({
    title: t('Log out?', 'تخرج؟'), body: t('You’ll need to sign in again to see your portal.', 'هتحتاج تدخل تاني عشان تشوف البوابة.'),
    label: t('Log out', 'خروج'), danger: true, onOk: signOut,
  });

  return (
    <>
      <PageHead title={t('Settings', 'الإعدادات')} sub={t('Language, notifications, privacy and account security.', 'اللغة والإشعارات والخصوصية وأمان الحساب.')} />
      <div className="grid-2e" style={{ alignItems: 'start' }}>
        <div className="stack" style={gap('20px')}>
          <section className="c set-sec">
            <h3>{t('Language', 'اللغة')}</h3>
            <p className="muted-s">{t('Arabic uses a right-to-left layout.', 'العربي بيستخدم اتجاه من اليمين للشمال.')}</p>
            <div className="seg" style={{ display: 'flex', marginTop: 14 }} role="group" aria-label={t('Language', 'اللغة')}>
              <button type="button" lang="en" style={{ flex: 1, justifyContent: 'center' }} className={!isAr ? 'is-on' : ''} aria-pressed={!isAr} onClick={() => setLang(false)}>English</button>
              <button type="button" lang="ar" style={{ flex: 1, justifyContent: 'center', fontFamily: 'var(--font-ar)' }} className={isAr ? 'is-on' : ''} aria-pressed={isAr} onClick={() => setLang(true)}>العربية</button>
            </div>
          </section>
          <section className="c set-sec">
            <h3>{t('Notifications', 'الإشعارات')}</h3>
            {sw('rent', t('Rent reminders', 'تذكير الإيجار'), t('3 days before rent is due', 'قبل الاستحقاق بـ ٣ أيام'))}
            {sw('payments', t('Payment confirmations & updates', 'تأكيد وتحديثات الدفع'))}
            {sw('maintenance', t('Maintenance updates', 'تحديثات الصيانة'))}
            {sw('rental', t('Rental updates', 'تحديثات الإيجار'))}
            {sw('owner', t('Messages from my landlord', 'رسايل المالك'))}
            {sw('system', t('MAKANZA announcements', 'إعلانات مكانزا'))}
            <h3 style={{ marginTop: 16, fontSize: 15 }}>{t('Channels', 'طرق الإشعار')}</h3>
            {sw('email', t('Email', 'إيميل'))}
            {sw('sms', t('SMS for rent and urgent maintenance', 'SMS للإيجار والصيانة العاجلة'))}
          </section>
          <section className="c set-sec">
            <h3>{t('Privacy', 'الخصوصية')}</h3>
            <p className="muted-s">{t('What your roommates can see. Your rent, payments and rental records are never shown to them.', 'زمايلك في السكن يقدروا يشوفوا إيه. إيجارك ومدفوعاتك وسجلاتك عمرها ما بتظهر ليهم.')}</p>
            {sw('showFaculty', t('Show my faculty to roommates', 'اعرض كليتي لزمايلي'))}
            {sw('shareEmail', t('Share my email with roommates', 'شارك إيميلي مع زمايلي'))}
            {sw('sharePhone', t('Share my phone with roommates', 'شارك رقمي مع زمايلي'))}
          </section>
        </div>
        <div className="stack" style={gap('20px')}>
          <section className="c set-sec">
            <h3>{t('Change password', 'تغيير الباسورد')}</h3>
            <p className="muted-s">{t('Interface only — passwords are handled by the secure sign-in service and never stored in this page.', 'واجهة بس — الباسورد بيتعامل معاه نظام الدخول الآمن ومش بيتخزن هنا.')}</p>
            <PasswordForm />
          </section>
          <section className="c set-sec">
            <h3>{t('Account', 'الحساب')}</h3>
            <div className="set-row">
              <span><b style={{ fontWeight: 600 }}>{t('Sign-in email', 'إيميل الدخول')}</b><br /><small className="muted-s" dir="ltr">{db.student.email}</small></span>
              <Link href={p('profile')} className="btn btn-ghost btn-sm">{t('Edit', 'تعديل')}</Link>
            </div>
            {sw('twofa', t('Two-step verification', 'التحقق بخطوتين'), t('SMS code on new devices', 'كود SMS على الأجهزة الجديدة'))}
            <div className="set-row">
              <span><b style={{ fontWeight: 600 }}>{t('Download my data', 'تنزيل بياناتي')}</b><br /><small className="muted-s">{t('Profile, rentals, payments and requests', 'الملف والإيجارات والمدفوعات والطلبات')} · {t('Not available yet', 'مش متاح لسه')}</small></span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => toast(t('Data export is not available yet', 'تنزيل البيانات مش متاح لسه'), 'info')}><Icon name="upload" size="sm" />{t('Request', 'اطلب')}</button>
            </div>
            <div className="set-row">
              <span><b style={{ fontWeight: 600 }}>{t('Log out', 'تسجيل الخروج')}</b><br /><small className="muted-s">{t('Sign out of this device', 'اخرج من الجهاز ده')}</small></span>
              <button type="button" className="btn btn-danger btn-sm" onClick={logout}><Icon name="logout" size="sm" />{t('Log out', 'خروج')}</button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

/** Password-change UI only — values stay in component state and are cleared after the demo "send". */
function PasswordForm() {
  const { t } = useI18n();
  const { toast } = useApp();
  const form = useRef<HTMLFormElement>(null);
  const [loading, run] = useFakeLoad();
  const [d, setD] = useState({ cur: '', nw: '', cf: '' });
  const [er, setEr] = useState<Errors>({});
  type K = keyof typeof d;
  const bind = (k: K, autoComplete: string) => ({
    id: 'pw-' + k, name: k, type: 'password', className: 'input', autoComplete, value: d[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      setD((x) => ({ ...x, [k]: v }));
      if (er[k]) setEr(({ [k]: _drop, ...rest }) => rest);
    },
  });
  const submit = () => {
    const e: Errors = {};
    if (!d.cur) e.cur = t('Enter your current password.', 'اكتب الباسورد الحالي.');
    if (!(d.nw.length >= 8 && /\d/.test(d.nw) && /[a-z]/i.test(d.nw))) e.nw = t('Use 8+ characters with letters and numbers.', 'استخدم ٨ حروف أو أكتر فيها حروف وأرقام.');
    if (d.cf !== d.nw) e.cf = t('Passwords don’t match.', 'الباسورد مش متطابق.');
    setEr(e);
    if (Object.keys(e).length) { focusFirstError(form.current); return; }
    run(() => {
      updatePassword(d.cur, d.nw).then(
        () => { setD({ cur: '', nw: '', cf: '' }); toast(t('Password updated', 'الباسورد اتغير'), 'lock'); },
        (e2: unknown) => {
          const ae = e2 instanceof ApiError ? e2 : null;
          if (ae?.errors.current_password) setEr({ cur: ae.field('current_password') ?? '' });
          else toast(ae?.field() ?? t('Could not update the password', 'مقدرناش نغير الباسورد'), 'alert');
        },
      );
    });
  };
  return (
    <form ref={form} className="stack" style={{ ...gap('14px'), marginTop: 14 }} noValidate autoComplete="off" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label={t('Current password', 'الباسورد الحالي')} htmlFor="pw-cur" error={er.cur}><input {...bind('cur', 'current-password')} /></Field>
      <Field label={t('New password', 'الباسورد الجديد')} htmlFor="pw-nw" error={er.nw} hint={t('8+ characters with letters and numbers.', '٨ حروف أو أكتر فيها حروف وأرقام.')}>
        <input {...bind('nw', 'new-password')} />
      </Field>
      <div className="pw-meter" data-s={pwScore(d.nw)} id="pwm" aria-hidden="true"><i /><i /><i /><i /></div>
      <Field label={t('Confirm new password', 'أكّد الباسورد')} htmlFor="pw-cf" error={er.cf}><input {...bind('cf', 'new-password')} /></Field>
      <div><button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`}><Icon name="lock" size="sm" />{t('Update password', 'غيّر الباسورد')}</button></div>
    </form>
  );
}
