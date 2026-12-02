'use client';

/* ==========================================================
   My Profile (design B2 p-account.js + main.js saveProfile/resetProfile/rmPhoto/avatar/changePhone)
   Editable profile with validation, local photo preview (stored as a data URL), phone change by SMS code (demo).
   ========================================================== */
import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { UNIVERSITY } from '@/lib/portal/labels';
import { YEARS } from '@/lib/student/seed';
import type { Student } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { Avatar, Field, PageHead, Pill, useFakeLoad } from '@/components/portal/ui';
import { EMAIL_RE, PHONE_RE, STUDENT_ID_RE, focusFirstError, type Errors } from './account/form';
import { Kv, LocalOverlay } from './money/shared';

const gap = (g: string) => ({ '--gap': g }) as CSSProperties;

export function Profile() {
  const { t, lt, num, isAr } = useI18n();
  const { toast } = useApp();
  const { db, api, actions, fmt } = usePortal();
  const s = db.student;
  const a = api.activeRental();
  const file = useRef<HTMLInputElement>(null);
  const [formKey, setFormKey] = useState(0);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const closePhone = useCallback(() => setPhoneOpen(false), []);

  const onPhoto = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast(t('Choose an image file', 'اختار صورة'), 'alert'); return; }
    if (f.size > 5e6) { toast(t('Image must be under 5 MB', 'الصورة لازم أقل من ٥ ميجا'), 'alert'); return; }
    const r = new FileReader();
    r.onload = () => { actions.updateProfile({ photo: String(r.result) }); toast(t('Profile photo updated (local preview)', 'الصورة اتغيرت (معاينة محلية)'), 'camera'); };
    r.readAsDataURL(f);
  };

  return (
    <>
      <PageHead title={t('My Profile', 'ملفي')} sub={t('Your landlord sees your name, university and phone once a request is accepted.', 'المالك بيشوف اسمك وجامعتك ورقمك بعد ما يقبل طلبك.')} />
      <div className="grid-2 grid-side">
        <section className="c" style={{ padding: 26, textAlign: 'center' }}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <Avatar initials={s.initials} size={112} photo={s.photo} />
            <button type="button" className="icon-btn" onClick={() => file.current?.click()} title={t('Change photo', 'غيّر الصورة')} aria-label={t('Change photo', 'غيّر الصورة')}
              style={{ position: 'absolute', bottom: 2, insetInlineEnd: -2, background: 'var(--saffron)', color: 'var(--ink)', borderRadius: '50%', width: 40, height: 40, cursor: 'pointer' }}>
              <Icon name="camera" size="sm" />
            </button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {s.photo && (
            <div><button type="button" className="link" style={{ fontSize: 13, marginTop: 8, color: 'var(--rust)' }}
              onClick={() => { actions.updateProfile({ photo: null }); toast(t('Photo removed', 'الصورة اتشالت'), 'trash'); }}>{t('Remove photo', 'شيل الصورة')}</button></div>
          )}
          <h2 className="h3" style={{ marginTop: 14 }}>{lt(s.name)}</h2>
          <p className="muted-s">{lt(UNIVERSITY[s.university])} · {lt(YEARS[s.year])}</p>
          <div className="row wrap" style={{ ...gap('6px'), justifyContent: 'center', marginTop: 10 }}>
            {s.phoneVerified && <span className="badge badge-verified"><Icon name="verified" />{t('Phone verified', 'الرقم متأكد')}</span>}
            {a ? <Pill tone="success">{t('Active rental', 'إيجار حالي')}</Pill> : <Pill tone="muted">{t('No active rental', 'مفيش إيجار حالي')}</Pill>}
          </div>
          <Kv style={{ marginTop: 18, textAlign: 'start' }} rows={[
            [t('Member since', 'عضو من'), <span key="m" className="num">{fmt.fdate(s.memberSince, { month: 'short', year: 'numeric' })}</span>],
            [t('Rentals', 'الإيجارات'), <span key="r" className="num">{num(api.rentals().length)}</span>],
            [t('Requests', 'الطلبات'), <span key="q" className="num">{num(api.requests().length)}</span>],
          ]} />
        </section>
        <section className="c">
          <div className="c-h"><h2>{t('Personal information', 'البيانات الشخصية')}</h2></div>
          <ProfileForm key={`${isAr}-${formKey}`} s={s} onChangePhone={() => setPhoneOpen(true)}
            onDiscard={() => { setFormKey((k) => k + 1); toast(t('Changes discarded', 'التغييرات اتلغت'), 'refresh'); }} />
        </section>
      </div>
      {phoneOpen && <PhoneModal onClose={closePhone} />}
    </>
  );
}

function ProfileForm({ s, onChangePhone, onDiscard }: { s: Student; onChangePhone: () => void; onDiscard: () => void }) {
  const { t, lt, isAr } = useI18n();
  const { toast } = useApp();
  const { actions } = usePortal();
  const form = useRef<HTMLFormElement>(null);
  const [loading, run] = useFakeLoad();
  const [d, setD] = useState(() => ({
    nameEn: s.name.en, nameAr: s.name.ar, email: s.email, university: s.university, faculty: lt(s.faculty), year: String(s.year),
    studentId: s.studentId, address: lt(s.address), emName: s.emergency.name, emRel: s.emergency.relation, emPhone: s.emergency.phone,
  }));
  const [er, setEr] = useState<Errors>({});
  type K = keyof typeof d;
  const bind = (k: K) => ({
    name: k, id: 'pf-' + k, value: d[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const v = e.target.value;
      setD((x) => ({ ...x, [k]: v }));
      if (er[k]) setEr(({ [k]: _drop, ...rest }) => rest);
    },
  });

  const save = () => {
    const e: Errors = {};
    if (d.nameEn.trim().split(/\s+/).length < 2) e.nameEn = t('Enter your first and last name.', 'اكتب اسمك الأول والأخير.');
    if (!EMAIL_RE.test(d.email.trim())) e.email = t('Enter a valid email address.', 'اكتب إيميل صحيح.');
    if (d.faculty.trim().length < 3) e.faculty = t('Enter your faculty.', 'اكتب كليتك.');
    if (d.studentId && !STUDENT_ID_RE.test(d.studentId.trim())) e.studentId = t('Use 4–20 letters, numbers or dashes.', 'استخدم ٤–٢٠ حرف أو رقم.');
    if (d.emPhone && !PHONE_RE.test(d.emPhone.trim())) e.emPhone = t('Enter a valid phone number.', 'اكتب رقم صحيح.');
    if (d.emPhone && !d.emName.trim()) e.emName = t('Add the contact’s name.', 'اكتب اسم الشخص.');
    setEr(e);
    if (Object.keys(e).length) { focusFirstError(form.current); return; }
    run(() => {
      const nameEn = d.nameEn.trim();
      actions.updateProfile({
        name: { en: nameEn, ar: d.nameAr.trim() || nameEn }, email: d.email.trim(), university: d.university, year: +d.year, studentId: d.studentId.trim(),
        faculty: isAr ? { ...s.faculty, ar: d.faculty.trim() } : { ...s.faculty, en: d.faculty.trim() },
        address: isAr ? { ...s.address, ar: d.address } : { ...s.address, en: d.address },
        emergency: { name: d.emName.trim(), relation: d.emRel.trim(), phone: d.emPhone.trim() },
        initials: nameEn.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase(),
      });
      toast(t('Profile saved', 'الملف اتحفظ'));
    });
  };

  return (
    <form ref={form} className="c-b fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Field label={t('Full name (English)', 'الاسم (إنجليزي)')} htmlFor="pf-nameEn" req error={er.nameEn}><input className="input" autoComplete="name" aria-required="true" {...bind('nameEn')} /></Field>
      <Field label={t('Full name (Arabic)', 'الاسم (عربي)')} htmlFor="pf-nameAr" error={er.nameAr}><input className="input" dir="rtl" {...bind('nameAr')} /></Field>
      <Field label={t('Email', 'الإيميل')} htmlFor="pf-email" req error={er.email}><input className="input" type="email" dir="ltr" autoComplete="email" aria-required="true" {...bind('email')} /></Field>
      <Field label={t('Phone number', 'رقم الموبايل')} htmlFor="pf-phone" hint={t('Changing your number needs SMS verification.', 'تغيير الرقم محتاج تأكيد برسالة.')}>
        <div className="row" style={gap('8px')}>
          <input className="input" id="pf-phone" value={s.phone} dir="ltr" disabled style={{ flex: 1 }} />
          <button type="button" className="btn btn-outline btn-sm" onClick={onChangePhone}>{t('Change', 'غيّر')}</button>
        </div>
      </Field>
      <Field label={t('University', 'الجامعة')} htmlFor="pf-university">
        <select className="select" {...bind('university')}>{Object.entries(UNIVERSITY).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}</select>
      </Field>
      <Field label={t('Faculty', 'الكلية')} htmlFor="pf-faculty" req error={er.faculty}><input className="input" aria-required="true" {...bind('faculty')} /></Field>
      <Field label={t('Academic year', 'السنة الدراسية')} htmlFor="pf-year">
        <select className="select" {...bind('year')}>{Object.entries(YEARS).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}</select>
      </Field>
      <Field label={t('Student ID', 'رقم الطالب')} htmlFor="pf-studentId" error={er.studentId} hint={t('Optional — only if your university issues one.', 'اختياري — لو جامعتك بتدي رقم.')}>
        <input className="input" dir="ltr" placeholder={t('Optional', 'اختياري')} {...bind('studentId')} />
      </Field>
      <Field label={t('Address', 'العنوان')} htmlFor="pf-address" className="full"><input className="input" placeholder={t('Optional', 'اختياري')} {...bind('address')} /></Field>
      <div className="full" style={{ paddingTop: 8, borderTop: '1px dashed rgba(184,164,140,.5)' }}><span className="label">{t('Emergency contact', 'للطوارئ')}</span> <span className="hint">({t('optional', 'اختياري')})</span></div>
      <Field label={t('Name', 'الاسم')} htmlFor="pf-emName" error={er.emName}><input className="input" {...bind('emName')} /></Field>
      <Field label={t('Relation', 'صلة القرابة')} htmlFor="pf-emRel"><input className="input" placeholder={t('e.g. Mother', 'مثلاً الأم')} {...bind('emRel')} /></Field>
      <Field label={t('Phone', 'الموبايل')} htmlFor="pf-emPhone" error={er.emPhone}><input className="input" dir="ltr" inputMode="tel" {...bind('emPhone')} /></Field>
      <div className="full row" style={{ justifyContent: 'flex-end', ...gap('10px') }}>
        <button type="button" className="btn btn-ghost" onClick={onDiscard}>{t('Discard', 'تجاهل')}</button>
        <button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`}><Icon name="save" size="sm" />{t('Save changes', 'احفظ')}</button>
      </div>
    </form>
  );
}

function PhoneModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { toast } = useApp();
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const [loading, run] = useFakeLoad();
  const send = () => {
    if (!PHONE_RE.test(v.trim())) { setErr(t('Enter a valid Egyptian mobile number.', 'اكتب رقم مصري صحيح.')); (document.getElementById('newPhone') as HTMLInputElement | null)?.focus(); return; }
    run(() => { onClose(); toast(t('Verification code sent (demo)', 'كود التأكيد اتبعت (تجريبي)'), 'chat'); });
  };
  return (
    <LocalOverlay onClose={onClose} size="sm" title={t('Change phone number', 'تغيير الرقم')}
      body={<>
        <p className="muted-s" style={{ marginBottom: 12 }}>{t('We’ll send a 6-digit code to the new number (demo).', 'هنبعت كود ٦ أرقام للرقم الجديد (تجريبي).')}</p>
        <Field label={t('New mobile number', 'الرقم الجديد')} htmlFor="newPhone" error={err}>
          <input className="input" id="newPhone" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="+20 10 1234 5678" value={v}
            onChange={(e) => { setV(e.target.value); setErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } }} />
        </Field>
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={send}>{t('Send code', 'ابعت الكود')}</button>
      </>} />
  );
}
