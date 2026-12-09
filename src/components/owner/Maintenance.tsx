'use client';

/* ==========================================================
   Maintenance (design B2 owner3/src/p-more.js ROUTES.maintenance + viewMaint):
   status tabs, cards (newest first), detail drawer with status (priority hidden — D74),
   notes (all visible to the student, D62), "mark resolved" and messaging the tenant.
   ========================================================== */
import { MAINT_FILE_MAX_BYTES, MAINT_FILE_TYPES, attachLandlordMaintenance, commentLandlordMaintenance, maintenanceTransition } from '@/lib/api/portal';
import { MaintAttachments } from '@/components/portal/MaintAttachments';
import type { MaintAttachment } from '@/lib/student/types';
import { ApiError } from '@/lib/api/client';
import { useCallback, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { EmptyState, Field, Overlay, PageHead, StatusPill } from '@/components/portal/ui';
import { useOwner } from '@/components/owner/OwnerPortal';
import { MAINT_STATUS } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import type { OwnerMaintenance as Maint } from '@/lib/owner/types';

/** design MF — module-level so the filters survive navigation */
const MF = { status: 'open' };
const gap = (g: string, extra?: CSSProperties) => ({ ['--gap' as string]: g, ...extra }) as CSSProperties;

export function OwnerMaintenance() {
  const { i18n } = useApp();
  const { t, lt, num } = i18n;
  const { db, api, fmt } = useOwner();
  const [, force] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msgFor, setMsgFor] = useState<string | null>(null);
  const closeDrawer = useCallback(() => setOpenId(null), []);
  const closeMsg = useCallback(() => setMsgFor(null), []);
  const setMF = (k: keyof typeof MF, v: string) => { MF[k] = v; force((n) => n + 1); };

  const all = db.maintenance;
  const inStatus = (m: Maint, s: string) => s === 'all' || (s === 'open' ? ['new', 'in_progress'].includes(m.status) : m.status === s);
  // Priority is a frontend-only field with no API column, so it is hidden (D74): newest first.
  const list = all.filter((m) => inStatus(m, MF.status)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const count = (s: string) => all.filter((m) => inStatus(m, s)).length;
  const onKey = (id: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenId(id); } };

  return (
    <>
      <PageHead title={t('Maintenance', 'الصيانة')} sub={t('Issues reported by your tenants. Keep them informed as you fix things.', 'مشاكل بلّغ عنها السكان. خليهم متابعين وإنت بتصلّح.')} />
      <div className="status-tabs" role="group" aria-label={t('Status', 'الحالة')}>
        {['open', 'new', 'in_progress', 'resolved', 'rejected', 'all'].map((s) => (
          <button key={s} type="button" className={MF.status === s ? 'is-on' : ''} aria-pressed={MF.status === s} onClick={() => setMF('status', s)}>
            {s === 'open' ? t('Open', 'مفتوحة') : s === 'all' ? t('All', 'الكل') : lt(MAINT_STATUS[s].label)}<span className="n num">{num(count(s))}</span>
          </button>
        ))}
      </div>
      <div className="fbar">
        <span className="fcount">{t(`${list.length} requests`, `${num(list.length)} طلب`)}</span>
      </div>
      <div className="stack" style={gap('12px')}>
        {list.length ? list.map((m) => {
          const s = api.stu(m.studentId), pr = api.prop(m.propertyId);
          return (
            <article key={m.id} className="c mt" tabIndex={0} role="button" aria-label={lt(m.title)} onClick={() => setOpenId(m.id)} onKeyDown={onKey(m.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {m.images[0] ? <img src={m.images[0]} alt="" /> : <span className="room-ic" style={{ width: 72, height: 60 }}><Icon name="wrench" /></span>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row wrap" style={gap('8px')}>
                  <b style={{ color: 'var(--cedar)', fontSize: 16 }}>{lt(m.title)}</b>
                  <StatusPill map={MAINT_STATUS} k={m.status} />
                </div>
                <p className="muted-s" style={{ marginTop: 4, display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{lt(m.description)}</p>
                <p className="muted-s" style={{ marginTop: 6 }}>
                  <Icon name="building" size="xs" /> {lt(pr?.name) || '—'} · {spaceLabel(i18n, api, m)} · <Icon name="user" size="xs" /> {lt(s?.name) || '—'} · {fmt.fdate(m.submittedAt, { day: 'numeric', month: 'short' })}
                </p>
              </div>
              <span className="muted-s nowrap">{m.notes.length ? t(`${m.notes.length} notes`, `${num(m.notes.length)} ملاحظة`) : ''} <Icon name="chevR" size="sm" /></span>
            </article>
          );
        }) : <EmptyState title={t('Nothing to fix', 'مفيش حاجة محتاجة تصليح')} body={t('No maintenance requests match these filters.', 'مفيش طلبات صيانة مطابقة.')} />}
      </div>
      {openId && <MaintDrawer key={openId} id={openId} onClose={closeDrawer} onMessage={(sid) => { setOpenId(null); setMsgFor(sid); }} />}
      {msgFor && <MessageModal sid={msgFor} onClose={closeMsg} />}
    </>
  );
}

/* ---------- detail drawer (design viewMaint) ---------- */
function MaintDrawer({ id, onClose, onMessage }: { id: string; onClose: () => void; onMessage: (sid: string) => void }) {
  const { i18n, toast } = useApp();
  const { t, lt } = i18n;
  const { db, api, actions, fmt } = useOwner();
  const [kind, setKind] = useState<'internal' | 'resolution'>('internal');
  const [text, setText] = useState('');
  const [shake, setShake] = useState(false);
  const [uploading, setUploading] = useState(false);
  const m = db.maintenance.find((x) => x.id === id);
  if (!m) return null;
  const s = api.stu(m.studentId), pr = api.prop(m.propertyId);

  const edit = (fn: (x: Maint) => void) => actions.mutate((d) => { const x = d.maintenance.find((y) => y.id === id); if (x) fn(x); });
  const setStatus = (v: string) => {
    // API transitions: pending → in_progress | rejected, in_progress → resolved | rejected (resolve needs a note, reject a reason).
    const note = text.trim();
    if ((v === 'resolved' || v === 'rejected') && !note) { toast(t('Write a note first — it is sent with this status.', 'اكتب ملاحظة الأول — بتتبعت مع الحالة دي.'), 'alert'); document.getElementById('noteText')?.focus(); return; }
    const call = v === 'in_progress' ? maintenanceTransition(Number(id), 'start') : v === 'resolved' ? maintenanceTransition(Number(id), 'resolve', { note })
      : v === 'rejected' ? maintenanceTransition(Number(id), 'reject', { reason: note }) : null;
    if (!call) { toast(t('This status cannot be set', 'الحالة دي مينفعش تتحط'), 'info'); return; }
    edit((x) => { x.status = v as Maint['status']; x.resolvedAt = v === 'resolved' ? OWNER_TODAY : undefined; });
    actions.remote(call).then(() => { if (v !== 'in_progress') setText(''); toast(t('Status updated', 'الحالة اتحدثت')); },
      (e) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not update the status', 'مقدرناش نحدّث الحالة'), 'alert'));
  };
  const addNote = () => {
    const v = text.trim();
    if (!v) { setShake(true); setTimeout(() => setShake(false), 400); document.getElementById('noteText')?.focus(); return; }
    actions.mutate((d, { uid }) => { d.maintenance.find((y) => y.id === id)?.notes.push({ id: uid('n'), kind, text: v, at: OWNER_TODAY }); });
    // Notes are maintenance comments on the API (visible to the student).
    const added = kind === 'internal' ? t('Note added', 'الملاحظة اتضافت') : t('Resolution note added', 'ملاحظة الحل اتضافت');
    actions.remote(commentLandlordMaintenance(Number(id), v)).then(
      () => toast(added),
      (e) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not save the note', 'مقدرناش نحفظ الملاحظة'), 'alert'),
    );
    setText(''); setKind('internal');
  };
  const resolve = () => {
    const v = text.trim();
    // The API requires a resolution note (it is shown to the student); none is made up.
    if (!v) { setShake(true); setTimeout(() => setShake(false), 400); document.getElementById('noteText')?.focus(); toast(t('Write a resolution note first — it is sent to the student.', 'اكتب ملاحظة الحل الأول — بتتبعت للطالب.'), 'alert'); return; }
    actions.mutate((d, { uid }) => {
      const x = d.maintenance.find((y) => y.id === id); if (!x) return;
      x.notes.push({ id: uid('n'), kind: 'resolution', text: v, at: OWNER_TODAY });
      x.status = 'resolved'; x.resolvedAt = OWNER_TODAY;
    });
    const resolveCall = (m.status === 'new' ? maintenanceTransition(Number(id), 'start') : Promise.resolve())
      .then(() => maintenanceTransition(Number(id), 'resolve', { note: v }));
    actions.remote(resolveCall).then(
      () => toast(t('Marked as resolved', 'اتعلم إنه اتحل')),
      (e) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not resolve the request', 'مقدرناش نقفل الطلب'), 'alert'),
    );
    onClose();
  };
  const kv: [string, string][] = [[t('Property', 'العقار'), lt(pr?.name) || '—'], [t('Room · bed', 'الأوضة · السرير'), spaceLabel(i18n, api, m)], [t('Reported by', 'بلّغ عنه'), lt(s?.name) || '—'],
    ...(m.assignedTo ? [[t('Assigned to', 'مسند لـ'), String(m.assignedTo)] as [string, string]] : [])];
  const attachments = (m.attachments as MaintAttachment[] | undefined) ?? [];
  const upload = (f?: File) => {
    if (!f) return;
    if (!MAINT_FILE_TYPES.includes(f.type) || f.size > MAINT_FILE_MAX_BYTES) { toast(t('Use a JPG, PNG, WebP or PDF file up to 5 MB', 'استخدم ملف JPG أو PNG أو WebP أو PDF لحد ٥ ميجا'), 'alert'); return; }
    setUploading(true);
    actions.remote(attachLandlordMaintenance(Number(id), f)).then(
      () => toast(t('File attached', 'الملف اتضاف')),
      (e) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not attach the file', 'مقدرناش نضيف الملف'), 'alert'),
    ).finally(() => setUploading(false));
  };

  return (
    <Overlay kind="drawer" title={lt(m.title)} onClose={onClose}
      body={<>
        <div className="row wrap" style={gap('8px', { marginBottom: 14 })}>
          <StatusPill map={MAINT_STATUS} k={m.status} />
          <span className="muted-s">{m.id} · {fmt.fdate(m.submittedAt)}</span>
        </div>
        <p style={{ lineHeight: 1.65, marginBottom: 14 }}>{lt(m.description)}</p>
        {m.images.length > 0 && (
          <div className="row wrap" style={gap('8px', { marginBottom: 14 })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.images.map((src, i) => <img key={i} src={src} alt="" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 10 }} />)}
          </div>
        )}
        <dl className="kv">{kv.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <h3 className="h4" style={{ margin: '16px 0 8px' }}>{t('Attachments', 'المرفقات')}</h3>
        {attachments.length ? <MaintAttachments items={attachments} role="landlord" /> : <p className="muted-s">{t('No attachments.', 'مفيش مرفقات.')}</p>}
        <label className={`btn btn-outline btn-sm ${uploading ? 'is-loading' : ''}`} style={{ marginTop: 8 }}>
          <Icon name="plus" size="sm" />{t('Attach a file', 'ضيف ملف')}
          <input type="file" hidden accept={MAINT_FILE_TYPES.join(',')} disabled={uploading} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <small className="muted-s" style={{ display: 'block', marginTop: 4 }}>{t('JPG, PNG, WebP or PDF · up to 5 MB · visible to the student', 'JPG أو PNG أو WebP أو PDF · لحد ٥ ميجا · الطالب بيشوفه')}</small>
        <div className="fg" style={{ marginTop: 16 }}>
          <Field label={t('Status', 'الحالة')} htmlFor="mStatus">
            <select id="mStatus" className="select" value={m.status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(MAINT_STATUS).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
            </select>
          </Field>
        </div>
        <h3 className="h4" style={{ margin: '20px 0 10px' }}>{t('Notes', 'الملاحظات')}</h3>
        <div id="mNotes">
          {m.notes.length ? m.notes.map((n) => (
            <div key={n.id} className={`note ${n.kind}`}>
              <b style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '.05em' }}>{n.kind === 'internal' ? t('Your note (student can see it)', 'ملاحظتك (الطالب بيشوفها)') : n.kind === 'student' ? t('Student', 'الطالب') : t('Resolution', 'الحل')}</b>
              <div>{n.text}</div><small>{fmt.fdate(n.at)}</small>
            </div>
          )) : <p className="muted-s">{t('No notes yet.', 'مفيش ملاحظات.')}</p>}
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <div className="seg" style={{ display: 'flex', marginBottom: 8 }} role="group" aria-label={t('Note type', 'نوع الملاحظة')}>
            <button type="button" className={kind === 'internal' ? 'is-on' : ''} aria-pressed={kind === 'internal'} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setKind('internal')}>{t('Note to student', 'ملاحظة للطالب')}</button>
            <button type="button" className={kind === 'resolution' ? 'is-on' : ''} aria-pressed={kind === 'resolution'} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setKind('resolution')}>{t('Resolution note', 'ملاحظة الحل')}</button>
          </div>
          <textarea className={`textarea ${shake ? 'shake' : ''}`} id="noteText" style={{ minHeight: 80 }} value={text} onChange={(e) => setText(e.target.value)}
            aria-label={kind === 'internal' ? t('Note to student', 'ملاحظة للطالب') : t('Resolution note', 'ملاحظة الحل')}
            placeholder={t('The student sees every note here. A resolution note is required to mark the request resolved.', 'الطالب بيشوف كل الملاحظات هنا. ملاحظة الحل مطلوبة عشان تقفل الطلب كمحلول.')} />
        </div>
      </>}
      foot={<>
        <button type="button" className="btn btn-primary" onClick={addNote}><Icon name="plus" size="sm" />{t('Add note', 'إضافة ملاحظة')}</button>
        {m.status !== 'resolved' && <button type="button" className="btn btn-cedar" onClick={resolve}><Icon name="check" size="sm" />{t('Mark resolved', 'اتحل')}</button>}
        {s && <button type="button" className="btn btn-ghost" onClick={() => onMessage(s.id)}><Icon name="phone" size="sm" />{t('Contact tenant', 'تواصل مع الساكن')}</button>}
      </>} />
  );
}

/* ---------- message the tenant (design contactStudent, demo send) ---------- */
/** D65: owners cannot open conversations, so this shows the tenant's contact details only. */
function MessageModal({ sid, onClose }: { sid: string; onClose: () => void }) {
  const { i18n } = useApp();
  const { t, lt } = i18n;
  const { db, api } = useOwner();
  const s = api.stu(sid);
  if (!s) return null;
  // README: a student's phone shows only after their request is accepted or they have a rental
  const phone = db.rentals.some((r) => r.studentId === sid) || db.requests.some((r) => r.studentId === sid && r.status === 'accepted');
  return (
    <Overlay title={t('Contact ', 'تواصل مع ') + lt(s.name)} onClose={onClose}
      body={<>
        <div className="notice"><Icon name="info" /><span>{t('In-app messages are started by students from your listing — owners can’t start a conversation. Use the phone number to reach the student.', 'الرسايل جوه التطبيق بيبدأها الطلاب من إعلانك — المالك مينفعش يبدأ محادثة. استخدم رقم الموبايل عشان توصل للطالب.')}</span></div>
        <p style={{ marginTop: 14 }}><Icon name="phone" size="xs" /> {phone && s.phone ? <a dir="ltr" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a> : <span className="muted-s">{phone ? t('No phone number on file.', 'مفيش رقم موبايل متسجل.') : t('Phone number is shared after you accept the request.', 'الرقم بيظهر بعد ما تقبل الطلب.')}</span>}</p>
      </>}
      foot={<button type="button" className="btn btn-ghost" onClick={onClose}>{t('Close', 'إغلاق')}</button>} />
  );
}
