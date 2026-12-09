'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell } from './AuthShell';
import { useFakeSubmit } from './useForm';
import { DASHBOARD_PATH } from '@/lib/auth';
import { resendVerification } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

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
  // D68: phone codes are not available yet — nothing is sent and nothing is verified here.
  const resend = () => { toast(t('Not sent — phone verification is not available yet', 'متبعتش — تأكيد الرقم مش متاح لسه'), 'info'); setLeft(RESEND_S); setRound((r) => r + 1); };
  const [emailBusy, setEmailBusy] = useState(false);
  const resendEmail = () => {
    if (emailBusy) return;
    setEmailBusy(true);
    resendVerification().then(
      () => { setEmailBusy(false); toast(t('Verification email sent — open the link in it', 'إيميل التأكيد اتبعت — افتح اللينك اللي فيه'), 'mail'); },
      (e: unknown) => { setEmailBusy(false); toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not send the email', 'مقدرناش نبعت الإيميل'), 'alert'); },
    );
  };

  const ph = user?.phone ?? '1012344821';
  const maskedPhone = `+20 ${ph.slice(0, 2)} •••• ${ph.slice(-4)}`;
  const complete = digits.every(Boolean);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!complete) return;
    // Students continue to profile setup; owners/admins go straight to their dashboard.
    const next = user && user.role !== 'student' ? DASHBOARD_PATH[user.role] : '/profile-setup';
    run(() => { router.push(href(next)); toast(t('Not verified — phone verification is not available yet', 'متأكدش — تأكيد الرقم مش متاح لسه'), 'info'); });
  };

  return (
    <AuthShell art="street">
      <span className="fc-ic" style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--saffron-20)', color: 'var(--rust)', display: 'grid', placeItems: 'center', marginBottom: 20 }}>
        <Icon name="phone" size="lg" />
      </span>
      <h1 className="h2">{t('Verify your number', 'أكّد رقمك')}</h1>
      <div className="notice" style={{ marginTop: 12 }}><Icon name="info" /><span><b>{t('Not available yet.', 'مش متاح لسه.')}</b> {t('Phone codes can’t be sent yet, so this screen doesn’t verify anything. Your email is verified with the link we email you.', 'أكواد الموبايل مينفعش تتبعت لسه، فالشاشة دي مش بتأكد حاجة. إيميلك بيتأكد باللينك اللي بنبعته على إيميلك.')}</span></div>
      <p className="muted" style={{ marginTop: 12 }}>{t('A 6-digit code will be sent to', 'كود من ٦ أرقام هيتبعت على')} <b dir="ltr" style={{ color: 'var(--ink)' }}>{maskedPhone}</b></p>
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
        <p className="hint" style={{ marginTop: 10 }}>{t('Not available yet — any code you type is not checked.', 'مش متاح لسه — أي كود تكتبه مش بيتشيك.')}</p>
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
      {user && !user.emailVerified && (
        <p className="muted" style={{ textAlign: 'center', marginTop: 8, fontSize: 14.5 }}>
          <button type="button" className="link" onClick={resendEmail} disabled={emailBusy} aria-busy={emailBusy}><Icon name="mail" size="xs" />{t('Resend the verification email', 'ابعت إيميل التأكيد تاني')}</button>
        </p>
      )}
    </AuthShell>
  );
}
