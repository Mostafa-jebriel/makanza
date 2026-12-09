'use client';

/* Owner profile (design B2 p-more.js ROUTES.profile + saveProfile). */
import { updateMe } from '@/lib/api/auth';
import Link from 'next/link';
import { useState, type ChangeEvent } from 'react';
import { OWNER_TYPE } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Field, PageHead, useFakeLoad } from '@/components/portal/ui';
import { VerificationCard } from '@/components/portal/VerificationCard';
import { useOwner } from './OwnerPortal';

type Form = { nameEn: string; nameAr: string; email: string; phone: string; address: string; ownerType: string };

export function OwnerProfile() {
  const { t, lt, num, isAr } = useI18n();
  const { toast } = useApp();
  const { db, actions, fmt, p } = useOwner();
  const o = db.owner;
  const [f, setF] = useState<Form>(() => ({ nameEn: o.name.en, nameAr: o.name.ar, email: o.email, phone: o.phone, address: lt(o.address), ownerType: o.ownerType }));
  const [err, setErr] = useState<Partial<Record<keyof Form, string>>>({});
  const [loading, run] = useFakeLoad();

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setF((s) => ({ ...s, [k]: v }));
    if (err[k]) setErr((x) => ({ ...x, [k]: undefined }));
  };

  const save = () => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (f.nameEn.trim().length < 3) e.nameEn = t('Enter your full name.', 'اكتب اسمك بالكامل.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = t('Enter a valid email.', 'اكتب إيميل صحيح.');
    if (!/^\+?[\d\s]{10,16}$/.test(f.phone.trim())) e.phone = t('Enter a valid phone number.', 'اكتب رقم صحيح.');
    setErr(e);
    const firstKey = Object.keys(e)[0];
    if (firstKey) {
      const el = document.getElementById('pf-' + firstKey);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => el?.focus({ preventScroll: true }), 300);
      return;
    }
    run(() => {
      actions.mutate((d) => {
        const en = f.nameEn.trim();
        Object.assign(d.owner, { name: { en, ar: f.nameAr.trim() || en }, email: f.email.trim(), phone: f.phone.trim(), ownerType: f.ownerType });
        d.owner.address = isAr ? { ...d.owner.address, ar: f.address } : { ...d.owner.address, en: f.address };
        d.owner.avatarInitials = en.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
      });
      // Name and phone are saved with PATCH /me; email, address and owner type have no API field yet.
      actions.remote(updateMe({ name: f.nameEn.trim(), phone: f.phone.trim() || null }))
        .then(() => toast(t('Profile saved', 'الملف اتحفظ')), () => toast(t('Could not save the profile', 'مقدرناش نحفظ الملف'), 'alert'));
    });
  };

  const avg = db.reviews.length ? db.reviews.reduce((s, r) => s + r.rating, 0) / db.reviews.length : 0;
  const stats: [string, string][] = [
    [t('Properties', 'العقارات'), num(db.properties.length)],
    [t('Active tenants', 'السكان الحاليين'), num(db.rentals.filter((r) => r.status === 'active').length)],
    [t('Average rating', 'متوسط التقييم'), db.reviews.length ? avg.toFixed(1) + ' ★' : '—'],
  ];

  return (
    <>
      <PageHead title={t('Owner Profile', 'الملف الشخصي')} sub={t('This is how MAKANZA and your tenants know you.', 'ده اللي مكانزا والسكان بيعرفوك بيه.')} />
      <div className="grid-2 grid-side">
        <section className="c" style={{ padding: 26, textAlign: 'center' }}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <span className="av" aria-hidden="true" style={{ width: 104, height: 104, fontSize: 37, background: 'var(--cedar)', color: 'var(--linen)' }}>{o.avatarInitials}</span>
            <label className="icon-btn" style={{ position: 'absolute', bottom: 0, insetInlineEnd: -4, background: 'var(--saffron)', color: 'var(--ink)', borderRadius: '50%', width: 38, height: 38, cursor: 'pointer' }} title={t('Change photo', 'غيّر الصورة')}>
              <input type="file" accept="image/*" hidden aria-label={t('Change photo', 'غيّر الصورة')}
                onChange={(e) => { if (e.target.files?.[0]) toast(t('Not saved — profile photos can’t be uploaded yet', 'متحفظتش — رفع صورة البروفايل مش متاح لسه'), 'info'); e.target.value = ''; }} />
              <Icon name="camera" size="sm" />
            </label>
          </div>
          <h2 className="h3" style={{ marginTop: 14 }}>{lt(o.name)}</h2>
          <p className="muted-s">{lt(OWNER_TYPE[o.ownerType])}</p>
          <div className="row wrap" style={{ ['--gap' as string]: '6px', justifyContent: 'center', marginTop: 10 }}>
            {o.verified && <span className="badge badge-verified"><Icon name="verified" />{t('Verified owner', 'مالك متوثق')}</span>}
            <span className="badge badge-soft">{t('Since', 'من')} {fmt.fdate(o.memberSince, { month: 'short', year: 'numeric' })}</span>
          </div>
          <dl className="kv" style={{ marginTop: 18, textAlign: 'start' }}>
            {stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}
          </dl>
        </section>

        <section className="c">
          <div className="c-h"><h2>{t('Personal information', 'البيانات الشخصية')}</h2></div>
          <form className="c-b fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label={t('Full name (English)', 'الاسم (إنجليزي)')} htmlFor="pf-nameEn" req error={err.nameEn}>
              <input id="pf-nameEn" className="input" value={f.nameEn} onChange={set('nameEn')} autoComplete="name" />
            </Field>
            <Field label={t('Full name (Arabic)', 'الاسم (عربي)')} htmlFor="pf-nameAr" error={err.nameAr}>
              <input id="pf-nameAr" className="input" dir="rtl" value={f.nameAr} onChange={set('nameAr')} />
            </Field>
            <Field label={t('Email', 'الإيميل')} htmlFor="pf-email" req error={err.email}>
              <input id="pf-email" className="input" type="email" dir="ltr" value={f.email} onChange={set('email')} autoComplete="email" />
            </Field>
            <Field label={t('Phone number', 'رقم الموبايل')} htmlFor="pf-phone" req error={err.phone}
              hint={o.verified ? <><Icon name="verified" size="xs" /> {t('Verified', 'متأكد')}</> : undefined}>
              <input id="pf-phone" className="input" type="tel" dir="ltr" value={f.phone} onChange={set('phone')} autoComplete="tel" />
            </Field>
            <Field label={t('Address', 'العنوان')} htmlFor="pf-address" className="full">
              <input id="pf-address" className="input" value={f.address} onChange={set('address')} autoComplete="street-address" />
            </Field>
            <Field label={t('Owner type', 'نوع المالك')} htmlFor="pf-type">
              <select id="pf-type" className="select" value={f.ownerType} onChange={set('ownerType')}>
                {Object.keys(OWNER_TYPE).map((k) => <option key={k} value={k}>{lt(OWNER_TYPE[k])}</option>)}
              </select>
            </Field>
            <Field label={t('Account ID', 'رقم الحساب')} htmlFor="pf-id">
              <input id="pf-id" className="input" value={o.id} disabled dir="ltr" />
            </Field>
            <div className="full row" style={{ justifyContent: 'flex-end', ['--gap' as string]: '10px' }}>
              <Link href={p()} className="btn btn-ghost">{t('Cancel', 'إلغاء')}</Link>
              <button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading}><Icon name="save" size="sm" />{t('Save profile', 'احفظ')}</button>
            </div>
          </form>
        </section>
      </div>
      <VerificationCard role="landlord" properties={db.properties.map((x) => ({ id: x.id, name: lt(x.name) }))} />
    </>
  );
}
