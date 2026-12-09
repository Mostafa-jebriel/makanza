'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell, AuthSwitch, FieldError, PasswordField, PhoneField } from './AuthShell';
import { shake, useForm, useSubmit } from './useForm';
import { ApiError } from '@/lib/api/client';
import { DASHBOARD_PATH } from '@/lib/auth';
import { gap } from './style';

/** Password strength 0–4, same scoring as the prototype. */
const pwScore = (v: string) => {
  let s = 0;
  if (v.length >= 8) s++;
  if (/\d/.test(v)) s++;
  if (/[A-Z]/.test(v) || /[^\w]/.test(v)) s++;
  if (v.length >= 12) s++;
  return v ? Math.max(1, s) : 0;
};

export function SignUp({ initialRole = 'student', initialRef = '' }: { initialRole?: 'student' | 'owner'; initialRef?: string }) {
  const { i18n, toast, register } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  const form = useForm({
    first: { required: true }, last: { required: true },
    phone: { required: true, kind: 'phone' }, email: { required: true, kind: 'email' }, newpw: { required: true, minLength: 8, kind: 'password' },
  });
  const [role, setRole] = useState<'student' | 'owner'>(initialRole);
  const [terms, setTerms] = useState(false);
  const [refCode, setRefCode] = useState(initialRef);
  const termsRef = useRef<HTMLLabelElement>(null);
  const [loading, run] = useSubmit();

  const score = pwScore(form.values.newpw ?? '');
  const pwHints = [
    t('Use 8+ characters with a number.', 'استخدم ٨ حروف أو أكتر ومعاهم رقم.'),
    t('Weak', 'ضعيف'), t('Okay', 'مقبول'), t('Good', 'كويس'), t('Strong', 'قوي'),
  ];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const fieldsOk = form.validate();
    if (!terms) shake(termsRef.current);
    if (!fieldsOk || !terms) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    const v = form.values;
    run(async () => {
      try {
        const u = await register({
          name: `${v.first.trim()} ${v.last.trim()}`, email: v.email.trim().toLowerCase(), password: v.newpw,
          role: role === 'owner' ? 'landlord' : 'tenant', phone: v.phone ? `+20${v.phone.replace(/\D/g, '').replace(/^0/, '')}` : undefined, locale: i18n.lang,
          referral_code: role === 'student' && refCode.trim() ? refCode.trim() : undefined,
        });
        // The API emails a verification link; students then complete their profile, owners land on their dashboard.
        router.push(href(u.role === 'student' ? '/profile-setup' : DASHBOARD_PATH[u.role]));
        toast(t('Account created — check your email to verify it', 'الحساب اتعمل — راجع إيميلك عشان تأكده'), 'mail');
      } catch (err) {
        const e2 = err instanceof ApiError ? err : null;
        if (e2?.errors.email) {
          form.focus('email');
          toast(t('An account with this email already exists — sign in instead.', 'فيه حساب بالإيميل ده — ادخل بيه.'), 'alert', [href('/signin'), t('Sign in', 'ادخل')]);
        } else if (e2?.errors.referral_code) {
          document.getElementById('su-ref')?.focus();
          toast(t('This referral code is not valid — check it or leave it empty.', 'كود الدعوة ده مش صالح — راجعه أو سيبه فاضي.'), 'alert');
        } else if (e2?.errors.password) {
          form.focus('newpw'); toast(e2.field('password') ?? '', 'alert');
        } else {
          toast(e2?.field() ?? e2?.message ?? t('Something went wrong', 'حصلت مشكلة'), 'alert');
        }
      }
    });
  };

  const reqErr = <FieldError>{t('Required', 'مطلوب')}</FieldError>;
  return (
    <AuthShell art={role === 'owner' ? 'keys' : 'twin'}>
      <AuthSwitch active="signup" />
      <h1 className="h2">{role === 'owner' ? t('List your property on MAKANZA', 'اعرض عقارك على مكانزا') : t('Create your account', 'اعمل حسابك')}</h1>
      <p className="muted">{role === 'owner'
        ? t('Create an owner account to list rooms, beds and flats and manage requests.', 'اعمل حساب مالك عشان تعرض الأوض والسراير والشقق وتتابع الطلبات.')
        : t('It takes less than a minute.', 'مش هياخد دقيقة.')}</p>
      <form className="stack" noValidate style={gap(16, { marginTop: 24 })} onSubmit={onSubmit}>
        <div className="field">
          <span className="label" id="role-label">{t('I’m registering as', 'بسجل كـ')}</span>
          <div className="seg role-seg" role="radiogroup" aria-labelledby="role-label">
            <button type="button" className={role === 'student' ? 'is-on' : ''} role="radio" aria-checked={role === 'student'} onClick={() => setRole('student')}>
              <Icon name="cap" size="sm" />{t('Student', 'طالب')}
            </button>
            <button type="button" className={role === 'owner' ? 'is-on' : ''} role="radio" aria-checked={role === 'owner'} onClick={() => setRole('owner')}>
              <Icon name="key" size="sm" />{t('Property owner', 'صاحب عقار')}
            </button>
          </div>
        </div>
        <div className="form-grid" style={{ gap: 12 }}>
          <div className={form.fieldClass('first')}>
            <label className="label" htmlFor="first">{t('First name', 'الاسم الأول')}</label>
            <input className="input" id="first" autoComplete="given-name" required {...form.bind('first')} />{reqErr}
          </div>
          <div className={form.fieldClass('last')}>
            <label className="label" htmlFor="last">{t('Last name', 'اسم العيلة')}</label>
            <input className="input" id="last" autoComplete="family-name" required {...form.bind('last')} />{reqErr}
          </div>
        </div>
        <PhoneField bind={form.bind('phone')} className={form.fieldClass('phone')} />
        <div className={form.fieldClass('email')}>
          <label className="label" htmlFor="email">{t('Email', 'الإيميل')}</label>
          <div className="input-group"><Icon name="mail" /><input className="input" id="email" type="email" dir="ltr" autoComplete="email" required {...form.bind('email')} /></div>
          <FieldError>{t('Enter a valid email address.', 'اكتب إيميل صحيح.')}</FieldError>
        </div>
        <PasswordField
          id="newpw" label={t('Password', 'الباسورد')} autoComplete="new-password" bind={form.bind('newpw')} className={form.fieldClass('newpw')}
          hint={<>
            <div className="pw-meter" data-s={score} aria-hidden="true"><i /><i /><i /><i /></div>
            <span className="hint" aria-live="polite">{pwHints[score]}</span>
          </>}
        />
        {role === 'student' && (
          <div className="field">
            <label className="label" htmlFor="su-ref">{t('Referral code (optional)', 'كود دعوة (اختياري)')}</label>
            <input className="input" id="su-ref" name="referral_code" dir="ltr" maxLength={20} autoComplete="off" style={{ textTransform: 'uppercase' }}
              value={refCode} onChange={(e) => setRefCode(e.target.value)} />
          </div>
        )}
        <label className="check" style={{ fontSize: 14 }} ref={termsRef}>
          <input type="checkbox" required name="terms" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          {t('I agree to the Terms & Privacy Policy', 'موافق على الشروط وسياسة الخصوصية')}
        </label>
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" aria-busy={loading}>{t('Create account', 'اعمل الحساب')}</button>
      </form>
      <p className="muted" style={{ textAlign: 'center', marginTop: 24, fontSize: 14.5 }}>
        {t('Already have an account?', 'عندك حساب؟')} <Link href={href('/signin')} className="link">{t('Sign in', 'ادخل')}</Link>
      </p>
    </AuthShell>
  );
}
