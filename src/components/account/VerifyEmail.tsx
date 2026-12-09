'use client';

/* Verify email (D68/D69): opened from the emailed link `/verify-email?id&hash&expires&signature`;
   forwards the signed parts to `GET /email/verify/{id}/{hash}`. Nothing is shown as verified unless the API says so. */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell } from './AuthShell';
import { verifyEmail } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { DASHBOARD_PATH } from '@/lib/auth';

type State = 'checking' | 'done' | 'invalid' | 'error';

export function VerifyEmail() {
  const { i18n, user, refreshUser } = useApp();
  const { t, href } = i18n;
  const sp = useSearchParams();
  const parts = { id: sp.get('id') ?? '', hash: sp.get('hash') ?? '', expires: sp.get('expires') ?? '', signature: sp.get('signature') ?? '' };
  const complete = Object.values(parts).every(Boolean);
  const [state, setState] = useState<State>(complete ? 'checking' : 'invalid');
  const sent = useRef(false);

  useEffect(() => {
    if (!complete || sent.current) return;
    sent.current = true; // one request even when effects run twice in development
    verifyEmail(parts).then(
      () => { setState('done'); refreshUser().catch(() => undefined); /* verified either way; the header updates on the next page load */ },
      // 403: wrong/expired signature or hash; 404: unknown user; 429: too many tries.
      (e) => setState(e instanceof ApiError && [403, 404].includes(e.status) ? 'invalid' : 'error'),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);

  const next = user ? href(DASHBOARD_PATH[user.role]) : href('/signin');
  return (
    <AuthShell art="street">
      {state === 'checking' && <>
        <h1 className="h2">{t('Verifying your email…', 'بنأكد إيميلك…')}</h1>
        <p className="muted" role="status">{t('This takes a moment.', 'ثانية واحدة.')}</p>
      </>}
      {state === 'done' && <>
        <h1 className="h2"><Icon name="check" /> {t('Email verified', 'الإيميل اتأكد')}</h1>
        <p className="muted" role="status">{t('Your email address is confirmed.', 'عنوان إيميلك اتأكد.')}</p>
        <Link href={next} className="btn btn-primary btn-lg btn-block" style={{ marginTop: 24 }}>{user ? t('Go to my dashboard', 'روح للوحة التحكم') : t('Sign in', 'ادخل')}</Link>
      </>}
      {state === 'invalid' && <>
        <h1 className="h2">{t('This link is invalid or has expired', 'اللينك ده مش صالح أو خلص')}</h1>
        <p className="muted" role="alert">{t('Sign in and ask for a new verification email from your account.', 'ادخل واطلب إيميل تأكيد جديد من حسابك.')}</p>
        <Link href={next} className="btn btn-primary btn-lg btn-block" style={{ marginTop: 24 }}>{user ? t('Go to my dashboard', 'روح للوحة التحكم') : t('Sign in', 'ادخل')}</Link>
      </>}
      {state === 'error' && <>
        <h1 className="h2">{t('We couldn’t verify your email', 'مقدرناش نأكد إيميلك')}</h1>
        <p className="muted" role="alert">{t('Something went wrong. Open the link again in a minute.', 'حصلت مشكلة. افتح اللينك تاني بعد دقيقة.')}</p>
      </>}
    </AuthShell>
  );
}
