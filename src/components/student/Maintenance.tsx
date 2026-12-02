'use client';

/* ==========================================================
   Maintenance: list · new request form · request details (design B2 p-req.js + main.js).
   A maintenance request can only be created for the property of the active rental.
   ========================================================== */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react';
import { L, type LText } from '@/lib/i18n';
import { MAINT_PRIORITY, MAINT_STATUS } from '@/lib/portal/labels';
import { MAINT_CAT } from '@/lib/student/seed';
import type { MaintCategory, Maintenance as MaintItem } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { BackLink, EmptyState, Field, PageHead, PropCell, StatusPill, useFakeLoad } from '@/components/portal/ui';
import { KV, NoRentalState, PRIO_C, maintImg } from './req/shared';

const gap = (v: string) => ({ ['--gap' as string]: v }) as CSSProperties;
type Prio = MaintItem['priority'];
const PRIOS: Prio[] = ['low', 'medium', 'high', 'urgent'];
const MAX_PHOTOS = 4;

/* Filter + draft state survive navigation (design module-level MF / MNEW). */
let MF = { status: '', prio: '' };
let MNEW: { photos: string[]; category: MaintCategory | ''; priority: Prio } = { photos: [], category: '', priority: 'medium' };

/* ---------- list ---------- */
export function Maintenance() {
  const { t, lt, num } = useI18n();
  const { api, fmt, p } = usePortal();
  const router = useRouter();
  const [f, setF] = useState(() => MF);
  useEffect(() => { MF = f; }, [f]);

  const a = api.activeRental();
  const all = api.maintenance();
  const l = all.filter((m) => (!f.status || m.status === f.status) && (!f.prio || m.priority === f.prio));
  const ap = a ? api.property(a.propertyId) : null;

  const addBtn = a
    ? <Link href={p('maintenance/new')} className="btn btn-primary"><Icon name="plus" size="sm" />{t('New maintenance request', 'طلب صيانة جديد')}</Link>
    : <button type="button" className="btn btn-primary" disabled title={t('Needs an active rental', 'محتاج إيجار حالي')}><Icon name="lock" size="sm" />{t('New maintenance request', 'طلب صيانة جديد')}</button>;

  const go = (id: string) => router.push(p('maintenance/' + id));

  return (
    <>
      <PageHead
        title={t('Maintenance', 'الصيانة')}
        sub={a
          ? t(`Report problems at ${ap?.name.en ?? ''} and follow them until they’re fixed.`, `بلّغ عن أي مشكلة في ${ap?.name.ar ?? ''} وتابعها لحد ما تتصلح.`)
          : t('You can report new problems only while you have an active rental.', 'تقدر تبلّغ عن مشاكل جديدة بس وإنت عندك إيجار حالي.')}
        actions={addBtn}
      />
      {!a && (
        <div className="notice cedar" style={{ marginBottom: 16 }}>
          <Icon name="lock" /><span>{t('No active rental — new requests are disabled. Your past requests are kept below.', 'مفيش إيجار حالي — الطلبات الجديدة متوقفة. طلباتك القديمة محفوظة تحت.')}</span>
        </div>
      )}
      {all.length > 0 && (
        <div className="fbar">
          <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label={t('Status', 'الحالة')}>
            <option value="">{t('All statuses', 'كل الحالات')}</option>
            {Object.entries(MAINT_STATUS).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
          </select>
          <select className="select" value={f.prio} onChange={(e) => setF({ ...f, prio: e.target.value })} aria-label={t('Priority', 'الأولوية')}>
            <option value="">{t('All priorities', 'كل الأولويات')}</option>
            {Object.entries(MAINT_PRIORITY).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
          </select>
          <span className="fcount">{t(`${l.length} requests`, `${num(l.length)} طلب`)}</span>
        </div>
      )}
      {l.length ? (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr>
            <th>{t('Request', 'الطلب')}</th><th>{t('Property · room', 'العقار · المكان')}</th><th>{t('Submitted', 'اتبعت')}</th>
            <th>{t('Priority', 'الأولوية')}</th><th>{t('Status', 'الحالة')}</th><th><span className="sr-only">{t('Open', 'افتح')}</span></th>
          </tr></thead>
          <tbody>
            {l.map((m) => {
              const r = api.rental(m.rentalId);
              const cat = MAINT_CAT[m.category] ?? MAINT_CAT.other;
              return (
                <tr key={m.id} className="clickable" tabIndex={0} role="link" aria-label={`${lt(m.title)} · ${m.id.toUpperCase()}`}
                  onClick={() => go(m.id)} onKeyDown={(e) => { if (e.key === 'Enter') go(m.id); }}>
                  <td><div className="row" style={gap('12px')}>
                    <span className="feed-ic t-terra" style={{ borderInlineStart: `3px solid ${PRIO_C[m.priority]}` }}><Icon name={cat[1]} /></span>
                    <div><b style={{ color: 'var(--cedar)' }}>{lt(m.title)}</b><br /><small className="muted-s num">{m.id.toUpperCase()} · {lt(cat[0])}</small></div>
                  </div></td>
                  <td><b style={{ fontWeight: 600 }}>{lt(api.property(r?.propertyId)?.name)}</b><br /><small className="muted-s">{lt(m.space)}</small></td>
                  <td className="nowrap muted-s">{fmt.fdate(m.submittedAt)}</td>
                  <td><StatusPill map={MAINT_PRIORITY} k={m.priority} /></td>
                  <td><StatusPill map={MAINT_STATUS} k={m.status} /></td>
                  <td><Icon name="chevR" size="sm" /></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      ) : all.length
        ? <EmptyState title={t('No requests match', 'مفيش طلبات مطابقة')} body=""
            action={<button type="button" className="btn btn-outline" onClick={() => setF({ status: '', prio: '' })}>{t('Clear filters', 'امسح الفلاتر')}</button>} />
        : <EmptyState title={t('No maintenance requests', 'مفيش طلبات صيانة')}
            body={a ? t('Something broken or not working? Let your landlord know.', 'في حاجة بايظة؟ بلّغ المالك.') : t('Maintenance requests are linked to an active rental.', 'طلبات الصيانة مربوطة بإيجار حالي.')}
            action={a ? addBtn : undefined} />}
    </>
  );
}

/* ---------- new request ---------- */
type ErrKey = 'title' | 'category' | 'description';

export function MaintenanceNew() {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { api, fmt, p, actions } = usePortal();
  const router = useRouter();
  const [loading, fakeLoad] = useFakeLoad();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [space, setSpace] = useState(0);
  const [category, setCategory] = useState<MaintCategory | ''>(() => MNEW.category);
  const [priority, setPriority] = useState<Prio>(() => MNEW.priority);
  const [photos, setPhotos] = useState<string[]>(() => MNEW.photos);
  const [errors, setErrors] = useState<Partial<Record<ErrKey, string>>>({});
  const [over, setOver] = useState(false);
  useEffect(() => { MNEW = { photos, category, priority }; }, [photos, category, priority]);

  const titleRef = useRef<HTMLInputElement>(null);
  const catRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef(photos);
  useEffect(() => { photosRef.current = photos; }, [photos]);

  const a = api.activeRental();
  const back = <BackLink href={p('maintenance')}>{t('Back to maintenance', 'رجوع للصيانة')}</BackLink>;
  if (!a) return (
    <>
      {back}
      <NoRentalState title={t('You can’t submit maintenance requests', 'مش هينفع تبعت طلب صيانة')}
        body={t('Maintenance requests can only be submitted for a property you are currently renting.', 'طلبات الصيانة بتتبعت بس للعقار اللي إنت ساكن فيه حالياً.')} />
    </>
  );

  const prop = api.property(a.propertyId);
  const spaces: LText[] = [
    L(a.room.name.en + (a.bed ? ` · Bed ${a.bed}` : ''), a.room.name.ar + (a.bed ? ` · سرير ${a.bed}` : '')),
    ...(prop?.sharedSpaces ?? []),
    L('Whole flat / other', 'الشقة كلها / حاجة تانية'),
  ];

  const clearErr = (k: ErrKey) => errors[k] && setErrors((e) => ({ ...e, [k]: undefined }));

  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    const fs = Array.from(files).filter((f) => f.type.startsWith('image/'));
    const room = MAX_PHOTOS - photosRef.current.length;
    if (fs.length > room) toast(t('Up to 4 photos', 'لحد ٤ صور'), 'alert');
    fs.slice(0, Math.max(0, room)).forEach((f) => {
      const r = new FileReader();
      r.onload = () => setPhotos((ps) => (ps.length >= MAX_PHOTOS ? ps : [...ps, String(r.result)]));
      r.readAsDataURL(f);
    });
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); addPhotos(e.dataTransfer.files); };

  const submit = () => {
    const er: Partial<Record<ErrKey, string>> = {};
    if (title.trim().length < 4) er.title = t('Give the request a short title (4+ characters).', 'اكتب عنوان قصير (٤ حروف أو أكتر).');
    if (!category) er.category = t('Choose a category.', 'اختار نوع المشكلة.');
    if (description.trim().length < 15) er.description = t('Describe the problem in at least 15 characters.', 'اوصف المشكلة في ١٥ حرف على الأقل.');
    setErrors(er);
    const first = er.title ? titleRef.current : er.category ? catRef.current?.querySelector('button') : er.description ? descRef.current : null;
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => first.focus({ preventScroll: true }), 300);
      toast(t('Please complete the highlighted fields', 'كمّل الخانات المعلّمة'), 'alert');
      return;
    }
    fakeLoad(() => {
      const tt = title.trim(), desc = description.trim(), n = notes.trim();
      try {
        const id = actions.createMaintenance({
          title: L(tt, tt), description: L(desc, desc), category: category as MaintCategory, priority,
          space: spaces[space] ?? spaces[0], images: [...photos], notes: L(n, n),
        });
        MNEW = { photos: [], category: '', priority: 'medium' };
        router.push(p('maintenance/' + id));
        toast(t('Request sent to your landlord', 'الطلب اتبعت للمالك'));
      } catch {
        toast(t('You can’t submit maintenance requests', 'مش هينفع تبعت طلب صيانة'), 'alert');
      }
    }, 800);
  };

  return (
    <>
      {back}
      <PageHead title={t('New maintenance request', 'طلب صيانة جديد')} sub={t('Describe the problem clearly — photos help your landlord fix it faster.', 'اوصف المشكلة بوضوح — الصور بتساعد المالك يصلّحها أسرع.')} />
      <form className="c mform" id="mForm" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="mform-prop">
          <PropCell p={prop} sub={`${fmt.spaceText(a)} · ${t('selected from your active rental', 'من إيجارك الحالي')}`} />
          <span className="pill tone-success dot">{t('Your current home', 'سكنك الحالي')}</span>
        </div>
        <div className="fg">
          <Field className="full" label={t('Request title', 'عنوان الطلب')} htmlFor="mTitle" req error={errors.title}>
            <input ref={titleRef} id="mTitle" className="input" name="title" maxLength={80} value={title} aria-invalid={!!errors.title}
              onChange={(e) => { setTitle(e.target.value); clearErr('title'); }} placeholder={t('e.g. Kitchen tap is leaking', 'مثلاً حنفية المطبخ بتنقط')} />
          </Field>
          <Field className="full" label={t('Category', 'نوع المشكلة')} req error={errors.category}>
            <div className="cats" ref={catRef} role="group" aria-label={t('Category', 'نوع المشكلة')}>
              {(Object.entries(MAINT_CAT) as [MaintCategory, (typeof MAINT_CAT)[MaintCategory]][]).map(([k, [l, i]]) => (
                <button key={k} type="button" className={category === k ? 'is-on' : ''} aria-pressed={category === k}
                  onClick={() => { setCategory(k); clearErr('category'); }}>
                  <Icon name={i} /><span>{lt(l)}</span>
                </button>
              ))}
            </div>
          </Field>
          <Field className="full" label={t('Problem description', 'وصف المشكلة')} htmlFor="mDesc" req error={errors.description} hint={t('At least 15 characters.', '١٥ حرف على الأقل.')}>
            <textarea ref={descRef} id="mDesc" className="textarea" name="description" maxLength={800} value={description} aria-invalid={!!errors.description}
              onChange={(e) => { setDescription(e.target.value); clearErr('description'); }} placeholder={t('What happened, since when, and what you’ve tried', 'إيه اللي حصل، من إمتى، وجربت إيه')} />
          </Field>
          <Field label={t('Where is the problem?', 'المشكلة فين؟')} htmlFor="mSpace">
            <select id="mSpace" className="select" name="space" value={space} onChange={(e) => setSpace(+e.target.value)}>
              {spaces.map((s, i) => <option key={i} value={i}>{lt(s)}</option>)}
            </select>
          </Field>
          <Field label={t('Priority', 'الأولوية')} hint={t('Urgent = safety risk, no water, no electricity or locked out.', 'عاجل = خطر، أو مفيش مية/كهربا، أو مقفول عليك برة.')}>
            <div className="seg prio" style={{ display: 'flex' }} role="group" aria-label={t('Priority', 'الأولوية')}>
              {PRIOS.map((k) => (
                <button key={k} type="button" className={priority === k ? 'is-on' : ''} aria-pressed={priority === k} onClick={() => setPriority(k)} style={{ flex: 1, justifyContent: 'center' }}>
                  <i style={{ width: 8, height: 8, borderRadius: '50%', background: PRIO_C[k] }} />{lt(MAINT_PRIORITY[k].label)}
                </button>
              ))}
            </div>
          </Field>
          <div className="full">
            <Field label={t('Photos', 'الصور')}>
              <label className={`drop ${over ? 'is-over' : ''}`} tabIndex={0} role="button" aria-label={t('Add photos of the problem', 'ضيف صور للمشكلة')}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
                <Icon name="camera" />
                <b style={{ color: 'var(--cedar)' }}>{t('Add photos of the problem', 'ضيف صور للمشكلة')}</b>
                <span className="muted-s">{t('Up to 4 images · JPG or PNG', 'لحد ٤ صور · JPG أو PNG')}</span>
              </label>
              <div className="photos" id="mPhotos" style={{ marginTop: 12 }}>
                {photos.map((ph, i) => (
                  <div className="photo-t" key={i}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ph} alt="" />
                    <div className="acts" style={{ opacity: 1 }}>
                      <button type="button" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} aria-label={t('Remove photo', 'شيل الصورة')} style={{ color: 'var(--rust)' }}><Icon name="trash" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </Field>
          </div>
          <Field className="full" label={t('Additional notes', 'ملاحظات إضافية')} htmlFor="mNotes">
            <input id="mNotes" className="input" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('e.g. Best time to visit: after 4 pm', 'مثلاً أنسب وقت للزيارة بعد ٤ العصر')} />
          </Field>
        </div>
        <div className="mform-f">
          <Link href={p('maintenance')} className="btn btn-ghost">{t('Cancel', 'إلغاء')}</Link>
          <button type="submit" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading} aria-busy={loading}>
            <Icon name="send" size="sm" />{t('Submit request', 'ابعت الطلب')}
          </button>
        </div>
      </form>
    </>
  );
}

/* ---------- details ---------- */
export function MaintenanceDetail({ id }: { id: string }) {
  const { t, lt, num } = useI18n();
  const { toast } = useApp();
  const { api, fmt, p, actions } = usePortal();
  const [follow, setFollow] = useState('');
  const followRef = useRef<HTMLTextAreaElement>(null);

  const m = api.maint(id);
  const back = <BackLink href={p('maintenance')}>{t('Back to maintenance', 'رجوع للصيانة')}</BackLink>;
  if (!m) return (
    <>
      {back}
      <EmptyState title={t('Request not found', 'الطلب مش موجود')} body={t('This request doesn’t exist or is no longer available.', 'الطلب ده مش موجود أو مبقاش متاح.')}
        action={<Link href={p('maintenance')} className="btn btn-outline"><Icon name="wrench" size="sm" />{t('Maintenance', 'الصيانة')}</Link>} />
    </>
  );

  const r = api.rental(m.rentalId);
  const pr = api.property(r?.propertyId);
  const ll = api.landlord(r?.ownerId);
  const cat = MAINT_CAT[m.category] ?? MAINT_CAT.other;
  const order = ['new', 'in_progress', 'resolved'];

  const sendFollow = () => {
    const v = follow.trim();
    if (v.length < 3) { followRef.current?.focus(); toast(t('Write a short follow-up', 'اكتب متابعة قصيرة'), 'alert'); return; }
    actions.addFollowUp(m.id, v);
    setFollow('');
    toast(t('Follow-up sent (demo)', 'المتابعة اتبعتت (تجريبي)'), 'send');
  };

  const rows: [string, ReactNode][] = [
    [t('Property', 'العقار'), lt(pr?.name)],
    [t('Location', 'المكان'), lt(m.space)],
    [t('Category', 'النوع'), lt(cat[0])],
    [t('Priority', 'الأولوية'), <StatusPill key="p" map={MAINT_PRIORITY} k={m.priority} />],
    [t('Submitted', 'اتبعت'), fmt.fdate(m.submittedAt)],
    ...(lt(m.notes) ? [[t('Additional notes', 'ملاحظات'), lt(m.notes)] as [string, ReactNode]] : []),
  ];

  return (
    <>
      {back}
      <PageHead
        title={lt(m.title)}
        sub={<><span className="num">{m.id.toUpperCase()}</span> · {lt(cat[0])} · {t('submitted', 'اتبعت')} {fmt.fdate(m.submittedAt)}</>}
        actions={<><StatusPill map={MAINT_PRIORITY} k={m.priority} /><StatusPill map={MAINT_STATUS} k={m.status} /></>}
      />
      <div className="grid-2 grid-side-r">
        <div className="stack" style={gap('20px')}>
          <section className="c">
            <div className="c-h"><h2>{t('Request information', 'بيانات الطلب')}</h2></div>
            <div className="c-b">
              {lt(m.description) && <p style={{ lineHeight: 1.7, marginBottom: 14 }}>{lt(m.description)}</p>}
              <KV rows={rows} />
              {m.images.length > 0 && <>
                <h3 className="h4" style={{ margin: '18px 0 10px' }}>{t('Photos', 'الصور')}</h3>
                <div className="row wrap" style={gap('10px')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.images.map((k, i) => <img key={i} src={maintImg(k)} alt={`${t('Photo', 'صورة')} ${num(i + 1)}`} className="mphoto" />)}
                </div>
              </>}
            </div>
          </section>
          <section className="c">
            <div className="c-h"><h2>{t('Owner response', 'رد المالك')}</h2></div>
            <div className="c-b">
              {m.ownerResponse
                ? <div className="rv-resp" style={{ margin: 0 }}><b style={{ color: 'var(--cedar)', fontSize: 13 }}>{ll ? lt(ll.name) : t('Owner', 'المالك')} · {fmt.fdate(m.ownerResponse.at)}</b><p style={{ marginTop: 4 }}>{lt(m.ownerResponse.text)}</p></div>
                : <p className="muted-s">{t('Your landlord hasn’t responded yet. Urgent issues are highlighted to them.', 'المالك لسه مردش. المشاكل العاجلة بتظهر له بشكل واضح.')}</p>}
              {(m.status === 'new' || m.status === 'in_progress') && (
                <div className="field" style={{ marginTop: 16 }}>
                  <label className="label" htmlFor="mFollow">{t('Add a follow-up', 'ضيف متابعة')}</label>
                  <textarea ref={followRef} className="textarea" id="mFollow" style={{ minHeight: 80 }} value={follow} onChange={(e) => setFollow(e.target.value)}
                    placeholder={t('e.g. Still not working this evening', 'مثلاً لسه مش شغال بالليل')} />
                  <div><button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={sendFollow}><Icon name="send" size="sm" />{t('Send follow-up', 'ابعت')}</button></div>
                </div>
              )}
            </div>
          </section>
        </div>
        <section className="c">
          <div className="c-h"><h2>{t('Status history', 'سجل الحالة')}</h2></div>
          <div className="c-b"><div className="timeline">
            {m.history.map((h, i) => (
              <div key={i} className="tl done">
                <span className="dot"><Icon name={h.s === 'rejected' ? 'close' : h.s === 'follow' ? 'chat' : 'check'} size="xs" /></span>
                <div>
                  <b>{h.s === 'follow' ? t('Your follow-up', 'متابعتك') : lt(MAINT_STATUS[h.s].label)}</b>
                  <small>{fmt.fdate(h.at.slice(0, 10))} {h.at.slice(11)}</small>
                  {h.note && <small style={{ color: 'var(--ink)' }}>{lt(h.note)}</small>}
                </div>
              </div>
            ))}
            {m.status !== 'resolved' && m.status !== 'rejected' && order.filter((s) => !m.history.some((h) => h.s === s)).map((s) => (
              <div key={s} className="tl">
                <span className="dot">{num(order.indexOf(s) + 1)}</span>
                <div><b>{lt(MAINT_STATUS[s].label)}</b><small>{t('Pending', 'لسه')}</small></div>
              </div>
            ))}
          </div></div>
        </section>
      </div>
    </>
  );
}
