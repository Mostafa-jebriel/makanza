'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell, FieldError } from './AuthShell';
import { useForm, useSubmit } from './useForm';
import { forgotPassword } from '@/lib/api/auth';
import { gap } from './style';

export function ForgotPassword() {
  const { i18n, toast } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  const form = useForm({ email: { required: true, kind: 'email' } });
  const [loading, run] = useSubmit();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.validate()) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    // POST /forgot-password always answers 200 (no account enumeration); the email holds the reset link.
    run(async () => {
      try {
        await forgotPassword(form.values.email ?? '');
        toast(t('If an account exists, a reset link was sent to your email', 'لو الحساب موجود، لينك تغيير الباسورد اتبعت على إيميلك'), 'mail');
        router.push(href('/signin'));
      } catch {
        toast(t('Could not send the link. Try again later.', 'مقدرناش نبعت اللينك. جرّب تاني بعدين.'), 'alert');
      }
    });
  };

  return (
    <AuthShell art="keys">
      <Link href={href('/signin')} className="link" style={{ marginBottom: 24 }}><Icon name="arrowL" size="sm" />{t('Back to sign in', 'رجوع للدخول')}</Link>
      <h1 className="h2">{t('Reset your password', 'غيّر الباسورد')}</h1>
      <p className="muted">{t('Enter your email and we’ll send you a link to reset it.', 'اكتب إيميلك وهنبعتلك لينك تغيّر بيه الباسورد.')}</p>
      <form className="stack" noValidate style={gap(16, { marginTop: 24 })} onSubmit={onSubmit}>
        <div className={form.fieldClass('email')}>
          <label className="label" htmlFor="email">{t('Email', 'الإيميل')}</label>
          <div className="input-group"><Icon name="mail" /><input className="input" id="email" type="email" dir="ltr" autoComplete="email" required {...form.bind('email')} /></div>
          <FieldError>{t('Enter a valid email address.', 'اكتب إيميل صحيح.')}</FieldError>
        </div>
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" aria-busy={loading}>{t('Send reset link', 'ابعت اللينك')}</button>
      </form>
    </AuthShell>
  );
}
