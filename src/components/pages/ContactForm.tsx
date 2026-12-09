'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { ApiError } from '@/lib/api/client';
import { sendContactMessage } from '@/lib/api/cms';
import { useFormValidation } from './useFormValidation';

/** Fake network delay for the demo forms (no backend yet). */
export function useFakeSubmit(ms = 900) {
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const run = (cb: () => void) => {
    setLoading(true);
    timer.current = setTimeout(() => { setLoading(false); cb(); }, ms);
  };
  return { loading, run };
}

/** Public contact form → POST /contact-messages (8.1). `website` is a hidden honeypot field. */
export function ContactForm() {
  const { i18n, toast } = useApp();
  const { t } = i18n;
  const { fieldCls, bind, validateForm, reset } = useFormValidation();
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    const f = e.currentTarget;
    if (!validateForm(f)) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    const v = (n: string) => String(new FormData(f).get(n) ?? '').trim();
    setLoading(true);
    try {
      await sendContactMessage({ name: v('name'), email: v('email'), phone: v('mobile') || undefined, subject: v('topic') || undefined, message: v('message'), website: v('website') || undefined });
      reset(f);
      toast(t('Message sent — we’ll reply soon', 'الرسالة اتبعتت — هنرد قريب'), 'check');
    } catch (err) {
      const msg = err instanceof ApiError
        ? (err.status === 429 ? t('Too many messages — please try again later.', 'رسايل كتير — جرّب تاني بعدين.') : err.field() ?? err.message)
        : t('Could not send — check your connection and try again.', 'الرسالة ما اتبعتتش — راجع النت وجرّب تاني.');
      toast(msg, 'alert');
    } finally { setLoading(false); }
  };

  return (
    <form className="card card-pad reveal form-grid" noValidate onSubmit={onSubmit}>
      <div className={fieldCls('c1')}>
        <label className="label" htmlFor="c1">{t('Full name', 'الاسم')}</label>
        <input className="input" id="c1" name="name" autoComplete="name" required {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Required', 'مطلوب')}</span>
      </div>
      <div className={fieldCls('c5')}>
        <label className="label" htmlFor="c5">{t('Email', 'الإيميل')}</label>
        <input className="input" id="c5" name="email" type="email" autoComplete="email" required dir="ltr" maxLength={190} {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Enter a valid email', 'اكتب إيميل صحيح')}</span>
      </div>
      <div className={fieldCls('c2')}>
        <label className="label" htmlFor="c2">{t('Mobile number (optional)', 'رقم الموبايل (اختياري)')}</label>
        <input className="input" id="c2" name="mobile" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="+20 10 1234 5678" {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Required', 'مطلوب')}</span>
      </div>
      <div className="field full">
        <label className="label" htmlFor="c3">{t('I’m contacting you about', 'بكلمكم بخصوص')}</label>
        <select className="select" id="c3" name="topic">
          <option>{t('Finding accommodation', 'التدوير على سكن')}</option>
          <option>{t('A request I sent', 'طلب بعته')}</option>
          <option>{t('Listing my property', 'عرض عقاري')}</option>
          <option>{t('Something else', 'حاجة تانية')}</option>
        </select>
      </div>
      <div className={fieldCls('c4', 'full')}>
        <label className="label" htmlFor="c4">{t('Message', 'الرسالة')}</label>
        <textarea className="textarea" id="c4" name="message" required minLength={10} maxLength={2000} {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Tell us a little more (10+ characters).', 'قولنا تفاصيل أكتر (١٠ حروف على الأقل).')}</span>
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
      <div className="full">
        <button className={`btn btn-primary btn-lg ${loading ? 'is-loading' : ''}`} type="submit" aria-busy={loading}>
          <Icon name="chat" size="sm" />{t('Send message', 'ابعت الرسالة')}
        </button>
      </div>
    </form>
  );
}
