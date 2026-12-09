'use client';

/* ==========================================================
   My Profile (design B2 p-account.js + main.js saveProfile/resetProfile/rmPhoto/avatar/changePhone)
   Editable profile with validation, local photo preview (stored as a data URL), phone change by SMS code (demo).
   ========================================================== */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ApiError } from '@/lib/api/client';
import { fetchFaculties, fetchUniversities, type RefItem } from '@/lib/api/listings';
import { YEARS } from '@/lib/student/seed';
import type { Student } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { Avatar, Field, PageHead, Pill, useFakeLoad } from '@/components/portal/ui';
import { VerificationCard } from '@/components/portal/VerificationCard';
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
    r.onload = () => { void actions.updateProfile({ photo: String(r.result) }); toast(t('Photo shown on this device only — it isn’t saved to your account yet', 'الصورة ظاهرة على الجهاز ده بس — لسه مش بتتحفظ في حسابك'), 'camera'); };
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
              onClick={() => { void actions.updateProfile({ photo: null }); toast(t('Photo removed', 'الصورة اتشالت'), 'trash'); }}>{t('Remove photo', 'شيل الصورة')}</button></div>
          )}
          <h2 className="h3" style={{ marginTop: 14 }}>{lt(s.name)}</h2>
          <p className="muted-s">{[s.profile?.universityName, s.profile?.year ? lt(YEARS[s.profile.year]) || t(`Year ${s.profile.year}`, `سنة ${num(s.profile.year)}`) : ''].filter(Boolean).join(' · ')}</p>
          <div className="row wrap" style={{ ...gap('6px'), justifyContent: 'center', marginTop: 10 }}>
            {s.phoneVerified && <span className="badge badge-verified"><Icon name="verified" />{t('Phone verified', 'الرقم متأكد')}</span>}
            {a ? <Pill tone="success">{t('Active rental', 'إيجار حالي')}</Pill> : <Pill tone="muted">{t('No active rental', 'مفيش إيجار حالي')}</Pill>}
            {/* API `is_complete`; a complete profile can be required before booking. */}
            {s.profile !== undefined && (s.profile?.complete
              ? <Pill tone="success">{t('Student profile complete', 'ملف الطالب مكتمل')}</Pill>
              : <Pill tone="warning">{t('Student profile incomplete', 'ملف الطالب ناقص')}</Pill>)}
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
      <VerificationCard role="tenant" />
      {phoneOpen && <PhoneModal onClose={closePhone} />}
    </>
  );
}

function ProfileForm({ s, onChangePhone, onDiscard }: { s: Student; onChangePhone: () => void; onDiscard: () => void }) {
  const { t, lt, isAr } = useI18n();
  const { toast } = useApp();
  const { actions } = usePortal();
  const form = useRef<HTMLFormElement>(null);
  const [loading, setLoading] = useState(false);
  const [d, setD] = useState(() => ({
    nameEn: s.name.en, nameAr: s.name.ar, email: s.email,
    university: s.profile?.universityId ? String(s.profile.universityId) : '', faculty: s.profile?.facultyId ? String(s.profile.facultyId) : '',
    year: s.profile?.year ? String(s.profile.year) : '', studentId: s.profile?.studentNumber ?? '', address: lt(s.address), emName: s.emergency.name, emRel: s.emergency.relation, emPhone: s.emergency.phone,
  }));
  const [er, setEr] = useState<Errors>({});
  // The academic fields are saved to the API only when the profile was read (otherwise unknown values could be overwritten).
  const academicReady = s.profile !== undefined;
  const ref = useAcademicRefs(d.university);
  type K = keyof typeof d;
  const bind = (k: K) => ({
    name: k, id: 'pf-' + k, value: d[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const v = e.target.value;
      // A faculty belongs to one university: changing the university clears it.
      setD((x) => ({ ...x, [k]: v, ...(k === 'university' && v !== x.university ? { faculty: '' } : {}) }));
      if (er[k]) setEr(({ [k]: _drop, ...rest }) => rest);
    },
  });

  const save = () => {
    const e: Errors = {};
    if (d.nameEn.trim().split(/\s+/).length < 2) e.nameEn = t('Enter your first and last name.', 'اكتب اسمك الأول والأخير.');
    if (!EMAIL_RE.test(d.email.trim())) e.email = t('Enter a valid email address.', 'اكتب إيميل صحيح.');
    if (d.studentId && !STUDENT_ID_RE.test(d.studentId.trim())) e.studentId = t('Use 4–20 letters, numbers or dashes.', 'استخدم ٤–٢٠ حرف أو رقم.');
    if (d.emPhone && !PHONE_RE.test(d.emPhone.trim())) e.emPhone = t('Enter a valid phone number.', 'اكتب رقم صحيح.');
    if (d.emPhone && !d.emName.trim()) e.emName = t('Add the contact’s name.', 'اكتب اسم الشخص.');
    setEr(e);
    if (Object.keys(e).length) { focusFirstError(form.current); return; }
    const nameEn = d.nameEn.trim();
    setLoading(true);
    actions.updateProfile({
      name: { en: nameEn, ar: d.nameAr.trim() || nameEn }, email: d.email.trim(),
      address: isAr ? { ...s.address, ar: d.address } : { ...s.address, en: d.address },
      emergency: { name: d.emName.trim(), relation: d.emRel.trim(), phone: d.emPhone.trim() },
      initials: nameEn.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase(),
    }).then(() => academicReady ? actions.saveAcademicProfile({
      university_id: d.university ? +d.university : null, faculty_id: d.faculty ? +d.faculty : null,
      student_number: d.studentId.trim() || null, year_of_study: d.year ? +d.year : null,
    }) : undefined).then(
      () => toast(t('Profile saved', 'الملف اتحفظ')),
      (err: unknown) => {
        if (err instanceof ApiError) {
          // 422 field errors from PATCH /me and PUT /tenant/student-profile, shown on their fields.
          const map: Record<string, K> = { name: 'nameEn', university_id: 'university', faculty_id: 'faculty', student_number: 'studentId', year_of_study: 'year' };
          const fe: Errors = {};
          for (const [api, field] of Object.entries(map)) { const m = err.field(api); if (m) fe[field] = m; }
          if (Object.keys(fe).length) { setEr(fe); focusFirstError(form.current); }
        }
        const msg = err instanceof ApiError ? err.field() ?? err.message : '';
        toast(`${t('Could not save your profile', 'مقدرناش نحفظ الملف')}${msg ? ` — ${msg}` : ''}`, 'alert');
      },
    ).finally(() => setLoading(false));
  };

  return (
    <form ref={form} className="c-b fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Field label={t('Full name (English)', 'الاسم (إنجليزي)')} htmlFor="pf-nameEn" req error={er.nameEn}><input className="input" autoComplete="name" aria-required="true" {...bind('nameEn')} /></Field>
      <Field label={t('Full name (Arabic)', 'الاسم (عربي)')} htmlFor="pf-nameAr" error={er.nameAr}><input className="input" dir="rtl" {...bind('nameAr')} /></Field>
      <Field label={t('Email', 'الإيميل')} htmlFor="pf-email" req error={er.email}><input className="input" type="email" dir="ltr" autoComplete="email" aria-required="true" {...bind('email')} /></Field>
      <Field label={t('Phone number', 'رقم الموبايل')} htmlFor="pf-phone" hint={t('Changing your number needs SMS verification — not available yet.', 'تغيير الرقم محتاج تأكيد برسالة — مش متاح لسه.')}>
        <div className="row" style={gap('8px')}>
          <input className="input" id="pf-phone" value={s.phone} dir="ltr" disabled style={{ flex: 1 }} />
          <button type="button" className="btn btn-outline btn-sm" onClick={onChangePhone}>{t('Change', 'غيّر')}</button>
        </div>
      </Field>
      {!academicReady && (
        <p className="full hint" role="alert"><Icon name="info" size="xs" /> {t('Your student profile could not be loaded, so university, faculty, year and student ID can’t be changed right now.', 'معرفناش نحمّل ملف الطالب، فمش هينفع تغيّر الجامعة والكلية والسنة ورقم الطالب دلوقتي.')}</p>
      )}
      <Field label={t('University', 'الجامعة')} htmlFor="pf-university" error={er.university ?? (ref.unisError ? t('Universities could not be loaded.', 'معرفناش نحمّل الجامعات.') : undefined)}>
        <select className="select" disabled={!academicReady || ref.unisLoading || ref.unisError} {...bind('university')}>
          <option value="">{ref.unisLoading ? t('Loading…', 'جاري التحميل…') : t('Not set', 'مش محدد')}</option>
          {ref.unis.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          {/* keep the saved one visible even if it is no longer listed (inactive) */}
          {d.university && !ref.unisLoading && !ref.unis.some((u) => String(u.id) === d.university) && <option value={d.university}>{s.profile?.universityName || d.university}</option>}
        </select>
        {ref.unisError && <button type="button" className="link" style={{ fontSize: 13 }} onClick={ref.retry}>{t('Try again', 'حاول تاني')}</button>}
      </Field>
      <Field label={t('Faculty', 'الكلية')} htmlFor="pf-faculty" error={er.faculty ?? (ref.facsError ? t('Faculties could not be loaded.', 'معرفناش نحمّل الكليات.') : undefined)}>
        <select className="select" disabled={!academicReady || !d.university || ref.facsLoading || ref.facsError} {...bind('faculty')}>
          <option value="">{ref.facsLoading ? t('Loading…', 'جاري التحميل…') : d.university ? t('Not set', 'مش محدد') : t('Choose a university first', 'اختار الجامعة الأول')}</option>
          {ref.facs.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          {d.faculty && !ref.facsLoading && !ref.facs.some((f) => String(f.id) === d.faculty) && <option value={d.faculty}>{s.profile?.facultyName || d.faculty}</option>}
        </select>
        {ref.facsError && <button type="button" className="link" style={{ fontSize: 13 }} onClick={ref.retry}>{t('Try again', 'حاول تاني')}</button>}
      </Field>
      <Field label={t('Academic year', 'السنة الدراسية')} htmlFor="pf-year" error={er.year}>
        <select className="select" disabled={!academicReady} {...bind('year')}>
          <option value="">{t('Not set', 'مش محدد')}</option>
          {Object.entries(YEARS).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
          {d.year && !(d.year in YEARS) && <option value={d.year}>{t(`Year ${d.year}`, `سنة ${d.year}`)}</option>}
        </select>
      </Field>
      <Field label={t('Student ID', 'رقم الطالب')} htmlFor="pf-studentId" error={er.studentId} hint={t('Optional — only if your university issues one.', 'اختياري — لو جامعتك بتدي رقم.')}>
        <input className="input" dir="ltr" placeholder={t('Optional', 'اختياري')} disabled={!academicReady} {...bind('studentId')} />
      </Field>
      <Field label={t('Address', 'العنوان')} htmlFor="pf-address" className="full"><input className="input" placeholder={t('Optional', 'اختياري')} {...bind('address')} /></Field>
      <div className="full" style={{ paddingTop: 8, borderTop: '1px dashed rgba(184,164,140,.5)' }}><span className="label">{t('Emergency contact', 'للطوارئ')}</span> <span className="hint">({t('optional', 'اختياري')})</span></div>
      <Field label={t('Name', 'الاسم')} htmlFor="pf-emName" error={er.emName}><input className="input" {...bind('emName')} /></Field>
      <Field label={t('Relation', 'صلة القرابة')} htmlFor="pf-emRel"><input className="input" placeholder={t('e.g. Mother', 'مثلاً الأم')} {...bind('emRel')} /></Field>
      <Field label={t('Phone', 'الموبايل')} htmlFor="pf-emPhone" error={er.emPhone}><input className="input" dir="ltr" inputMode="tel" {...bind('emPhone')} /></Field>
      <div className="full row" style={{ justifyContent: 'flex-end', ...gap('10px') }}>
        <button type="button" className="btn btn-ghost" onClick={onDiscard}>{t('Discard', 'تجاهل')}</button>
        <button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading}><Icon name="save" size="sm" />{t('Save changes', 'احفظ')}</button>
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
    // D67: no SMS verification backend — nothing is sent and the number is not changed.
    run(() => { onClose(); toast(t('Not sent — changing your phone number is not available yet', 'متبعتش — تغيير رقم الموبايل مش متاح لسه'), 'info'); });
  };
  return (
    <LocalOverlay onClose={onClose} size="sm" title={t('Change phone number', 'تغيير الرقم')}
      body={<>
        <p className="muted-s" style={{ marginBottom: 12 }}><b>{t('Not available yet.', 'مش متاح لسه.')}</b> {t('Changing your number needs an SMS code, which can’t be sent yet. Your current number stays as it is.', 'تغيير الرقم محتاج كود برسالة، ودي مينفعش تتبعت لسه. رقمك الحالي هيفضل زي ما هو.')}</p>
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

/** Universities (`GET /universities`) and the chosen university's faculties (`GET /faculties?filter[university_id]=`). */
function useAcademicRefs(universityId: string) {
  const [attempt, setAttempt] = useState(0);
  const [unis, setUnis] = useState<{ list: RefItem[]; loading: boolean; error: boolean }>({ list: [], loading: true, error: false });
  const [facs, setFacs] = useState<{ list: RefItem[]; loading: boolean; error: boolean }>({ list: [], loading: false, error: false });
  useEffect(() => {
    let live = true;
    setUnis((x) => ({ ...x, loading: true, error: false }));
    fetchUniversities().then((list) => live && setUnis({ list, loading: false, error: false }), () => live && setUnis({ list: [], loading: false, error: true }));
    return () => { live = false; };
  }, [attempt]);
  useEffect(() => {
    if (!universityId) { setFacs({ list: [], loading: false, error: false }); return; }
    let live = true;
    setFacs({ list: [], loading: true, error: false });
    fetchFaculties(+universityId).then((list) => live && setFacs({ list, loading: false, error: false }), () => live && setFacs({ list: [], loading: false, error: true }));
    return () => { live = false; };
  }, [universityId, attempt]);
  return {
    unis: unis.list, unisLoading: unis.loading, unisError: unis.error,
    facs: facs.list, facsLoading: facs.loading, facsError: facs.error,
    retry: () => setAttempt((n) => n + 1),
  };
}
