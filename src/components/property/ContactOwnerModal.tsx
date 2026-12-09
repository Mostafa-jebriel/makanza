'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { OWNERS, type Listing } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { startConversation } from '@/lib/api/messaging';
import { ApiError } from '@/lib/api/client';

/** "Message the owner" sheet, rendered through openModal(). Sends `POST /conversations` (students only). */
export function ContactOwnerModal({ p }: { p: Listing }) {
  const { i18n, closeModal, toast, user } = useApp();
  const { t, lt, href } = i18n;
  const o = p.ownerData ?? OWNERS[p.owner];
  const [text, setText] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const valid = (v: string) => v.trim().length >= 5;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ta.current?.focus();
    return () => { clearTimeout(timer.current); opener?.focus?.(); };
  }, []);

  const quick = [t('Is it still available?', 'لسه متاح؟'), t('Can I visit this week?', 'أقدر أعاين الأسبوع ده؟'), t('What’s included in the rent?', 'الإيجار شامل إيه؟')];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid(text)) { setErr(true); ta.current?.focus(); return; }
    if (!user) { closeModal(); toast(t('Sign in as a student to message owners', 'ادخل بحساب طالب عشان تكلم الملاك'), 'user', [href('/signin'), t('Sign in', 'ادخل')]); return; }
    if (user.role !== 'student' || !p.apiId) { toast(t('Only student accounts can message owners', 'حسابات الطلبة بس اللي تقدر تكلم الملاك'), 'info'); return; }
    setBusy(true);
    startConversation(p.apiId, text.trim()).then(
      () => { closeModal(); toast(t('Message sent to the owner', 'الرسالة اتبعتت للمالك'), 'chat'); },
      (e) => { setBusy(false); toast(e instanceof ApiError ? (e.field() ?? e.message) : t('Could not send the message', 'مقدرناش نبعت الرسالة'), 'alert'); },
    );
  };

  return (
    <>
      <div className="sheet-grab" />
      <div className="sheet-head">
        <h2 className="h4">{t('Message', 'رسالة لـ')} {lt(o?.name)}</h2>
        <button type="button" className="icon-btn" onClick={closeModal} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
      </div>
      <form className="sheet-body stack" style={{ '--gap': '14px', paddingTop: 16 } as React.CSSProperties} noValidate onSubmit={submit}>
        <div className="row" style={{ '--gap': '12px' } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgSrc(p.imgs[0])} alt="" style={{ width: 56, height: 48, borderRadius: 8, objectFit: 'cover' }} />
          <b style={{ fontSize: 14.5, color: 'var(--cedar)' }}>{lt(p.title)}</b>
        </div>
        <div className="fchips">
          {quick.map((q) => (
            <button key={q} type="button" className="chip chip-sm" onClick={() => {
              const v = (text ? text + ' ' : '') + q;
              setText(v);
              if (err) setErr(!valid(v));
              ta.current?.focus();
            }}>{q}</button>
          ))}
        </div>
        <div className={`field ${err ? 'has-error' : ''}`}>
          <label className="label" htmlFor="mtext">{t('Your message', 'رسالتك')}</label>
          <textarea
            ref={ta} className="textarea" id="mtext" required minLength={5} value={text} aria-invalid={err} aria-describedby={err ? 'mtext-err' : undefined}
            placeholder={t('Hi, I’m a student at…', 'أهلاً، أنا طالب في…')}
            onChange={(e) => { setText(e.target.value); if (err) setErr(!valid(e.target.value)); }}
          />
          <span className="err" id="mtext-err"><Icon name="alert" size="xs" />{t('Write a short message.', 'اكتب رسالة قصيرة.')}</span>
        </div>
        <p className="hint row" style={{ '--gap': '6px' } as React.CSSProperties}><Icon name="lock" size="xs" />{t('Messages go through MAKANZA. Don’t share payment details in chat.', 'الرسايل بتعدي من خلال مكانزا. متبعتش بيانات دفع في الشات.')}</p>
        <button className={`btn btn-primary btn-lg btn-block ${busy ? 'is-loading' : ''}`} type="submit" aria-busy={busy}>{t('Send message', 'ابعت')}</button>
      </form>
    </>
  );
}
