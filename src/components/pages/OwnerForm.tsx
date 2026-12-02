'use client';

import { useState, type FormEvent } from 'react';
import { AREAS, TYPES, type TypeId } from '@/lib/data';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { useFormValidation } from './useFormValidation';
import { useFakeSubmit } from './ContactForm';

/** Owner lead form on /list-property (demo only — no backend). */
export function OwnerForm() {
  const { i18n, toast } = useApp();
  const { t, lt, num } = i18n;
  const { fieldCls, bind, validateForm, reset } = useFormValidation();
  const { loading, run } = useFakeSubmit();
  const [kinds, setKinds] = useState<Set<TypeId>>(() => new Set<TypeId>(['apartment']));

  const toggle = (k: TypeId) =>
    setKinds((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    const f = e.currentTarget;
    if (!validateForm(f)) { toast(t('Please check the highlighted fields', 'راجع الخانات المعلّمة'), 'alert'); return; }
    run(() => { reset(f); toast(t('Thanks! Our team will call you (prototype)', 'شكراً! فريقنا هيكلمك (تجريبي)'), 'check'); });
  };

  return (
    <form className="card card-pad stack" noValidate onSubmit={onSubmit} style={{ ['--gap' as string]: '14px' }}>
      <h2 className="h3">{t('Tell us about your property', 'قولنا عن عقارك')}</h2>
      <p className="hint">{t('Our team will call you to arrange verification.', 'فريقنا هيكلمك عشان يرتب التوثيق.')}</p>
      <div className={fieldCls('o1')}>
        <label className="label" htmlFor="o1">{t('Your name', 'اسمك')}</label>
        <input className="input" id="o1" name="name" autoComplete="name" required {...bind} />
        <span className="err"><Icon name="alert" size="xs" />{t('Required', 'مطلوب')}</span>
      </div>
      <div className={fieldCls('o2')}>
        <label className="label" htmlFor="o2">{t('Mobile number', 'رقم الموبايل')}</label>
        <div className="phone-row">
          <select className="select" aria-label={t('Country code', 'كود الدولة')}><option>🇪🇬 +20</option></select>
          <input className="input" id="o2" name="phone" inputMode="tel" placeholder="10 1234 5678" autoComplete="tel" required {...bind} />
        </div>
        <span className="err"><Icon name="alert" size="xs" />{t('Enter a valid Egyptian mobile number.', 'اكتب رقم موبايل مصري صحيح.')}</span>
      </div>
      <div className="field" role="group" aria-labelledby="o-kinds">
        <span className="label" id="o-kinds">{t('What are you listing?', 'هتعرض إيه؟')}</span>
        <div className="fchips">
          {(Object.entries(TYPES) as [TypeId, (typeof TYPES)[TypeId]][]).map(([k, ty]) => (
            <button key={k} type="button" className={`chip chip-sm ${kinds.has(k) ? 'is-on' : ''}`} aria-pressed={kinds.has(k)} onClick={() => toggle(k)}>
              <Icon name={ty.icon} size="xs" />{lt(ty.name)}
            </button>
          ))}
        </div>
      </div>
      <div className="form-grid" style={{ gap: 12 }}>
        <div className="field">
          <label className="label" htmlFor="o3">{t('Area', 'المنطقة')}</label>
          <select className="select" id="o3" name="area">
            {Object.entries(AREAS).map(([k, a]) => <option key={k} value={k}>{lt(a.short)}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="o4">{t('Rooms', 'عدد الأوض')}</label>
          <select className="select" id="o4" name="rooms">
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{num(n)}</option>)}
          </select>
        </div>
      </div>
      <button className={`btn btn-primary btn-lg btn-block ${loading ? 'is-loading' : ''}`} type="submit" aria-busy={loading}>
        {t('List Your Property', 'اعرض عقارك')}<Icon name="arrowR" size="sm" />
      </button>
    </form>
  );
}
