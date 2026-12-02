'use client';

/* ==========================================================
   Maintenance (design B2 owner3/src/p-more.js ROUTES.maintenance + viewMaint):
   status tabs, priority filter, cards sorted by priority, detail drawer with status/priority,
   internal & resolution notes, "mark resolved" and messaging the tenant.
   ========================================================== */
import { useCallback, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { EmptyState, Field, Overlay, PageHead, StatusPill, useFakeLoad } from '@/components/portal/ui';
import { useOwner } from '@/components/owner/OwnerPortal';
import { MAINT_PRIORITY, MAINT_STATUS } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import type { OwnerMaintenance as Maint } from '@/lib/owner/types';

/** design MF — module-level so the filters survive navigation */
const MF = { status: 'open', prio: '' };
const PRIO_COLOR: Record<string, string> = { low: 'var(--clay)', medium: '#5b88b0', high: 'var(--saffron)', urgent: 'var(--terracotta)' };
const PRIO_ORDER = ['urgent', 'high', 'medium', 'low'];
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
  const list = all.filter((m) => inStatus(m, MF.status) && (!MF.prio || m.priority === MF.prio))
    .sort((a, b) => PRIO_ORDER.indexOf(a.priority) - PRIO_ORDER.indexOf(b.priority) || b.submittedAt.localeCompare(a.submittedAt));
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
        <span className="label">{t('Priority', 'الأولوية')}</span>
        {['', ...PRIO_ORDER].map((pr) => (
          <button key={pr || 'any'} type="button" className={`chip chip-sm ${MF.prio === pr ? 'is-on' : ''}`} aria-pressed={MF.prio === pr} onClick={() => setMF('prio', pr)}>
            {pr ? <><i style={{ width: 8, height: 8, borderRadius: '50%', background: PRIO_COLOR[pr] }} />{lt(MAINT_PRIORITY[pr].label)}</> : t('Any', 'أي')}
          </button>
        ))}
        <span className="fcount">{t(`${list.length} requests`, `${num(list.length)} طلب`)}</span>
      </div>
      <div className="stack" style={gap('12px')}>
        {list.length ? list.map((m) => {
          const s = api.stu(m.studentId), pr = api.prop(m.propertyId);
          return (
            <article key={m.id} className="c mt" tabIndex={0} role="button" aria-label={lt(m.title)} onClick={() => setOpenId(m.id)} onKeyDown={onKey(m.id)}>
              <span className="mt-prio" style={{ background: PRIO_COLOR[m.priority] }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {m.images[0] ? <img src={m.images[0]} alt="" /> : <span className="room-ic" style={{ width: 72, height: 60 }}><Icon name="wrench" /></span>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row wrap" style={gap('8px')}>
                  <b style={{ color: 'var(--cedar)', fontSize: 16 }}>{lt(m.title)}</b>
                  <StatusPill map={MAINT_PRIORITY} k={m.priority} /><StatusPill map={MAINT_STATUS} k={m.status} />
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
  const m = db.maintenance.find((x) => x.id === id);
  if (!m) return null;
  const s = api.stu(m.studentId), pr = api.prop(m.propertyId);

  const edit = (fn: (x: Maint) => void) => actions.mutate((d) => { const x = d.maintenance.find((y) => y.id === id); if (x) fn(x); });
  const setStatus = (v: string) => {
    edit((x) => { x.status = v as Maint['status']; x.resolvedAt = v === 'resolved' ? OWNER_TODAY : undefined; });
    toast(t('Status updated', 'الحالة اتحدثت'));
  };
  const setPrio = (v: string) => { edit((x) => { x.priority = v as Maint['priority']; }); toast(t('Priority updated', 'الأولوية اتحدثت')); };
  const addNote = () => {
    const v = text.trim();
    if (!v) { setShake(true); setTimeout(() => setShake(false), 400); document.getElementById('noteText')?.focus(); return; }
    actions.mutate((d, { uid }) => { d.maintenance.find((y) => y.id === id)?.notes.push({ id: uid('n'), kind, text: v, at: OWNER_TODAY }); });
    toast(kind === 'internal' ? t('Internal note added', 'الملاحظة الداخلية اتضافت') : t('Resolution note added', 'ملاحظة الحل اتضافت'));
    setText(''); setKind('internal');
  };
  const resolve = () => {
    const v = text.trim();
    actions.mutate((d, { uid }) => {
      const x = d.maintenance.find((y) => y.id === id); if (!x) return;
      if (v) x.notes.push({ id: uid('n'), kind: 'resolution', text: v, at: OWNER_TODAY });
      x.status = 'resolved'; x.resolvedAt = OWNER_TODAY;
    });
    onClose();
    toast(t('Marked as resolved', 'اتعلم إنه اتحل'));
  };
  const kv: [string, string][] = [[t('Property', 'العقار'), lt(pr?.name) || '—'], [t('Room · bed', 'الأوضة · السرير'), spaceLabel(i18n, api, m)], [t('Reported by', 'بلّغ عنه'), lt(s?.name) || '—']];

  return (
    <Overlay kind="drawer" title={lt(m.title)} onClose={onClose}
      body={<>
        <div className="row wrap" style={gap('8px', { marginBottom: 14 })}>
          <StatusPill map={MAINT_PRIORITY} k={m.priority} /><StatusPill map={MAINT_STATUS} k={m.status} />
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
        <div className="fg" style={{ marginTop: 16 }}>
          <Field label={t('Status', 'الحالة')} htmlFor="mStatus">
            <select id="mStatus" className="select" value={m.status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(MAINT_STATUS).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
            </select>
          </Field>
          <Field label={t('Priority', 'الأولوية')} htmlFor="mPrio">
            <select id="mPrio" className="select" value={m.priority} onChange={(e) => setPrio(e.target.value)}>
              {Object.entries(MAINT_PRIORITY).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
            </select>
          </Field>
        </div>
        <h3 className="h4" style={{ margin: '20px 0 10px' }}>{t('Notes', 'الملاحظات')}</h3>
        <div id="mNotes">
          {m.notes.length ? m.notes.map((n) => (
            <div key={n.id} className={`note ${n.kind}`}>
              <b style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '.05em' }}>{n.kind === 'internal' ? t('Internal note', 'ملاحظة داخلية') : t('Resolution', 'الحل')}</b>
              <div>{n.text}</div><small>{fmt.fdate(n.at)}</small>
            </div>
          )) : <p className="muted-s">{t('No notes yet.', 'مفيش ملاحظات.')}</p>}
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <div className="seg" style={{ display: 'flex', marginBottom: 8 }} role="group" aria-label={t('Note type', 'نوع الملاحظة')}>
            <button type="button" className={kind === 'internal' ? 'is-on' : ''} aria-pressed={kind === 'internal'} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setKind('internal')}>{t('Internal note', 'ملاحظة داخلية')}</button>
            <button type="button" className={kind === 'resolution' ? 'is-on' : ''} aria-pressed={kind === 'resolution'} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setKind('resolution')}>{t('Resolution note', 'ملاحظة الحل')}</button>
          </div>
          <textarea className={`textarea ${shake ? 'shake' : ''}`} id="noteText" style={{ minHeight: 80 }} value={text} onChange={(e) => setText(e.target.value)}
            aria-label={kind === 'internal' ? t('Internal note', 'ملاحظة داخلية') : t('Resolution note', 'ملاحظة الحل')}
            placeholder={t('Internal notes are private. Resolution notes are shared with the tenant (demo).', 'الملاحظات الداخلية خاصة. ملاحظة الحل بتتبعت للساكن (تجريبي).')} />
        </div>
      </>}
      foot={<>
        <button type="button" className="btn btn-primary" onClick={addNote}><Icon name="plus" size="sm" />{t('Add note', 'إضافة ملاحظة')}</button>
        {m.status !== 'resolved' && <button type="button" className="btn btn-cedar" onClick={resolve}><Icon name="check" size="sm" />{t('Mark resolved', 'اتحل')}</button>}
        {s && <button type="button" className="btn btn-ghost" onClick={() => onMessage(s.id)}><Icon name="chat" size="sm" />{t('Message tenant', 'رسالة للساكن')}</button>}
      </>} />
  );
}

/* ---------- message the tenant (design contactStudent, demo send) ---------- */
function MessageModal({ sid, onClose }: { sid: string; onClose: () => void }) {
  const { i18n, toast } = useApp();
  const { t, lt } = i18n;
  const { db, api } = useOwner();
  const [text, setText] = useState('');
  const [shake, setShake] = useState(false);
  const [loading, run] = useFakeLoad();
  const s = api.stu(sid);
  if (!s) return null;
  // README: a student's phone shows only after their request is accepted or they have a rental
  const phone = db.rentals.some((r) => r.studentId === sid) || db.requests.some((r) => r.studentId === sid && r.status === 'accepted');
  const quick = [t('The place is still available.', 'المكان لسه متاح.'), t('Can you come on Saturday at 4 pm?', 'ينفع تيجي السبت الساعة ٤؟'), t('Please bring your university ID.', 'هات كارنيه الجامعة معاك.')];
  const send = () => {
    if (!text.trim()) { setShake(true); setTimeout(() => setShake(false), 400); document.getElementById('msgText')?.focus(); toast(t('Write a message first', 'اكتب رسالة الأول'), 'alert'); return; }
    run(() => { onClose(); toast(t('Message sent through MAKANZA (demo)', 'الرسالة اتبعتت من خلال مكانزا (تجريبي)'), 'send'); });
  };
  return (
    <Overlay title={t('Message ', 'رسالة لـ') + lt(s.name)} sub={t('Messages are sent through MAKANZA.', 'الرسايل بتتبعت من خلال مكانزا.')} onClose={onClose}
      body={<>
        <div className="field">
          <label className="label" htmlFor="msgText">{t('Message', 'الرسالة')}</label>
          <textarea className={`textarea ${shake ? 'shake' : ''}`} id="msgText" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Hi, thanks for your request…', 'أهلاً، شكراً على طلبك…')} />
        </div>
        <div className="row wrap" style={gap('6px', { marginTop: 10 })}>
          {quick.map((q) => <button key={q} type="button" className="chip chip-sm" onClick={() => { setText((v) => (v ? v + ' ' : '') + q); document.getElementById('msgText')?.focus(); }}>{q}</button>)}
        </div>
        <p className="muted-s" style={{ marginTop: 14 }}>
          <Icon name="phone" size="xs" /> {phone ? <span dir="ltr">{s.phone}</span> : t('Phone number is shared after you accept the request.', 'الرقم بيظهر بعد ما تقبل الطلب.')}
        </p>
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={send}><Icon name="send" size="sm" />{t('Send', 'ابعت')}</button>
      </>} />
  );
}
