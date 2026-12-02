'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell, AuthSwitch, FieldError, PasswordField, PhoneField } from './AuthShell';
import { DASHBOARD_PATH, DEMO_ACCOUNTS, type Role } from '@/lib/auth';

/** Test-account shortcuts: shown in development, or in a build with NEXT_PUBLIC_SHOW_TEST_ACCOUNTS=1. */
const SHOW_TEST_ACCOUNTS = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_SHOW_TEST_ACCOUNTS === '1';
import { useFakeSubmit, useForm } from './useForm';
import { gap } from './style';

export function SignIn() {
  const { i18n, signIn, login, toast } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  const [mode, setMode] = useState<'phone' | 'email'>('phone');
  const form = useForm({ phone: { required: true, kind: 'phone' }, email: { required: true, kind: 'email' }, password: { required: true, minLength: 8, kind: 'password' } });
  const [loading, run] = useFakeSubmit();
  const [failed, setFailed] = useState(false);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.validate([mode, 'password'])) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    run(() => {
      const u = login(mode, form.values[mode] ?? '', form.values.password ?? '');
      if (!u) { setFailed(true); form.focus('password'); return; }
      setFailed(false);
      router.push(href(DASHBOARD_PATH[u.role]));
      toast(t(`Welcome back, ${u.first}!`, `نورت يا ${u.first}!`), 'check');
    });
  };
  const demoLogin = () => { signIn(); router.push(href('/dashboard')); };
  const fillTestAccount = (role: Role) => {
    const a = DEMO_ACCOUNTS.find((x) => x.role === role)!;
    setMode('email'); form.set('email', a.email); form.set('password', a.password); setFailed(false);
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
          <PhoneField bind={form.bind('phone')} className={form.fieldClass('phone')} />
        ) : (
          <div className={form.fieldClass('email')}>
            <label className="label" htmlFor="email">{t('Email', 'الإيميل')}</label>
            <div className="input-group"><Icon name="mail" /><input className="input" id="email" type="email" autoComplete="email" required {...form.bind('email')} /></div>
            <FieldError>{t('Enter a valid email address.', 'اكتب إيميل صحيح.')}</FieldError>
          </div>
        )}
        {failed && (
          <p className="notice notice-danger" role="alert" style={{ margin: 0 }}>
            <Icon name="alert" size="sm" />{t('Email/mobile or password is incorrect.', 'الإيميل/الموبايل أو الباسورد غلط.')}
          </p>
        )}
        <PasswordField id="password" label={t('Password', 'الباسورد')} bind={form.bind('password')} className={form.fieldClass('password')} />
        <div className="row between">
          <label className="check" style={{ fontSize: 14 }}><input type="checkbox" defaultChecked />{t('Keep me signed in', 'خليني مسجل')}</label>
          <Link href={href('/forgot-password')} className="link" style={{ fontSize: 14 }}>{t('Forgot password?', 'نسيت الباسورد؟')}</Link>
        </div>
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" aria-busy={loading}>{t('Sign in', 'دخول')}</button>
      </form>
      <div className="divider">{t('or', 'أو')}</div>
      <Link href={href('/verify')} className="btn btn-outline btn-block"><Icon name="chat" size="sm" />{t('Send me a one-time code instead', 'ابعتلي كود مرة واحدة بدل كده')}</Link>
      <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={demoLogin}><Icon name="sparkle" size="sm" />{t('Continue as demo student', 'كمّل كطالب تجريبي')}</button>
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
