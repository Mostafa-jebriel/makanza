'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { ImgName } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { RoofFrame } from '@/components/ui';
import { useI18n } from '@/components/providers/AppProvider';

/** Split auth layout: photo + welcome copy on one side, the form box on the other (prototype authShell). */
export function AuthShell({ art = 'cooking', children }: { art?: ImgName; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="auth">
      <div className="auth-art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgSrc(art)} alt="" />
        <div className="auth-art-copy">
          <RoofFrame stroke="#E8A33D" /* Saffron */ />
          <h2 className="h2">{t('Welcome home.', 'أهلاً بيك في بيتك.')}</h2>
          <p style={{ color: 'var(--sand)', maxWidth: 420 }}>
            {t('Save places you love, request viewings and follow every step — all in one place.', 'احفظ الأماكن اللي بتحبها، واطلب معاينات، وتابع كل خطوة — من مكان واحد.')}
          </p>
        </div>
      </div>
      <div className="auth-form"><div className="auth-box">{children}</div></div>
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return <span className="err" id={id}><Icon name="alert" size="xs" />{children}</span>;
}

type InputBind = {
  name: string;
  value: string;
  ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: { target: { value: string } }) => void;
  'aria-invalid'?: boolean;
};

/** Password input with show/hide toggle (prototype pwField). */
export function PasswordField({ id, label, bind, className, autoComplete = 'current-password', hint }: {
  id: string; label: string; bind: InputBind; className: string; autoComplete?: string; hint?: ReactNode;
}) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="input-group" style={{ position: 'relative' }}>
        <Icon name="lock" />
        <input className="input" id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} required minLength={8}
          style={{ paddingInlineEnd: 52 }} aria-describedby={`${id}-err`} {...bind} />
        <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-pressed={show}
          style={{ position: 'absolute', insetInlineEnd: 2, top: 2 }} aria-label={t('Show password', 'اظهر الباسورد')}>
          <Icon name={show ? 'eyeOff' : 'eye'} size="sm" />
        </button>
      </div>
      {hint}
      <FieldError id={`${id}-err`}>{t('At least 8 characters.', 'على الأقل ٨ حروف.')}</FieldError>
    </div>
  );
}

/** Egyptian mobile number with country code (prototype phoneField). */
export function PhoneField({ id = 'phone', bind, className }: { id?: string; bind: InputBind; className: string }) {
  const { t } = useI18n();
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{t('Mobile number', 'رقم الموبايل')}</label>
      <div className="phone-row">
        <select className="select" aria-label={t('Country code', 'كود الدولة')}><option>🇪🇬 +20</option></select>
        <input className="input" id={id} inputMode="tel" placeholder="10 1234 5678" autoComplete="tel" required {...bind} />
      </div>
      <FieldError>{t('Enter a valid Egyptian mobile number.', 'اكتب رقم موبايل مصري صحيح.')}</FieldError>
    </div>
  );
}

/** "Sign in | Create account" switch at the top of both auth pages. */
export function AuthSwitch({ active }: { active: 'signin' | 'signup' }) {
  const { t, href } = useI18n();
  return (
    <nav className="seg auth-switch" aria-label={t('Account', 'الحساب')}>
      <Link href={href('/signin')} className={active === 'signin' ? 'is-on' : ''} aria-current={active === 'signin' ? 'page' : undefined}>{t('Sign in', 'تسجيل الدخول')}</Link>
      <Link href={href('/signup')} className={active === 'signup' ? 'is-on' : ''} aria-current={active === 'signup' ? 'page' : undefined}>{t('Create account', 'حساب جديد')}</Link>
    </nav>
  );
}
