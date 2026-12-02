'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell, PhoneField } from './AuthShell';
import { useFakeSubmit, useForm } from './useForm';
import { gap } from './style';

export function ForgotPassword() {
  const { i18n, toast } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  const form = useForm({ phone: { required: true, kind: 'phone' } });
  const [loading, run] = useFakeSubmit();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.validate()) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    run(() => { router.push(href('/verify')); toast(t('Reset code sent', 'كود التغيير اتبعت'), 'chat'); });
  };

  return (
    <AuthShell art="keys">
      <Link href={href('/signin')} className="link" style={{ marginBottom: 24 }}><Icon name="arrowL" size="sm" />{t('Back to sign in', 'رجوع للدخول')}</Link>
      <h1 className="h2">{t('Reset your password', 'غيّر الباسورد')}</h1>
      <p className="muted">{t('Enter your mobile number and we’ll send you a code to reset it.', 'اكتب رقم موبايلك وهنبعتلك كود تغيّر بيه الباسورد.')}</p>
      <form className="stack" noValidate style={gap(16, { marginTop: 24 })} onSubmit={onSubmit}>
        <PhoneField bind={form.bind('phone')} className={form.fieldClass('phone')} />
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" aria-busy={loading}>{t('Send code', 'ابعت الكود')}</button>
      </form>
    </AuthShell>
  );
}
