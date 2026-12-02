'use client';

/* ==========================================================
   Add New Property wizard (design B2 owner3/src/p-wizard.js ROUTES['new-property']):
   basic info → details → rooms & beds → pricing → photos → review, with save-as-draft
   (status 'draft') and submit for approval (status 'pending_approval' — not published).
   ========================================================== */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { PageHead, Pill } from '@/components/portal/ui';
import { useOwner } from '@/components/owner/OwnerPortal';
import { PROPERTY_STATUS } from '@/lib/portal/labels';
import { OWNER_TODAY } from '@/lib/owner/api';
import type { OwnerProperty } from '@/lib/owner/types';
import { STEP_KEYS, WZ, bump, useWZ, wzReset, wzValidate } from './wizard/store';
import { StepBasic, StepDetails, StepPhotos, StepPricing, StepReview, StepRooms } from './wizard/Steps';

type Busy = null | 'top' | 'draft' | 'submit';

export function NewProperty() {
  const { i18n, toast } = useApp();
  const { t, lt, num } = i18n;
  const { db, actions, p } = useOwner();
  const router = useRouter();
  useWZ();
  const [busy, setBusy] = useState<Busy>(null);
  const focusErr = useRef(false);
  const mounted = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  if (!WZ.data && !WZ.submitted) wzReset(i18n, db.owner.phone);

  useEffect(() => {
    mounted.current = true;
    const ts = timers.current;
    return () => {
      mounted.current = false;
      ts.forEach(clearTimeout);
      // leaving the page drops the success state (design hashchange handler)
      if (WZ.submitted) { WZ.submitted = null; }
    };
  }, []);
  // design showErrors(): scroll to and focus the first invalid field after a failed step change
  useEffect(() => {
    if (!focusErr.current) return;
    focusErr.current = false;
    const f = document.querySelector('#wzContent .has-err') as HTMLElement | null;
    if (!f) return;
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const i = f.querySelector('input,select,textarea') as HTMLElement | null;
    if (i) setTimeout(() => i.focus({ preventScroll: true }), 300);
  });

  const steps: [string, string][] = [
    [t('Basic information', 'البيانات الأساسية'), t('Name, type, location', 'الاسم والنوع والمكان')],
    [t('Property details', 'تفاصيل العقار'), t('Size, facilities, rules', 'المساحة والمميزات والقواعد')],
    [t('Rooms & beds', 'الأوض والسراير'), t('Property → rooms → beds', 'العقار ← الأوض ← السراير')],
    [t('Pricing & availability', 'الأسعار والإتاحة'), t('Rent, deposit, dates', 'الإيجار والتأمين والمواعيد')],
    [t('Photos', 'الصور'), t('Upload, cover, order', 'الرفع والغلاف والترتيب')],
    [t('Review & submit', 'مراجعة وإرسال'), t('Check and send', 'راجع وابعت')],
  ];

  const showErrs = (step: number, e: Record<string, string>) => { WZ.step = step; WZ.errors = e; focusErr.current = true; bump(); };

  /** design wzGoTo: moving forward requires every step before the target to be valid. */
  const goTo = (i: number) => {
    const d = WZ.data!;
    if (i > WZ.step) {
      for (let s = WZ.step; s < i; s++) {
        const e = wzValidate(i18n, d, STEP_KEYS[s]);
        if (Object.keys(e).length) { showErrs(s, e); toast(t('Please complete the highlighted fields', 'كمّل الخانات المعلّمة'), 'alert'); return; }
        WZ.done.add(s);
      }
    }
    WZ.step = i; WZ.errors = {}; bump();
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  const back = () => { WZ.step = Math.max(0, WZ.step - 1); WZ.errors = {}; bump(); };

  /** design wzSave: persist the property + rooms + beds; submit → pending_approval, else draft. */
  const save = (submit: boolean, key: Exclude<Busy, null>) => {
    if (busy) return;
    const d = WZ.data!;
    if (submit) {
      for (let s = 0; s < 5; s++) {
        const e = wzValidate(i18n, d, STEP_KEYS[s]);
        if (Object.keys(e).length) { showErrs(s, e); toast(t('Some steps need attention before submitting', 'في خطوات محتاجة تكمّلها قبل الإرسال'), 'alert'); return; }
      }
    } else if (d.name.trim().length < 4) {
      showErrs(0, { name: t('A draft needs at least a property name.', 'المسودة محتاجة اسم العقار على الأقل.') });
      return;
    }
    setBusy(key);
    timers.current.push(setTimeout(() => {
      const id = actions.mutate((db, { uid, logAct, notify }) => {
        const id = uid('prop'), L2 = (s: string) => ({ en: s, ar: s });
        const perProp = d.pricingMode === 'per_property';
        const prop: OwnerProperty = {
          id, ownerId: db.owner.id, name: L2(d.name.trim()), description: L2(d.description.trim()), type: d.type, university: d.university, area: d.area,
          address: L2(d.address.trim()), contactPhone: d.phone, totalAreaM2: +d.totalArea || 0, floors: +d.floors || 1, bedrooms: +d.bedrooms || 1, bathrooms: +d.bathrooms || 1,
          furnishing: d.furnishing, facilities: [...d.facilities], rules: d.rules.map(L2),
          pricing: { mode: d.pricingMode, monthlyPrice: +d.monthlyPrice || undefined, deposit: +d.deposit || 0, includedUtilities: [...d.utilities], additionalUtilityCosts: L2(d.extraCosts),
            minRentalMonths: +d.minMonths || 1, availableFrom: d.availableFrom, conditions: L2(d.conditions) },
          photos: d.photos.filter((x) => x.progress === undefined).map((x) => ({ id: x.id, src: x.src })), coverPhotoId: d.coverPhotoId ?? undefined,
          status: submit ? 'pending_approval' : 'draft', submittedAt: submit ? OWNER_TODAY : undefined, createdAt: OWNER_TODAY, updatedAt: OWNER_TODAY,
        };
        db.properties.unshift(prop);
        d.rooms.forEach((r) => {
          const rid = uid('room');
          db.rooms.push({ id: rid, propertyId: id, name: L2(r.name), type: r.type, capacity: r.capacity, monthlyPrice: perProp ? 0 : r.type === 'private' ? r.price : 0,
            furnishing: r.furnishing, bathroom: r.bathroom, description: L2(r.description), photos: [] });
          r.beds.forEach((b) => db.beds.push({ id: uid('bed'), roomId: rid, propertyId: id, label: b.label, monthlyPrice: perProp ? 0 : r.type === 'private' ? r.price : b.price, status: b.status }));
        });
        if (submit) {
          logAct('approval', `“${prop.name.en}” submitted for approval`, `«${prop.name.ar}» اتبعت للمراجعة`);
          notify('approval', { en: 'Property submitted for approval', ar: 'العقار اتبعت للمراجعة' },
            { en: `“${prop.name.en}” is pending review by the MAKANZA team.`, ar: `«${prop.name.ar}» مستني مراجعة فريق مكانزا.` }, `/owner/properties/${id}`);
        }
        return id;
      });
      if (!mounted.current) return;
      setBusy(null);
      WZ.submitted = { id, submit }; WZ.data = null; WZ.errors = {}; bump();
      scrollTo({ top: 0 });
      toast(submit ? t('Submitted for approval', 'اتبعت للمراجعة') : t('Draft saved', 'المسودة اتحفظت'));
      timers.current.push(setTimeout(() => {
        if (mounted.current && WZ.submitted?.id === id) { WZ.submitted = null; router.push(p('properties/' + id)); }
      }, 2600));
    }, 900));
  };

  /* ---------- success state ---------- */
  if (WZ.submitted) {
    const { id, submit: sub } = WZ.submitted;
    const prop = db.properties.find((x) => x.id === id);
    const nm = prop ? lt(prop.name) : '';
    return (
      <div className="c success-x" style={{ maxWidth: 640, margin: '20px auto' }}>
        <svg viewBox="0 0 148 148" width="120" height="120" style={{ margin: '0 auto 20px', display: 'block' }} aria-hidden="true">
          <circle cx="74" cy="74" r="72" fill="#EFE3D0" /><path d="M28 70 74 32l46 38" fill="none" stroke="#C4532D" strokeWidth="9" />
          <path d="M44 112V74l30 28 30-28v38" fill="none" stroke="#183A37" strokeWidth="9" /><rect x="68" y="54" width="12" height="12" fill="#E8A33D" />
        </svg>
        <Pill tone={sub ? 'warning' : 'neutral'}>{lt(sub ? PROPERTY_STATUS.pending_approval.label : PROPERTY_STATUS.draft.label)}</Pill>
        <h1 className="h2" style={{ margin: '14px 0 8px' }}>{sub ? t('Submitted for approval', 'اتبعت للمراجعة') : t('Saved as draft', 'اتحفظ مسودة')}</h1>
        <p className="muted" style={{ maxWidth: 460, margin: '0 auto' }}>
          {sub
            ? t(`The MAKANZA team will review “${nm}”. It will be published only after approval — we’ll notify you.`, `فريق مكانزا هيراجع «${nm}». هيتنشر بس بعد الموافقة — وهنبلغك.`)
            : t('Only you can see it. Finish it and submit it whenever you’re ready.', 'إنت بس اللي شايفه. كمّله وابعته وقت ما تحب.')}
        </p>
        <p className="muted-s" style={{ marginTop: 14 }} aria-live="polite">{t('Opening the property page…', 'بنفتح صفحة العقار…')}</p>
        <div className="row wrap" style={{ justifyContent: 'center', ['--gap' as string]: '10px', marginTop: 18 }}>
          <Link href={p('properties/' + id)} className="btn btn-primary" onClick={() => { WZ.submitted = null; }}>{t('Open property', 'افتح العقار')}</Link>
          <Link href={p('properties')} className="btn btn-outline" onClick={() => { WZ.submitted = null; }}>{t('My properties', 'عقاراتي')}</Link>
          <button type="button" className="btn btn-ghost" onClick={() => { wzReset(i18n, db.owner.phone); bump(); }}>{t('Add another', 'إضافة عقار تاني')}</button>
        </div>
      </div>
    );
  }

  /* ---------- wizard ---------- */
  const step = WZ.step, cur = steps[step];
  const prog = Math.round((WZ.done.size / (steps.length - 1)) * 100);
  const last = step === steps.length - 1;
  const body = [<StepBasic key="b" />, <StepDetails key="d" />, <StepRooms key="r" />, <StepPricing key="p" />, <StepPhotos key="ph" />, <StepReview key="rv" go={goTo} />][step];

  return (
    <>
      <PageHead title={t('Add New Property', 'إضافة عقار جديد')} sub={t('Six short steps. Your progress is kept while you move between steps.', '٦ خطوات قصيرة. بياناتك بتتحفظ وإنت بتتنقل بين الخطوات.')}
        actions={<button type="button" className={`btn btn-ghost ${busy === 'top' ? 'is-loading' : ''}`} onClick={() => save(false, 'top')}><Icon name="save" size="sm" />{t('Save as draft', 'حفظ كمسودة')}</button>} />
      <div className="wz">
        <nav className="wz-steps" aria-label={t('Steps', 'الخطوات')}>
          <span className="eyebrow">{t(`${prog}% complete`, `${num(prog)}٪ خلصان`)}</span>
          <div className="wz-prog"><i style={{ width: `${prog}%` }} /></div>
          {steps.map(([l, s], i) => {
            const done = WZ.done.has(i) && i !== step;
            return (
              <button key={i} type="button" className={`wz-step ${i === step ? 'cur' : ''} ${done ? 'done' : ''}`} onClick={() => goTo(i)} aria-current={i === step ? 'step' : undefined}>
                <i>{done ? '✓' : num(i + 1)}</i><span><b>{l}</b><small>{s}</small></span>
              </button>
            );
          })}
        </nav>
        <section className="wz-body">
          <div className="wz-head">
            <span className="eyebrow">{t(`Step ${step + 1} of ${steps.length}`, `خطوة ${num(step + 1)} من ${num(steps.length)}`)}</span>
            <h2>{cur[0]}</h2><p>{cur[1]}</p>
          </div>
          <div className="wz-content" id="wzContent">{body}</div>
          <div className="wz-foot">
            <button type="button" className="btn btn-ghost" onClick={back} disabled={step === 0}><Icon name="arrowL" size="sm" />{t('Back', 'رجوع')}</button>
            <div className="row wrap" style={{ ['--gap' as string]: '10px' }}>
              {last ? (
                <>
                  <button type="button" className={`btn btn-outline ${busy === 'draft' ? 'is-loading' : ''}`} onClick={() => save(false, 'draft')}><Icon name="save" size="sm" />{t('Save as draft', 'حفظ كمسودة')}</button>
                  <button type="button" className={`btn btn-primary ${busy === 'submit' ? 'is-loading' : ''}`} onClick={() => save(true, 'submit')}><Icon name="send" size="sm" />{t('Submit for approval', 'ابعت للمراجعة')}</button>
                </>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => goTo(step + 1)}>{t('Continue', 'كمّل')}<Icon name="arrowR" size="sm" /></button>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
