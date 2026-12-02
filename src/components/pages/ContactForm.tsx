'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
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

export function ContactForm() {
  const { i18n, toast } = useApp();
  const { t } = i18n;
  const { fieldCls, bind, validateForm, reset } = useFormValidation();
  const { loading, run } = useFakeSubmit();

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    const f = e.currentTarget;
    if (!validateForm(f)) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    run(() => { reset(f); toast(t('Message sent (prototype) — we’ll reply soon', 'الرسالة اتبعتت (تجريبي) — هنرد قريب'), 'check'); });
  };

  return (
    <form className="card card-pad reveal form-grid" noValidate onSubmit={onSubmit}>
      <div className={fieldCls('c1')}>
        <label className="label" htmlFor="c1">{t('Full name', 'الاسم')}</label>
        <input className="input" id="c1" name="name" autoComplete="name" required {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Required', 'مطلوب')}</span>
      </div>
      <div className={fieldCls('c2')}>
        <label className="label" htmlFor="c2">{t('Mobile number', 'رقم الموبايل')}</label>
        <input className="input" id="c2" name="mobile" inputMode="tel" autoComplete="tel" required dir="ltr" placeholder="+20 10 1234 5678" {...bind} />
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
        <textarea className="textarea" id="c4" name="message" required minLength={10} {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Tell us a little more (10+ characters).', 'قولنا تفاصيل أكتر (١٠ حروف على الأقل).')}</span>
      </div>
      <div className="full">
        <button className={`btn btn-primary btn-lg ${loading ? 'is-loading' : ''}`} type="submit" aria-busy={loading}>
          <Icon name="chat" size="sm" />{t('Send message', 'ابعت الرسالة')}
        </button>
      </div>
    </form>
  );
}
