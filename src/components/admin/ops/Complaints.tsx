'use client';

/* Complaints & support — support cases (matrix 6.18, task 3.1 / D71). Live API:
   GET /admin/support-cases (only the types the caller may view; messages + attachments included),
   POST …/{id}/messages {body ≤2000, is_internal}, POST …/{id}/status {status, note?},
   POST …/{id}/assign {assignee_id} (support.assign; assignee needs the type's manage permission),
   GET /admin/support-attachments/{id}/download.
   Backend: types ticket | complaint | dispute; statuses open | in_progress | resolved | closed.
   Transitions: open → in_progress/resolved/closed; in_progress → resolved/closed; resolved → in_progress/closed;
   a dispute needs a note to resolve. There is no priority or "escalated" status. */
import { useCallback, useState } from 'react';
import { adminSupportAttachmentPath, adminSupportCases, supportAssign, supportMessage, supportSetStatus, type ApiAdminSupportCase } from '@/lib/api/admin';
import { openPrivateFile } from '@/lib/api/client';
import type { SupportStatus, SupportType } from '@/lib/api/support';
import { SUP_ST, SUP_TYPE } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Overlay, PageHead, Pill, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from './shared';
import { LiveState, apiErrText, day, useLive, useStaff } from './live';

type Case = ApiAdminSupportCase;
type Target = Exclude<SupportStatus, 'open'>;
const ST_ORDER: SupportStatus[] = ['open', 'in_progress', 'resolved', 'closed'];
const NEXT: Record<SupportStatus, Target[]> = { open: ['in_progress', 'resolved', 'closed'], in_progress: ['resolved', 'closed'], resolved: ['in_progress', 'closed'], closed: [] };
const PERM: Record<SupportType, string> = { ticket: 'tickets', complaint: 'complaints', dispute: 'disputes' };

function CaseDrawer({ c, onClose, onChange }: { c: Case; onClose: () => void; onChange: (c: Case) => void }) {
  const { t, lt } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has, meId } = useStaff();
  const canManage = has(`${PERM[c.type]}.manage`);
  const canAssign = canManage && has('support.assign');
  const [st, setSt] = useState<Target | ''>('');
  const [stNote, setStNote] = useState('');
  const [msg, setMsg] = useState('');
  const [internal, setInternal] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const saveStatus = async () => {
    if (!st) return;
    if (st === 'resolved' && c.type === 'dispute' && !stNote.trim()) { setErr(t('A resolution note is required for disputes.', 'لازم ملاحظة حل للنزاعات.')); return; }
    setBusy(true); setErr(null);
    try { onChange(await supportSetStatus(c.id, st, stNote.trim() || undefined)); setSt(''); setStNote(''); toastMsg(t('Status updated', 'الحالة اتحدّثت')); }
    catch (e) { setErr(apiErrText(e, t('Could not update the status', 'معرفناش نحدّث الحالة'))); }
    finally { setBusy(false); }
  };
  const send = async () => {
    const body = msg.trim();
    if (!body) { setErr(t('Write a message first.', 'اكتب رسالة الأول.')); return; }
    setBusy(true); setErr(null);
    try {
      const m = await supportMessage(c.id, body, internal);
      onChange({ ...c, messages: [...(c.messages ?? []), m] }); setMsg('');
      toastMsg(internal ? t('Internal note added', 'الملاحظة الداخلية اتضافت') : t('Reply sent', 'الرد اتبعت'));
    } catch (e) { setErr(apiErrText(e, t('Could not send the message', 'معرفناش نبعت الرسالة'))); }
    finally { setBusy(false); }
  };
  const assignMe = async () => {
    setBusy(true); setErr(null);
    try { onChange(await supportAssign(c.id, meId)); toastMsg(t('Assigned to you', 'اتعيّنت ليك')); }
    catch (e) { setErr(apiErrText(e, t('Could not assign the case', 'معرفناش نعيّن الحالة'))); }
    finally { setBusy(false); }
  };
  const download = (id: number) => openPrivateFile(adminSupportAttachmentPath(id)).catch((e) => toastMsg(apiErrText(e, t('Could not open the file', 'معرفناش نفتح الملف')), 'alert'));

  return (
    <Overlay kind="drawer" onClose={onClose} title={c.subject} sub={`${c.reference} · ${lt(SUP_TYPE[c.type])}${c.category ? ` · ${c.category}` : ''}`}
      body={<>
        <div className="dw-sec"><StatusPill map={SUP_ST} k={c.status} /></div>
        <p style={{ whiteSpace: 'pre-wrap' }}>{c.description}</p>
        <KV rows={[
          [t('Opened by', 'فتحها'), c.opened_by?.name ?? '—'],
          c.against_user ? [t('Against', 'ضد'), c.against_user.name] : null,
          [t('Assignee', 'المسؤول'), c.assigned_to?.name ?? '—'],
          [t('Opened', 'اتفتحت'), fmt.fdate(day(c.created_at))],
          c.rental_id ? [t('Rental', 'الإيجار'), `#${c.rental_id}`] : null,
          c.booking_id ? [t('Booking', 'الحجز'), `#${c.booking_id}`] : null,
          c.property_id ? [t('Property', 'العقار'), `#${c.property_id}`] : null,
          c.resolution_note ? [t('Resolution note', 'ملاحظة الحل'), c.resolution_note] : null,
        ]} />
        {!!c.attachments?.length && <>
          <h3 className="h-s">{t('Attachments', 'المرفقات')}</h3>
          {c.attachments.map((a) => (
            <button key={a.id} type="button" className="link" style={{ display: 'flex', gap: 6, alignItems: 'center' }} onClick={() => download(a.id)}>
              <Icon name="download" size="sm" />{a.original_name}
            </button>
          ))}
        </>}
        <h3 className="h-s">{t('Messages', 'الرسايل')}</h3>
        {c.messages?.length ? c.messages.map((m) => (
          <div key={m.id} className="note-i">
            <b>{m.author?.name ?? '—'}</b> {m.is_internal && <Pill tone="warning" dot={false}>{t('Internal', 'داخلية')}</Pill>}
            <small>{fmt.fdate(day(m.created_at))}</small><p>{m.body}</p>
          </div>
        )) : <p className="muted-s">{t('No messages yet.', 'مفيش رسايل.')}</p>}
        {canManage && c.status !== 'closed' && <>
          <div className="field">
            <textarea className="textarea" value={msg} maxLength={2000} onChange={(e) => setMsg(e.target.value)} aria-label={t('Message', 'رسالة')}
              placeholder={internal ? t('Internal note (staff only)…', 'ملاحظة داخلية (للموظفين بس)…') : t('Reply to the user…', 'رد على المستخدم…')} />
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
              {t('Internal note — not visible to the user', 'ملاحظة داخلية — مش ظاهرة للمستخدم')}
            </label>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={send}><Icon name="send" size="sm" />{internal ? t('Add note', 'ضيف الملاحظة') : t('Send reply', 'ابعت الرد')}</button>
          </div>
          {NEXT[c.status].length > 0 && (
            <div className="field">
              <label className="label" htmlFor="supSt">{t('Change status', 'غيّر الحالة')}</label>
              <select className="select" id="supSt" value={st} onChange={(e) => setSt(e.target.value as Target | '')}>
                <option value="">{t('Choose…', 'اختار…')}</option>
                {NEXT[c.status].map((k) => <option key={k} value={k}>{lt(SUP_ST[k].label)}</option>)}
              </select>
              {st && <textarea className="textarea" value={stNote} maxLength={2000} onChange={(e) => setStNote(e.target.value)} aria-label={t('Note', 'ملاحظة')}
                placeholder={st === 'resolved' && c.type === 'dispute' ? t('Resolution note (required for disputes)', 'ملاحظة الحل (مطلوبة للنزاعات)') : t('Note (optional)', 'ملاحظة (اختياري)')} />}
            </div>
          )}
        </>}
        {!canManage && <p className="muted-s">{t('Your role can view this case but not change it.', 'دورك يقدر يشوف الحالة دي بس مايقدرش يغيّرها.')}</p>}
        {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Close', 'قفل')}</button>
        {canAssign && c.status !== 'closed' && c.assigned_to?.id !== meId && <button type="button" className="btn btn-outline" disabled={busy} onClick={assignMe}><Icon name="user" size="sm" />{t('Assign to me', 'عيّنها ليا')}</button>}
        {canManage && st && <button type="button" className="btn btn-primary" disabled={busy} onClick={saveStatus}>{t('Save status', 'احفظ الحالة')}</button>}
      </>}
    />
  );
}

export function ComplaintsScreen() {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const { meId } = useStaff();
  const q = useOpsQuery();
  const live = useLive<Case>(useCallback(() => adminSupportCases(), []));
  const [openId, setOpenId] = useState<number | null>(null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const T = live.rows;
  const c = openId != null ? T.find((x) => x.id === openId) : undefined;
  const cnt = (s: SupportStatus) => num(T.filter((x) => x.status === s).length);

  return (
    <>
      <PageHead title={t('Complaints & support', 'الشكاوى والدعم')} sub={t('Tickets, complaints and disputes from students and owners. Internal notes are never visible to users.', 'تذاكر وشكاوى ونزاعات من الطلاب والملاك. الملاحظات الداخلية عمرها ما بتظهر للمستخدمين.')} />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="inbox" tone="t-saff" value={cnt('open')} label={t('Open', 'مفتوحة')} />
          <StatCard icon="clock" tone="t-cedar" value={cnt('in_progress')} label={t('In progress', 'جاري')} />
          <StatCard icon="check" tone="t-succ" value={cnt('resolved')} label={t('Resolved', 'اتحلّت')} />
          <StatCard icon="lock" tone="t-terra" value={cnt('closed')} label={t('Closed', 'مقفولة')} />
        </div>
        <DataTable<Case>
          id="tkts" rows={T} rowKey={(x) => String(x.id)} exportName="support-cases" tab={q.tab}
          placeholder={t('Search reference, subject, user…', 'دوّر بالرقم أو الموضوع أو المستخدم…')}
          search={(x) => `${x.reference} ${x.subject} ${x.opened_by?.name ?? ''} ${x.against_user?.name ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            { value: 'unresolved', label: t('Unresolved', 'مش محلولة'), test: (x) => x.status === 'open' || x.status === 'in_progress' },
            ...ST_ORDER.map((k) => ({ value: k, label: lt(SUP_ST[k].label), test: (x: Case) => x.status === k })),
          ]}
          filters={[
            { key: 'type', label: t('Any type', 'أي نوع'), options: Object.entries(SUP_TYPE).map(([k, v]) => [k, lt(v)] as [string, string]), test: (x, v) => x.type === v },
            { key: 'as', label: t('Anyone assigned', 'أي مسؤول'), options: [['none', t('Not assigned', 'من غير مسؤول')], ['me', t('Assigned to me', 'متعيّنة ليا')]], test: (x, v) => (v === 'none' ? !x.assigned_to : x.assigned_to?.id === meId) },
          ]}
          dateFilter={{ label: t('Opened', 'اتفتحت'), get: (x) => day(x.created_at) }}
          columns={[
            { key: 's', header: t('Case', 'الحالة'), render: (x) => <div className="cell-sub"><b>{x.subject}</b><small><code>{x.reference}</code> · {lt(SUP_TYPE[x.type])}</small></div>, sortValue: (x) => x.reference, csv: (x) => `${x.reference} ${x.subject}` },
            { key: 'u', header: t('From', 'من'), render: (x) => x.opened_by?.name ?? '—', sortValue: (x) => x.opened_by?.name ?? '' },
            { key: 'a', header: t('Assignee', 'المسؤول'), render: (x) => x.assigned_to?.name ?? <span className="muted-s">—</span>, sortValue: (x) => x.assigned_to?.name ?? '', csv: (x) => x.assigned_to?.name ?? '' },
            { key: 'at', header: t('Opened', 'اتفتحت'), render: (x) => <span className="muted-s">{fmt.fdate(day(x.created_at))}</span>, sortValue: (x) => x.created_at, csv: (x) => x.created_at },
            { key: 'st', header: t('Status', 'الحالة'), render: (x) => <StatusPill map={SUP_ST} k={x.status} />, sortValue: (x) => ST_ORDER.indexOf(x.status), csv: (x) => lt(SUP_ST[x.status]?.label) },
          ]}
          onRowClick={(x) => setOpenId(x.id)}
        />
      </LiveState>
      {c && <CaseDrawer key={c.id} c={c} onClose={() => setOpenId(null)} onChange={live.replace} />}
    </>
  );
}
