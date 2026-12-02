'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell } from './AuthShell';
import { useFakeSubmit } from './useForm';
import { DASHBOARD_PATH } from '@/lib/auth';

const LEN = 6;
const RESEND_S = 30;

export function Verify() {
  const { i18n, toast, user } = useApp();
  const { t, href } = i18n;
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(() => Array(LEN).fill(''));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const [left, setLeft] = useState(RESEND_S);
  const [round, setRound] = useState(0);
  const [loading, run] = useFakeSubmit();

  // Focus the first box on arrival.
  useEffect(() => {
    const id = setTimeout(() => boxes.current[0]?.focus(), 100);
    return () => clearTimeout(id);
  }, []);

  // Resend countdown (restarts each time a new code is sent).
  useEffect(() => {
    const id = setInterval(() => setLeft((s) => { if (s <= 1) { clearInterval(id); return 0; } return s - 1; }), 1000);
    return () => clearInterval(id);
  }, [round]);

  const setDigit = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, '').slice(-1);
    setDigits((d) => d.map((x, k) => (k === i ? v : x)));
    if (v) boxes.current[i + 1]?.focus();
  };
  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i]) boxes.current[i - 1]?.focus();
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, LEN);
    if (!d) return;
    e.preventDefault();
    setDigits(Array.from({ length: LEN }, (_, k) => d[k] || ''));
    boxes.current[Math.min(d.length, LEN - 1)]?.focus();
  };
  const resend = () => { toast(t('New code sent', 'اتبعت كود جديد'), 'chat'); setLeft(RESEND_S); setRound((r) => r + 1); };

  const ph = user?.phone ?? '1012344821';
  const maskedPhone = `+20 ${ph.slice(0, 2)} •••• ${ph.slice(-4)}`;
  const complete = digits.every(Boolean);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!complete) return;
    // Students continue to profile setup; owners/admins go straight to their dashboard.
    const next = user && user.role !== 'student' ? DASHBOARD_PATH[user.role] : '/profile-setup';
    run(() => { router.push(href(next)); toast(t('Number verified', 'الرقم اتأكد'), 'verified'); });
  };

  return (
    <AuthShell art="street">
      <span className="fc-ic" style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--saffron-20)', color: 'var(--rust)', display: 'grid', placeItems: 'center', marginBottom: 20 }}>
        <Icon name="phone" size="lg" />
      </span>
      <h1 className="h2">{t('Verify your number', 'أكّد رقمك')}</h1>
      <p className="muted">{t('We sent a 6-digit code to', 'بعتنا كود من ٦ أرقام على')} <b dir="ltr" style={{ color: 'var(--ink)' }}>{maskedPhone}</b></p>
      <form noValidate style={{ marginTop: 28 }} onSubmit={onSubmit}>
        <div className="otp" role="group" aria-label={t('Verification code', 'كود التأكيد')}>
          {digits.map((v, i) => (
            <input
              key={i}
              ref={(el) => { boxes.current[i] = el; }}
              inputMode="numeric"
              maxLength={2}
              value={v}
              className={v ? 'filled' : undefined}
              aria-label={`${t('Digit', 'رقم')} ${i + 1}`}
              autoComplete={i ? 'off' : 'one-time-code'}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={onPaste}
              onFocus={(e) => e.target.select()}
            />
          ))}
        </div>
        <p className="hint" style={{ marginTop: 10 }}>{t('Demo: type any 6 digits.', 'تجريبي: اكتب أي ٦ أرقام.')}</p>
        <button className={`btn btn-primary btn-lg btn-block${loading ? ' is-loading' : ''}`} type="submit" style={{ marginTop: 24 }} disabled={!complete} aria-busy={loading}>
          {t('Verify', 'تأكيد')}
        </button>
      </form>
      <p className="muted" style={{ textAlign: 'center', marginTop: 20, fontSize: 14.5 }}>
        {left > 0 ? (
          <>{t('Didn’t get it? Resend in', 'موصلكش؟ إعادة الإرسال بعد')} <b className="num">0:{String(left).padStart(2, '0')}</b></>
        ) : (
          <button type="button" className="link" onClick={resend}>{t('Resend code', 'ابعت الكود تاني')}</button>
        )}
      </p>
    </AuthShell>
  );
}
