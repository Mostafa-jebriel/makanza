'use client';

/* Reset password (D69): opened from the emailed link `/reset-password?token=…&email=…` → `POST /reset-password`. */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell, FieldError, PasswordField } from './AuthShell';
import { useForm, useSubmit } from './useForm';
import { resetPassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { gap } from './style';

export function ResetPassword() {
  const { i18n, toast } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  const sp = useSearchParams();
  const token = sp.get('token') ?? '';
  const form = useForm(
    { email: { required: true, kind: 'email' }, newpw: { required: true, minLength: 8, kind: 'password' }, confirm: { required: true, minLength: 8, kind: 'password' } },
    { email: sp.get('email') ?? '' },
  );
  const [mismatch, setMismatch] = useState(false);
  const [loading, run] = useSubmit();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.validate()) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    if (form.values.newpw !== form.values.confirm) { setMismatch(true); form.focus('confirm'); return; }
    run(async () => {
      try {
        await resetPassword({ token, email: (form.values.email ?? '').trim().toLowerCase(), password: form.values.newpw ?? '' });
        toast(t('Password changed — sign in with your new password', 'الباسورد اتغيّر — ادخل بالباسورد الجديد'), 'check');
        router.push(href('/signin'));
      } catch (err) {
        // 422: the token is invalid/expired (reported on `email`) or the password is rejected.
        toast(err instanceof ApiError ? err.field() ?? err.message : t('Could not change the password. Try again later.', 'مقدرناش نغيّر الباسورد. جرّب تاني بعدين.'), 'alert');
      }
    });
  };

  if (!token) return (
    <AuthShell art="keys">
      <h1 className="h2">{t('This link is incomplete', 'اللينك ده ناقص')}</h1>
      <p className="muted">{t('Open the reset link from your email again, or ask for a new one.', 'افتح لينك تغيير الباسورد من إيميلك تاني، أو اطلب لينك جديد.')}</p>
      <Link href={href('/forgot-password')} className="btn btn-primary btn-lg btn-block" style={{ marginTop: 24 }}>{t('Send a new link', 'ابعت لينك جديد')}</Link>
    </AuthShell>
  );

  return (
    <AuthShell art="keys">
      <Link href={href('/signin')} className="link" style={{ marginBottom: 24 }}><Icon name="arrowL" size="sm" />{t('Back to sign in', 'رجوع للدخول')}</Link>
      <h1 className="h2">{t('Choose a new password', 'اختار باسورد جديد')}</h1>
      <p className="muted">{t('Use at least 8 characters.', 'استخدم ٨ حروف على الأقل.')}</p>
      <form className="stack" noValidate style={gap(16, { marginTop: 24 })} onSubmit={onSubmit}>
        <div className={form.fieldClass('email')}>
          <label className="label" htmlFor="email">{t('Email', 'الإيميل')}</label>
          <div className="input-group"><Icon name="mail" /><input className="input" id="email" type="email" dir="ltr" autoComplete="email" required {...form.bind('email')} /></div>
          <FieldError>{t('Enter a valid email address.', 'اكتب إيميل صحيح.')}</FieldError>
        </div>
        <PasswordField id="newpw" label={t('New password', 'الباسورد الجديد')} autoComplete="new-password" bind={form.bind('newpw')} className={form.fieldClass('newpw')} />
        <div onChange={() => setMismatch(false)}>
          <PasswordField id="confirm" label={t('Confirm new password', 'أكد الباسورد الجديد')} autoComplete="new-password" bind={form.bind('confirm')}
            className={form.fieldClass('confirm', mismatch ? 'has-error' : '')} />
          {mismatch && <p className="hint" role="alert" style={{ color: 'var(--rust)' }}>{t('The passwords don’t match.', 'الباسوردين مش زي بعض.')}</p>}
        </div>
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" aria-busy={loading}>{t('Change password', 'غيّر الباسورد')}</button>
      </form>
    </AuthShell>
  );
}
