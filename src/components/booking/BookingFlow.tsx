'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { OWNERS, TYPES, type Listing, type Unit } from '@/lib/data';
import { DEMO_TODAY, PHONE_RE, areaShort, imgSrc, kindLabel, unitTypeLabel } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import { BadgeVerified } from '@/components/ui';
import { useApp } from '@/components/providers/AppProvider';
import { useListing } from '@/lib/api/useListings';
import { createAppointment, createBooking } from '@/lib/api/bookings';
import { ApiError } from '@/lib/api/client';
import { refreshStudentPortal } from '@/lib/student/store';

type Kind = 'viewing' | 'booking';
type Form = { name: string; phone: string; date: string; time: string; people: number; msg: string };
type FieldKey = 'name' | 'phone' | 'date';

const GAP = (g: string) => ({ '--gap': g }) as React.CSSProperties;
const unitIcon = (u: Unit): IconName => (u.kind === 'apartment' ? 'building' : u.type === 'private' ? 'bed' : 'bunk');
const clampPeople = (n: number) => Math.max(1, Math.min(4, Math.round(n) || 1));

/** Viewing / booking request flow: /booking?pid=<listing slug>&unit=…&kind=viewing&date=…&people=…
 *  Booking → `POST /tenant/bookings`; viewing → `POST /tenant/appointments` (students only). */
export function BookingFlow() {
  const sp = useSearchParams();
  const { i18n } = useApp();
  const { listing: p, loading, error, retry } = useListing(sp.get('pid'), i18n.lang);
  if (loading) return <div className="container flow" style={{ minHeight: '60vh' }} aria-busy="true" />;
  if (error) return <BookingLoadError onRetry={retry} />;
  if (!p) return <BookingEmpty />;
  return <Flow key={p.id} p={p} sp={sp} />;
}

/** The listing could not be loaded (not a 404): say so instead of "choose a place first". */
function BookingLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useApp().i18n;
  return (
    <div className="container flow">
      <div className="empty" role="alert">
        <h1 className="h3">{t('We couldn’t load this place', 'معرفناش نحمّل المكان ده')}</h1>
        <p className="muted" style={{ maxWidth: 440, margin: '0 auto 20px' }}>{t('Check your connection and try again.', 'اتأكد من الاتصال وحاول تاني.')}</p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>{t('Try again', 'حاول تاني')}</button>
      </div>
    </div>
  );
}

function BookingEmpty() {
  const { t, href } = useApp().i18n;
  return (
    <div className="container flow">
      <div className="empty">
        <svg className="empty-art" viewBox="0 0 120 96" aria-hidden="true"><path d="M10 44 60 8l50 36" fill="none" stroke="#C4532D" strokeWidth="5" /><path d="M26 90V50l34 30 34-30v40" fill="none" stroke="#183A37" strokeWidth="5" /><rect x="54" y="30" width="12" height="12" fill="#E8A33D" /></svg>
        <h1 className="h3">{t('Choose a place first', 'اختار مكان الأول')}</h1>
        <p className="muted" style={{ maxWidth: 440, margin: '0 auto 20px' }}>{t('To request a viewing or booking, open a listing and pick the room or bed you want.', 'عشان تطلب معاينة أو حجز، افتح إعلان واختار الأوضة أو السرير اللي عايزه.')}</p>
        <Link href={href('/search')} className="btn btn-primary"><Icon name="search" size="sm" />{t('Explore Properties', 'اكتشف العقارات')}</Link>
      </div>
    </div>
  );
}

function Flow({ p, sp }: { p: Listing; sp: URLSearchParams | ReturnType<typeof useSearchParams> }) {
  const { i18n, user, hydrated, toast } = useApp();
  const i = i18n;
  const { t, lt, money, num, fdate, href } = i;

  const initUnit = () => {
    const u = p.units.find((x) => x.id === sp.get('unit'));
    return u && u.status === 'available' ? u.id : (p.units.find((x) => x.status === 'available') ?? p.units[0]).id;
  };
  const qDate = sp.get('date') ?? '';
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<Kind>(sp.get('kind') === 'booking' ? 'booking' : 'viewing');
  const [unitId, setUnitId] = useState(initUnit);
  const [form, setForm] = useState<Form>({
    name: '', phone: '', time: '16:00',
    date: /^\d{4}-\d{2}-\d{2}$/.test(qDate) && qDate >= DEMO_TODAY ? qDate : '',
    people: clampPeople(Number(sp.get('people') ?? 1)), msg: '',
  });
  const [errs, setErrs] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState('');
  const [requestId, setRequestId] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inputs = { name: useRef<HTMLInputElement>(null), phone: useRef<HTMLInputElement>(null), date: useRef<HTMLInputElement>(null) };
  const u = p.units.find((x) => x.id === unitId) ?? p.units[0];

  // Prefill for the signed-in demo student (once persisted state has loaded).
  const prefilled = useRef(false);
  useEffect(() => {
    if (!hydrated || prefilled.current) return;
    prefilled.current = true;
    if (user) setForm((f) => ({ ...f, name: f.name || `${user.first} ${user.last}`, phone: f.phone || user.phone }));
  }, [hydrated, user, lt]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const goStep = (n: number) => { setStep(n); scrollTo({ top: 0 }); };

  /* ---- validation ---- */
  const check = (k: FieldKey, v: string) =>
    k === 'name' ? !!v.trim() : k === 'phone' ? PHONE_RE.test(v.replace(/\s|-/g, '')) : !!v && v >= DEMO_TODAY;
  const setField = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (k !== 'people' && k !== 'msg' && errs[k as FieldKey]) setErrs((e) => ({ ...e, [k]: !check(k as FieldKey, v as string) }));
  };
  const blur = (k: FieldKey) => { if (form[k]) setErrs((e) => ({ ...e, [k]: !check(k, form[k]) })); };
  const fieldCls = (k: FieldKey) => `field ${errs[k] ? 'has-error' : form[k] && check(k, form[k]) ? 'is-valid' : ''}`;

  const submitDetails = (e: FormEvent) => {
    e.preventDefault();
    const keys: FieldKey[] = ['name', 'phone', 'date'];
    const next = Object.fromEntries(keys.map((k) => [k, !check(k, form[k])])) as Record<FieldKey, boolean>;
    setErrs(next);
    const first = keys.find((k) => next[k]);
    if (first) { inputs[first].current?.focus(); return; }
    goStep(3);
  };

  const send = async () => {
    if (!agree || busy) return;
    if (!user) { toast(t('Sign in as a student to send requests', 'ادخل بحساب طالب عشان تبعت طلبات'), 'user', [href('/signin'), t('Sign in', 'ادخل')]); return; }
    if (user.role !== 'student' || !p.apiId) { toast(t('Requests can be sent from student accounts only', 'الطلبات بتتبعت من حسابات الطلبة بس'), 'info'); return; }
    setBusy(true);
    try {
      if (kind === 'booking') {
        const b = await createBooking({ listing_id: p.apiId, message: form.msg.trim() || undefined, desired_move_in: form.date, occupants: form.people });
        setRef(`B-${b.id}`);
        setRequestId(`b-${b.id}`);
      } else {
        const start = new Date(`${form.date}T${form.time || '16:00'}:00`);
        const end = new Date(+start + 60 * 60 * 1000);
        const a = await createAppointment({
          listing_id: p.apiId, starts_at: start.toISOString(), ends_at: end.toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, note: form.msg.trim() || undefined,
        });
        setRef(`V-${a.id}`);
        setRequestId(`v-${a.id}`);
      }
      void refreshStudentPortal(user);
      goStep(4);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      const msg = err?.code === 'duplicate_active_booking' ? t('You already have an active request for this place.', 'عندك طلب نشط للمكان ده بالفعل.')
        : err?.code === 'student_profile_required' ? t('Complete your student profile first.', 'كمّل ملفك كطالب الأول.')
          : err?.code === 'student_not_verified' ? t('Your student profile must be verified before you can book.', 'لازم ملفك كطالب يتوثق قبل ما تحجز.')
          : err?.code === 'too_many_active_bookings' ? t('You have reached the maximum number of active booking requests. Cancel one to send a new request.', 'وصلت لأقصى عدد طلبات حجز نشطة. الغي طلب عشان تبعت طلب جديد.')
          : err?.code === 'listing_unavailable' ? t('This place is no longer available.', 'المكان ده مبقاش متاح.')
            : err?.code === 'appointment_conflict' ? t('That time is already taken — choose another time.', 'المعاد ده محجوز — اختار معاد تاني.')
              : err?.field() ?? err?.message ?? t('Could not send the request', 'مقدرناش نبعت الطلب');
      // An incomplete profile can be fixed on the profile page.
      toast(msg, 'alert', err?.code === 'student_profile_required' ? [href('/dashboard/profile'), t('Open profile', 'افتح الملف')] : undefined);
    } finally {
      setBusy(false);
    }
  };

  if (step === 4) return <Success p={p} u={u} kind={kind} refId={ref} requestId={requestId} />;

  const steps = [t('Select', 'اختار'), t('Your details', 'بياناتك'), t('Review', 'مراجعة'), t('Sent', 'اتبعت')];

  return (
    <div className="container flow">
      <div className="progress" aria-label={t('Progress', 'التقدم')}>
        {steps.map((s, k) => (
          <Fragment key={s}>
            <div className={`pstep ${k + 1 < step ? 'is-done' : ''} ${k + 1 === step ? 'is-cur' : ''}`} aria-current={k + 1 === step ? 'step' : undefined}>
              <span className="pn">{k + 1 < step ? <Icon name="check" size="xs" /> : num(k + 1)}</span><span className="pl">{s}</span>
            </div>
            {k < 3 && <div className={`pline ${k + 1 < step ? 'is-done' : ''}`} aria-hidden="true" />}
          </Fragment>
        ))}
      </div>
      <div className="flow-grid">
        <div>
          {step === 1 && (
            <>
              <h1 className="h2" style={{ marginBottom: 8 }}>{t('What would you like to request?', 'عايز تطلب إيه؟')}</h1>
              <p className="lead" style={{ marginBottom: 24 }}>{t('Choose the request type and the room or bed.', 'اختار نوع الطلب والأوضة أو السرير.')}</p>
              <div className="rtype" role="radiogroup" aria-label={t('Request type', 'نوع الطلب')}>
                {([
                  ['viewing', 'eye', t('Viewing request', 'طلب معاينة'), t('Visit the place first. The owner proposes a time that suits you both.', 'عاين المكان الأول. المالك هيقترح معاد يناسبكم.')],
                  ['booking', 'key', t('Booking request', 'طلب حجز'), t('Ask to reserve this room or bed from your move-in date. The owner reviews and replies.', 'اطلب تحجز الأوضة أو السرير من تاريخ السكن. المالك هيراجع ويرد.')],
                ] as const).map(([k, ic, h, d]) => (
                  <button key={k} type="button" className={`rtype-opt ${kind === k ? 'is-on' : ''}`} role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>
                    <span className="radio" /><span className="ri"><Icon name={ic} /></span>
                    <b style={{ fontSize: 17, color: 'var(--cedar)' }}>{h}</b><span className="muted" style={{ fontSize: 14.5 }}>{d}</span>
                  </button>
                ))}
              </div>
              <h2 className="h4" id="space-h" style={{ margin: '32px 0 12px' }}>{t('Which space?', 'أنهي مكان؟')}</h2>
              <div className="units" role="radiogroup" aria-labelledby="space-h">
                {p.units.map((x) => {
                  const off = x.status !== 'available';
                  return (
                    <button key={x.id} type="button" className={`unit ${x.id === u.id ? 'is-sel' : ''} ${off ? 'is-off' : ''}`} role="radio" aria-checked={x.id === u.id} aria-disabled={off || undefined} onClick={() => { if (!off) setUnitId(x.id); }}>
                      <span className="ui"><Icon name={unitIcon(x)} /></span>
                      <span><b style={{ display: 'block', color: 'var(--cedar)' }}>{lt(x.name)} · {unitTypeLabel(i, x)}</b><small className="muted">{off ? t('Occupied', 'مشغولة') : lt(x.note)}</small></span>
                      <span className="price" style={{ fontSize: 17 }}>{money(x.price)}</span>
                    </button>
                  );
                })}
              </div>
              <h2 className="h4" style={{ margin: '32px 0 12px' }}>{t('How requests work', 'الطلبات بتمشي إزاي')}</h2>
              <div className="status-ladder">
                <div className="cur"><b>1 · {kind === 'viewing' ? t('Viewing request', 'طلب معاينة') : t('Booking request', 'طلب حجز')}</b>{t('You send it — free, no commitment.', 'بتبعته — ببلاش ومن غير التزام.')}</div>
                <div><b>2 · {t('Owner reply', 'رد المالك')}</b>{t('The owner confirms a time or accepts your dates.', 'المالك بيأكد معاد أو بيقبل المواعيد.')}</div>
                <div><b>3 · {t('Confirmed rental', 'إيجار مؤكد')}</b>{t('Only after you both sign the rental agreement.', 'بس بعد ما تمضوا عقد الإيجار.')}</div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 32, ...GAP('10px') }}>
                <Link href={href(`/property/${p.id}`)} className="btn btn-ghost">{t('Back to listing', 'رجوع للإعلان')}</Link>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => goStep(2)}>{t('Continue', 'كمّل')}<Icon name="arrowR" size="sm" /></button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="h2" style={{ marginBottom: 8 }}>{t('Your details', 'بياناتك')}</h1>
              <p className="lead" style={{ marginBottom: 24 }}>{t('The owner uses these to get back to you.', 'المالك هيستخدمها عشان يرد عليك.')}</p>
              <form className="form-grid" noValidate onSubmit={submitDetails}>
                <div className={`${fieldCls('name')} full`}>
                  <label className="label" htmlFor="fName">{t('Full name', 'الاسم بالكامل')}</label>
                  <input ref={inputs.name} className="input" id="fName" name="name" value={form.name} autoComplete="name" required aria-invalid={!!errs.name} aria-describedby="fName-err"
                    onChange={(e) => setField('name', e.target.value)} onBlur={() => blur('name')} />
                  <span className="err" id="fName-err"><Icon name="alert" size="xs" />{t('Please enter your full name.', 'اكتب اسمك بالكامل.')}</span>
                </div>
                <div className={fieldCls('phone')}>
                  <label className="label" htmlFor="fPhone">{t('Phone number', 'رقم الموبايل')}</label>
                  <div className="phone-row">
                    <select className="select" aria-label={t('Country code', 'كود الدولة')}><option>+20</option></select>
                    <input ref={inputs.phone} className="input" id="fPhone" name="phone" inputMode="tel" placeholder="10 1234 5678" value={form.phone} autoComplete="tel" required aria-invalid={!!errs.phone} aria-describedby="fPhone-err"
                      onChange={(e) => setField('phone', e.target.value)} onBlur={() => blur('phone')} />
                  </div>
                  <span className="err" id="fPhone-err"><Icon name="alert" size="xs" />{t('Enter a valid Egyptian mobile number (e.g. 10 1234 5678).', 'اكتب رقم موبايل مصري صحيح (مثلاً 10 1234 5678).')}</span>
                </div>
                <div className={fieldCls('date')}>
                  <label className="label" htmlFor="fDate">{kind === 'viewing' ? t('Preferred viewing / move-in date', 'يوم المعاينة / السكن المفضل') : t('Preferred move-in date', 'تاريخ السكن')}</label>
                  <input ref={inputs.date} className="input" id="fDate" name="date" type="date" min={DEMO_TODAY} value={form.date} required aria-invalid={!!errs.date} aria-describedby="fDate-err"
                    onChange={(e) => setField('date', e.target.value)} onBlur={() => blur('date')} />
                  <span className="err" id="fDate-err"><Icon name="alert" size="xs" />{t('Choose a date.', 'اختار تاريخ.')}</span>
                </div>
                {kind === 'viewing' && (
                  <div className="field">
                    <label className="label" htmlFor="fTime">{t('Preferred viewing time', 'معاد المعاينة المفضل')}</label>
                    <input className="input" id="fTime" name="time" type="time" value={form.time} onChange={(e) => setField('time', e.target.value)} />
                  </div>
                )}
                <div className="field">
                  <span className="label" id="fPeopleL">{t('Number of occupants', 'عدد الأفراد')}</span>
                  <div className="stepper" role="group" aria-labelledby="fPeopleL" style={{ width: 160, justifyContent: 'space-between' }}>
                    <button type="button" disabled={form.people <= 1} aria-label="-" onClick={() => setField('people', clampPeople(form.people - 1))}><Icon name="minus" size="sm" /></button>
                    <span className="num" aria-live="polite">{num(form.people)}</span>
                    <button type="button" disabled={form.people >= 4} aria-label="+" onClick={() => setField('people', clampPeople(form.people + 1))}><Icon name="plus" size="sm" /></button>
                  </div>
                </div>
                <div className="field full">
                  <label className="label" htmlFor="fMsg">{t('Message to the owner', 'رسالة للمالك')} <span className="hint">({t('optional', 'اختياري')})</span></label>
                  <textarea className="textarea" id="fMsg" name="msg" maxLength={400} value={form.msg}
                    placeholder={t('Introduce yourself — your university, faculty and any questions.', 'عرّف نفسك — جامعتك وكليتك وأي أسئلة.')}
                    onChange={(e) => setField('msg', e.target.value)} />
                  <span className="hint" style={{ textAlign: 'end' }} aria-live="polite">{num(form.msg.length)}/400</span>
                </div>
                <div className="full row" style={{ justifyContent: 'space-between', marginTop: 12, ...GAP('10px') }}>
                  <button type="button" className="btn btn-ghost" onClick={() => goStep(1)}><Icon name="arrowL" size="sm" />{t('Back', 'رجوع')}</button>
                  <button type="submit" className="btn btn-primary btn-lg">{t('Review request', 'راجع الطلب')}<Icon name="arrowR" size="sm" /></button>
                </div>
              </form>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="h2" style={{ marginBottom: 8 }}>{t('Review your request', 'راجع طلبك')}</h1>
              <p className="lead" style={{ marginBottom: 24 }}>{t('Check everything before sending.', 'اتأكد من كل حاجة قبل ما تبعت.')}</p>
              <div className="card card-pad review-list">
                <div className="sum-row"><span>{t('Request type', 'نوع الطلب')}</span><span>{kindLabel(i, kind)}</span></div>
                <div className="sum-row"><span>{t('Space', 'المكان')}</span><span>{lt(u.name)} · {unitTypeLabel(i, u)}</span></div>
                <div className="sum-row"><span>{t('Name', 'الاسم')}</span><span>{form.name}</span></div>
                <div className="sum-row"><span>{t('Phone', 'الموبايل')}</span><span dir="ltr">+20 {form.phone}</span></div>
                <div className="sum-row"><span>{t('Preferred date', 'التاريخ المفضل')}</span><span>{fdate(form.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
                <div className="sum-row"><span>{t('Occupants', 'الأفراد')}</span><span>{num(form.people)}</span></div>
                {form.msg && <div className="sum-row" style={{ flexDirection: 'column' }}><span>{t('Message', 'الرسالة')}</span><span style={{ textAlign: 'start', fontWeight: 400 }}>{form.msg}</span></div>}
                <div className="sum-row" style={{ border: 0 }}><span>{t('Monthly rent', 'الإيجار الشهري')}</span><span className="price" style={{ fontSize: 20 }}>{money(u.price)}</span></div>
              </div>
              <div className="notice" style={{ marginTop: 16 }}><Icon name="info" /><span>{kind === 'viewing'
                ? t('This is a viewing request. It doesn’t reserve the space or guarantee availability.', 'ده طلب معاينة. مش بيحجز المكان ولا بيضمن إنه متاح.')
                : t('This is a booking request, not a confirmed rental. The space is only yours once the owner accepts and you both sign the rental agreement.', 'ده طلب حجز، مش إيجار مؤكد. المكان بيبقى ليك بس لما المالك يقبل وتمضوا عقد الإيجار.')}</span></div>
              <label className="check" style={{ marginTop: 16 }}>
                <input type="checkbox" id="agree" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                {t('I agree to share my details with this owner and accept the', 'موافق أشارك بياناتي مع المالك وأقبل')} <Link href={href('/terms')} className="link">{t('Terms', 'الشروط')}</Link>
              </label>
              <div className="row" style={{ justifyContent: 'space-between', marginTop: 24, ...GAP('10px') }}>
                <button type="button" className="btn btn-ghost" onClick={() => goStep(2)}><Icon name="arrowL" size="sm" />{t('Edit details', 'عدّل البيانات')}</button>
                <button type="button" className={`btn btn-primary btn-lg ${busy ? 'is-loading' : ''}`} disabled={!agree} aria-busy={busy} onClick={send}>
                  <Icon name="check" size="sm" />{kind === 'viewing' ? t('Send viewing request', 'ابعت طلب المعاينة') : t('Send booking request', 'ابعت طلب الحجز')}
                </button>
              </div>
            </>
          )}
        </div>

        <aside className="card summary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgSrc(p.imgs[0])} alt="" />
          <div className="card-pad">
            <div className="row wrap" style={{ ...GAP('6px'), marginBottom: 10 }}>{p.verified && <BadgeVerified />}<span className="badge badge-soft">{lt(TYPES[p.type].name)}</span></div>
            <b className="pcard-title" style={{ fontSize: 17, display: 'block' }}>{lt(p.title)}</b>
            <p className="pcard-loc" style={{ margin: '6px 0 14px' }}><Icon name="pin" />{areaShort(i, p)}</p>
            <div className="sum-row"><span>{t('Space', 'المكان')}</span><span>{lt(u.name)}</span></div>
            <div className="sum-row"><span>{t('Request', 'الطلب')}</span><span>{kindLabel(i, kind)}</span></div>
            <div className="sum-row" style={{ border: 0 }}><span>{t('Monthly rent', 'الإيجار الشهري')}</span><span className="price" style={{ fontSize: 18 }}>{money(u.price)}</span></div>
            <p className="hint row" style={{ ...GAP('6px'), marginTop: 6 }}><Icon name="lock" size="xs" />{t('No payment needed to send a request.', 'مفيش دفع عشان تبعت طلب.')}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Success({ p, u, kind, refId, requestId }: { p: Listing; u: Unit; kind: Kind; refId: string; requestId: string }) {
  const { i18n: i, user } = useApp();
  const track = requestId ? `/dashboard/requests/${requestId}` : user?.role === 'student' ? '/dashboard/requests' : '/signin';
  const { t, lt, money, href } = i;
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h1.current?.focus(); }, []);
  return (
    <div className="container success">
      <div className="success-art"><svg viewBox="0 0 148 148" aria-hidden="true"><circle cx="74" cy="74" r="72" fill="#EFE3D0" /><path d="M28 70 74 32l46 38" fill="none" stroke="#C4532D" strokeWidth="9" /><path className="d2" d="M44 112V74l30 28 30-28v38" fill="none" stroke="#183A37" strokeWidth="9" /><rect x="68" y="54" width="12" height="12" fill="#E8A33D" /></svg></div>
      <span className="status st-pending" style={{ marginBottom: 16 }}>{kindLabel(i, kind)} · {t('Sent', 'اتبعت')}</span>
      <h1 ref={h1} tabIndex={-1} className="h1" style={{ margin: '12px 0' }}>{t('Your request has been sent!', 'طلبك اتبعت!')}</h1>
      <p className="lead">{t('Thank you for choosing MAKANZA. The property owner will contact you to discuss the next steps.', 'شكراً إنك اخترت مكانزا. صاحب العقار هيتواصل معاك عشان تتفقوا على الخطوات الجاية.')}</p>
      <div className="card card-pad" style={{ marginTop: 28, textAlign: 'start' }}>
        <div className="row" style={GAP('14px')}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgSrc(p.imgs[0])} alt="" style={{ width: 72, height: 60, borderRadius: 10, objectFit: 'cover' }} />
          <div><b style={{ color: 'var(--cedar)' }}>{lt(p.title)}</b><p className="caption">{lt(u.name)} · {money(u.price)} {t('/ month', '/ شهر')} · {t('Ref.', 'رقم')} <span className="num">{refId}</span></p></div>
        </div>
        <div className="timeline">
          <div className="tl done"><span className="dot"><Icon name="check" size="sm" /></span><div><b>{t('Request sent', 'الطلب اتبعت')}</b><small>{t('Just now', 'دلوقتي')}</small></div></div>
          <div className="tl cur"><span className="dot"><Icon name="clock" size="sm" /></span><div><b>{t('Owner reviews your request', 'المالك بيراجع طلبك')}</b><small>{lt((p.ownerData ?? OWNERS[p.owner])?.reply) || t('You will be notified when the owner replies', 'هيوصلك إشعار لما المالك يرد')}</small></div></div>
          <div className="tl"><span className="dot"><Icon name={kind === 'viewing' ? 'eye' : 'chat'} size="sm" /></span><div><b>{kind === 'viewing' ? t('Viewing confirmed', 'المعاينة تتأكد') : t('Owner accepts your dates', 'المالك يقبل المواعيد')}</b><small>{t('You’ll get a notification and SMS', 'هيوصلك إشعار ورسالة')}</small></div></div>
          <div className="tl"><span className="dot"><Icon name="doc" size="sm" /></span><div><b>{t('Confirmed rental', 'إيجار مؤكد')}</b><small>{t('Only after signing the rental agreement', 'بس بعد إمضاء عقد الإيجار')}</small></div></div>
        </div>
      </div>
      <div className="row wrap" style={{ justifyContent: 'center', ...GAP('10px'), marginTop: 28 }}>
        <Link href={href(track)} className="btn btn-primary btn-lg">{t('Track my request', 'تابع طلبي')}</Link>
        <Link href={href('/search')} className="btn btn-outline btn-lg">{t('Keep exploring', 'كمّل تدوير')}</Link>
      </div>
    </div>
  );
}
