'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { TYPES, type TypeId } from '@/lib/data';
import { DEMO_TODAY } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { AuthShell } from './AuthShell';
import { gap } from './style';
import { saveStudentProfile } from '@/lib/api/auth';
import { fetchUniversities, type RefItem } from '@/lib/api/listings';
import { ApiError } from '@/lib/api/client';

type Setup = { uni: number | 'other' | null; year: number; types: TypeId[]; budget: number; move: string; gender: '' | 'female' | 'male' };

export function ProfileSetup() {
  const { i18n, toast, user } = useApp();
  // Profile setup needs the signed-in student (session from sign-up); guests are sent to sign in.
  const ensureSignedIn = () => { if (!user) router.push(href('/signin')); };
  const { t, lt, num, money, href } = i18n;
  const router = useRouter();
  /** Saves university + year to `PUT /tenant/student-profile`. Budget, types, move-in and gender have no API field yet. */
  // Saves the chosen university and year (`PUT /tenant/student-profile`). Faculty is chosen later on the profile page.
  // Resolves 'saved' or 'skipped' (not a student, or "other"/nothing chosen); API failures throw.
  const saveProfile = async (): Promise<'saved' | 'skipped'> => {
    if (user?.role !== 'student' || typeof d.uni !== 'number') return 'skipped';
    await saveStudentProfile({ university_id: d.uni, year_of_study: d.year });
    return 'saved';
  };
  // Universities from the API (active only).
  const [unis, setUnis] = useState<{ list: RefItem[]; loading: boolean; error: boolean }>({ list: [], loading: true, error: false });
  const [unisAttempt, setUnisAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setUnis((x) => ({ ...x, loading: true, error: false }));
    fetchUniversities().then((list) => live && setUnis({ list, loading: false, error: false }), () => live && setUnis({ list: [], loading: false, error: true }));
    return () => { live = false; };
  }, [unisAttempt]);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(1);
  const [d, setD] = useState<Setup>({ uni: null, year: 2, types: ['private'], budget: 5000, move: '2027-02-01', gender: '' });
  const [notify, setNotify] = useState(true);
  const headRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);

  // Move focus to the new step's heading so keyboard/screen-reader users follow along.
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    headRef.current?.focus();
  }, [step]);

  const patch = (p: Partial<Setup>) => setD((s) => ({ ...s, ...p }));
  const toggleType = (k: TypeId) => patch({ types: d.types.includes(k) ? d.types.filter((x) => x !== k) : [...d.types, k] });
  const finish = () => {
    if (!user) { ensureSignedIn(); return; }
    setSaving(true);
    saveProfile().then(() => {
      router.push(href('/dashboard'));
      toast(t('Profile ready — welcome to MAKANZA!', 'الملف جاهز — أهلاً بيك في مكانزا!'), 'sparkle');
    }, (e: unknown) => {
      setSaving(false);
      toast(`${t('Could not save your profile', 'مقدرناش نحفظ الملف')}${e instanceof ApiError ? ` — ${e.field() ?? e.message}` : ''}`, 'alert');
    });
  };
  const next = () => (step < 3 ? setStep(step + 1) : finish());
  const skip = () => { ensureSignedIn(); };

  const uniOpt = (k: number | 'other', icon: 'cap' | 'compass', label: string) => (
    <button key={k} type="button" className={`rtype-opt${d.uni === k ? ' is-on' : ''}`} role="radio" aria-checked={d.uni === k}
      onClick={() => patch({ uni: k })} style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
      <span className="ri"><Icon name={icon} /></span>
      <b style={{ color: 'var(--cedar)' }}>{label}</b>
      <span className="radio" style={{ top: '50%', transform: 'translateY(-50%)' }} />
    </button>
  );
  const chip = (on: boolean, onClick: () => void, children: React.ReactNode, key?: string) => (
    <button key={key} type="button" className={`chip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={onClick}>{children}</button>
  );

  return (
    <AuthShell art="hero">
      <div className="setup-steps" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-label={t('Step', 'خطوة') + ` ${num(step)} / ${num(3)}`}>
        {[1, 2, 3].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}
      </div>

      {step === 1 && (
        <>
          <h1 className="h2" ref={headRef} tabIndex={-1}>{t('Where do you study?', 'بتدرس فين؟')}</h1>
          <p className="muted" style={{ marginBottom: 24 }}>{t('We’ll show places close to your campus first.', 'هنوريك الأماكن القريبة من جامعتك الأول.')}</p>
          <div className="stack" style={gap(10)} role="radiogroup" aria-label={t('Where do you study?', 'بتدرس فين؟')}>
            {unis.loading && <p className="muted" aria-busy="true">{t('Loading universities…', 'جاري تحميل الجامعات…')}</p>}
            {unis.error && (
              <p role="alert" className="muted">{t('Universities could not be loaded.', 'معرفناش نحمّل الجامعات.')}{' '}
                <button type="button" className="link" onClick={() => setUnisAttempt((n) => n + 1)}>{t('Try again', 'حاول تاني')}</button></p>
            )}
            {unis.list.map((u) => uniOpt(u.id, 'cap', u.name))}
            {uniOpt('other', 'compass', t('Other / not a student yet', 'حاجة تانية / لسه مش طالب'))}
          </div>
          <div className="field" style={{ marginTop: 18 }}>
            <label className="label" htmlFor="year">{t('Academic year', 'السنة الدراسية')}</label>
            <select className="select" id="year" value={d.year} onChange={(e) => patch({ year: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>{t('Year ' + y, 'سنة ' + num(y))}</option>)}
            </select>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="h2" ref={headRef} tabIndex={-1}>{t('What are you looking for?', 'بتدور على إيه؟')}</h1>
          <p className="muted" style={{ marginBottom: 24 }}>{t('Pick all that apply.', 'اختار كل اللي يناسبك.')}</p>
          <div className="fchips">
            {(Object.keys(TYPES) as TypeId[]).map((k) =>
              chip(d.types.includes(k), () => toggleType(k), <><Icon name={TYPES[k].icon} size="sm" />{lt(TYPES[k].name)}</>, k))}
          </div>
          <div className="field" style={{ marginTop: 24 }}>
            <label className="label" htmlFor="sbudget">{t('Monthly budget', 'الميزانية الشهرية')}: <span className="num rust">{money(d.budget)}</span></label>
            <input id="sbudget" type="range" className="range" min={1000} max={15000} step={500} value={d.budget}
              aria-valuetext={money(d.budget)} onChange={(e) => patch({ budget: Number(e.target.value) })} />
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label className="label" htmlFor="smove">{t('When do you want to move in?', 'عايز تسكن إمتى؟')}</label>
            <input className="input" id="smove" type="date" value={d.move} min={DEMO_TODAY} onChange={(e) => patch({ move: e.target.value })} />
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <h1 className="h2" ref={headRef} tabIndex={-1}>{t('Almost done', 'خلاص قربنا')}</h1>
          <p className="muted" style={{ marginBottom: 24 }}>{t('Optional — helps us suggest places whose rules fit you.', 'اختياري — بيساعدنا نقترح أماكن قواعدها تناسبك.')}</p>
          <div className="field">
            <span className="label">{t('Housing preference', 'تفضيل السكن')}</span>
            <div className="fchips">
              {([['female', t('Female-only housing', 'سكن طالبات')], ['male', t('Male-only housing', 'سكن طلبة')], ['', t('Prefer not to say', 'مش عايز أحدد')]] as const).map(([v, l]) =>
                chip(d.gender === v, () => patch({ gender: v }), l, v || 'none'))}
            </div>
          </div>
          <label className="check" style={{ marginTop: 18 }}>
            <span className="switch"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /></span>
            {t('Notify me about new places near my university', 'بلغني بالأماكن الجديدة جنب جامعتي')}
          </label>
        </>
      )}

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 32 }}>
        {step > 1 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}><Icon name="arrowL" size="sm" />{t('Back', 'رجوع')}</button>
        ) : (
          <Link href={href('/dashboard')} className="btn btn-ghost" onClick={skip}>{t('Skip', 'تخطي')}</Link>
        )}
        <button type="button" className={`btn btn-primary btn-lg${saving ? ' is-loading' : ''}`} onClick={next} disabled={saving}>
          {step < 3 ? t('Continue', 'كمّل') : t('Finish', 'خلصنا')}<Icon name="arrowR" size="sm" />
        </button>
      </div>
    </AuthShell>
  );
}
