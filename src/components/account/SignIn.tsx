'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell, AuthSwitch, FieldError, PasswordField, PhoneField } from './AuthShell';
import { DASHBOARD_PATH, type Role } from '@/lib/auth';
import { ApiError } from '@/lib/api/client';

/** Test-account shortcuts: shown in development, or in a build with NEXT_PUBLIC_SHOW_TEST_ACCOUNTS=1. */
const SHOW_TEST_ACCOUNTS = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_SHOW_TEST_ACCOUNTS === '1';
/** Local backend demo accounts (backend `DevDemoDataSeeder`, docs/DEMO_DATA.md) — local/testing databases only. */
const TEST_ACCOUNTS: Record<Role, string> = { student: 'tenant@makanza.local', owner: 'landlord@makanza.local', admin: 'admin@makanza.local' };
const TEST_PASSWORD = 'Password123!';
import { useForm, useSubmit } from './useForm';
import { gap } from './style';

export function SignIn() {
  const { i18n, login, toast } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  // The API signs in by email only (POST /login); the mobile tab explains that.
  const [mode, setMode] = useState<'phone' | 'email'>('email');
  const form = useForm({ phone: { required: true, kind: 'phone' }, email: { required: true, kind: 'email' }, password: { required: true, minLength: 8, kind: 'password' } });
  const [loading, run] = useSubmit();
  const [failed, setFailed] = useState<string | false>(false);
  const [remember, setRemember] = useState(true);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'phone') { toast(t('Sign-in with a mobile number is not available yet — use your email.', 'الدخول برقم الموبايل لسه مش متاح — استخدم الإيميل.'), 'info'); setMode('email'); return; }
    if (!form.validate(['email', 'password'])) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    run(async () => {
      try {
        const u = await login(form.values.email ?? '', form.values.password ?? '', remember);
        setFailed(false);
        router.push(href(DASHBOARD_PATH[u.role]));
        toast(t(`Welcome back, ${u.first}!`, `نورت يا ${u.first}!`), 'check');
      } catch (err) {
        const e2 = err instanceof ApiError ? err : null;
        setFailed(e2?.code === 'account_suspended' || e2?.code === 'account_blocked'
          ? e2.message
          : e2?.status === 429 ? t('Too many attempts. Try again in a minute.', 'محاولات كتير. جرّب كمان دقيقة.')
            : e2?.status === 0 ? t('Cannot reach the server.', 'مش قادرين نوصل للسيرفر.')
              : t('Email or password is incorrect.', 'الإيميل أو الباسورد غلط.'));
        form.focus('password');
      }
    });
  };
  const fillTestAccount = (role: Role) => {
    setMode('email'); form.set('email', TEST_ACCOUNTS[role]); form.set('password', TEST_PASSWORD); setFailed(false);
  };
  const roleLabel: Record<Role, string> = { student: t('Student', 'طالب'), owner: t('Property owner', 'صاحب عقار'), admin: t('Admin', 'أدمن') };

  return (
    <AuthShell>
      <AuthSwitch active="signin" />
      <h1 className="h2">{t('Sign in', 'تسجيل الدخول')}</h1>
      <p className="muted">{t('Good to see you again.', 'نورت تاني.')}</p>
      <div className="auth-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'phone'} className={mode === 'phone' ? 'is-on' : ''} onClick={() => setMode('phone')}>
          <Icon name="phone" size="xs" /> {t('Mobile', 'موبايل')}
        </button>
        <button type="button" role="tab" aria-selected={mode === 'email'} className={mode === 'email' ? 'is-on' : ''} onClick={() => setMode('email')}>
          <Icon name="mail" size="xs" /> {t('Email', 'إيميل')}
        </button>
      </div>
      <form className="stack" noValidate style={gap(16)} onSubmit={onSubmit}>
        {mode === 'phone' ? (
          <>
            <PhoneField bind={form.bind('phone')} className={form.fieldClass('phone')} />
            <p className="hint" style={{ margin: 0 }}><Icon name="info" size="xs" /> {t('Mobile sign-in is coming soon. Please use your email for now.', 'الدخول بالموبايل قريباً. استخدم الإيميل دلوقتي.')}</p>
          </>
        ) : (
          <div className={form.fieldClass('email')}>
            <label className="label" htmlFor="email">{t('Email', 'الإيميل')}</label>
            <div className="input-group"><Icon name="mail" /><input className="input" id="email" type="email" autoComplete="email" required {...form.bind('email')} /></div>
            <FieldError>{t('Enter a valid email address.', 'اكتب إيميل صحيح.')}</FieldError>
          </div>
        )}
        {failed && (
          <p className="notice notice-danger" role="alert" style={{ margin: 0 }}>
            <Icon name="alert" size="sm" />{failed}
          </p>
        )}
        <PasswordField id="password" label={t('Password', 'الباسورد')} bind={form.bind('password')} className={form.fieldClass('password')} />
        <div className="row between">
          <label className="check" style={{ fontSize: 14 }}><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{t('Keep me signed in', 'خليني مسجل')}</label>
          <Link href={href('/forgot-password')} className="link" style={{ fontSize: 14 }}>{t('Forgot password?', 'نسيت الباسورد؟')}</Link>
        </div>
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" aria-busy={loading}>{t('Sign in', 'دخول')}</button>
      </form>
      {SHOW_TEST_ACCOUNTS && (
        <div className="test-accounts">
          <b>{t('Test accounts (development only)', 'حسابات تجريبية (للتطوير بس)')}</b>
          <div className="row wrap" style={gap(8)}>
            {(['student', 'owner', 'admin'] as Role[]).map((r) => (
              <button key={r} type="button" className="chip chip-sm" onClick={() => fillTestAccount(r)}>{roleLabel[r]}</button>
            ))}
          </div>
        </div>
      )}
      <p className="muted" style={{ textAlign: 'center', marginTop: 24, fontSize: 14.5 }}>
        {t('New to MAKANZA?', 'أول مرة على مكانزا؟')} <Link href={href('/signup')} className="link">{t('Create an account', 'اعمل حساب')}</Link>
      </p>
    </AuthShell>
  );
}
