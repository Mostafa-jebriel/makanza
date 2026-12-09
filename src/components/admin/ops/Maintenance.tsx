'use client';

/* Maintenance (matrix 6.16, task 3.1 / D71). Live API:
   GET /admin/maintenance-requests (with comments + attachments), POST …/{id}/start (pending → in_progress),
   …/resolve {note ≤2000} (in_progress → resolved), …/reject {reason ≤500} (pending|in_progress → rejected),
   …/assign {assignee_id} (pending|in_progress; owner or staff with maintenance.manage), …/comments {body ≤2000},
   GET /admin/maintenance-attachments/{id}/download.
   Backend statuses: pending | in_progress | resolved | rejected. There is no priority or escalation field (X.05, D-L). */
import { useCallback, useState } from 'react';
import { MCAT } from '@/lib/admin/data';
import { adminMaintenance, maintAssign, maintAttachmentPath, maintComment, maintReject, maintResolve, maintStart } from '@/lib/api/admin';
import { openPrivateFile } from '@/lib/api/client';
import type { ApiMaintenance } from '@/lib/api/portal';
import { MAINT_STATUS } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from './shared';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from './live';

/** Backend `pending` uses the portal's "New" label. */
const stKey = (s: ApiMaintenance['status']) => (s === 'pending' ? 'new' : s);
const catText = (c: string, lt: (x?: { en: string; ar: string } | null) => string) => (c in MCAT ? lt(MCAT[c as keyof typeof MCAT]) : c);

export function MaintenanceScreen() {
  const { t, lt, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has, meId } = useStaff();
  const canManage = has('maintenance.manage');
  const canAssign = has('maintenance.assign') && canManage; // the assignee must hold maintenance.manage
  const q = useOpsQuery();
  const live = useLive<ApiMaintenance>(useCallback(() => adminMaintenance(), []));
  const [openId, setOpenId] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<{ kind: 'resolve' | 'reject'; id: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState('');
  const [cErr, setCErr] = useState<string | null>(null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const M = live.rows;
  const m = openId != null ? M.find((x) => x.id === openId) : undefined;
  const open = (s: ApiMaintenance['status']) => s === 'pending' || s === 'in_progress';
  const resolved = M.filter((x) => x.resolved_at);
  const avgDays = resolved.length
    ? Math.round(resolved.reduce((s, x) => s + (Date.parse(x.resolved_at!) - Date.parse(x.created_at)) / 864e5, 0) / resolved.length * 10) / 10
    : null;

  const run = async (call: () => Promise<ApiMaintenance>, ok: string) => {
    setBusy(true);
    try { live.replace(await call()); toastMsg(ok); }
    catch (e) { toastMsg(apiErrText(e, t('Action failed', 'الإجراء فشل')), 'alert'); }
    finally { setBusy(false); }
  };
  const addComment = async (x: ApiMaintenance) => {
    const body = comment.trim();
    if (!body) { setCErr(t('Write a comment first.', 'اكتب تعليق الأول.')); return; }
    setBusy(true); setCErr(null);
    try {
      const c = await maintComment(x.id, body);
      live.replace({ ...x, comments: [...(x.comments ?? []), c] });
      setComment('');
    } catch (e) { setCErr(apiErrText(e, t('Could not add the comment', 'معرفناش نضيف التعليق'))); }
    finally { setBusy(false); }
  };
  const download = (id: number) => openPrivateFile(maintAttachmentPath(id)).catch((e) => toastMsg(apiErrText(e, t('Could not open the file', 'معرفناش نفتح الملف')), 'alert'));

  return (
    <>
      <PageHead title={t('Maintenance', 'الصيانة')} sub={t('Requests students submitted for their active rental. Owners usually fix them; staff can start, resolve, reject, assign and comment.', 'طلبات الطلاب على سكنهم الحالي. المالك عادةً بيصلّح؛ والموظفين يقدروا يبدأوا أو يحلّوا أو يرفضوا أو يعيّنوا مسؤول أو يعلّقوا.')} />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="wrench" tone="t-cedar" value={num(M.length)} label={t('All requests', 'كل الطلبات')} />
          <StatCard icon="clock" tone="t-saff" value={num(M.filter((x) => x.status === 'pending').length)} label={t('New', 'جديدة')} />
          <StatCard icon="alert" tone="t-terra" value={num(M.filter((x) => x.status === 'in_progress').length)} label={t('In progress', 'جاري')} />
          <StatCard icon="check" tone="t-succ" value={avgDays == null ? '—' : `${num(avgDays)} ${t('d', 'يوم')}`} label={t('Avg. time to resolve', 'متوسط وقت الحل')} />
        </div>
        <DataTable<ApiMaintenance>
          id="mnt" rows={M} rowKey={(x) => String(x.id)} exportName="maintenance" tab={q.tab}
          placeholder={t('Search title, student, assignee…', 'دوّر بالعنوان أو الطالب أو المسؤول…')}
          search={(x) => `${x.id} ${x.title} ${x.description} ${x.student?.name ?? ''} ${x.assigned_to?.name ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            { value: 'open', label: t('Open', 'مفتوحة'), test: (x) => open(x.status) },
            ...(['pending', 'in_progress', 'resolved', 'rejected'] as const).map((k) => ({ value: k, label: lt(MAINT_STATUS[stKey(k)].label), test: (x: ApiMaintenance) => x.status === k })),
          ]}
          filters={[
            { key: 'cat', label: t('Any category', 'أي نوع'), options: [...new Set(M.map((x) => x.category))].map((c) => [c, catText(c, lt)] as [string, string]), test: (x, v) => x.category === v },
            { key: 'as', label: t('Anyone assigned', 'أي مسؤول'), options: [['none', t('Not assigned', 'من غير مسؤول')], ['me', t('Assigned to me', 'متعيّن ليا')]], test: (x, v) => (v === 'none' ? !x.assigned_to : x.assigned_to?.id === meId) },
          ]}
          dateFilter={{ label: t('Submitted', 'اتبعت'), get: (x) => day(x.created_at) }}
          columns={[
            { key: 't', header: t('Issue', 'المشكلة'), render: (x) => <div className="cell-sub"><b>{x.title}</b><small>{catText(x.category, lt)} · <code>#{x.id}</code></small></div>, sortValue: (x) => x.title, csv: (x) => x.title },
            { key: 'p', header: t('Property', 'العقار'), render: (x) => `#${x.property_id}`, sortValue: (x) => x.property_id, csv: (x) => x.property_id },
            { key: 's', header: t('Student', 'الطالب'), render: (x) => x.student?.name ?? '—', sortValue: (x) => x.student?.name ?? '' },
            { key: 'a', header: t('Assignee', 'المسؤول'), render: (x) => x.assigned_to?.name ?? <span className="muted-s">—</span>, sortValue: (x) => x.assigned_to?.name ?? '', csv: (x) => x.assigned_to?.name ?? '' },
            { key: 'at', header: t('Submitted', 'اتبعت'), render: (x) => <span className="muted-s">{fmt.fdate(day(x.created_at))}</span>, sortValue: (x) => x.created_at, csv: (x) => x.created_at },
            { key: 'st', header: t('Status', 'الحالة'), render: (x) => <StatusPill map={MAINT_STATUS} k={stKey(x.status)} />, sortValue: (x) => x.status, csv: (x) => lt(MAINT_STATUS[stKey(x.status)]?.label) },
          ]}
          onRowClick={(x) => { setOpenId(x.id); setComment(''); setCErr(null); }}
        />
      </LiveState>
      {m && !prompt && (
        <Overlay kind="drawer" onClose={() => setOpenId(null)} title={m.title} sub={`${catText(m.category, lt)} · #${m.id}`}
          body={<>
            <div className="dw-sec"><StatusPill map={MAINT_STATUS} k={stKey(m.status)} /></div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{m.description}</p>
            <KV rows={[
              [t('Student', 'الطالب'), m.student?.name ?? '—'],
              [t('Property', 'العقار'), `#${m.property_id}`],
              [t('Rental', 'الإيجار'), `#${m.rental_id}`],
              [t('Assignee', 'المسؤول'), m.assigned_to ? `${m.assigned_to.name}${m.assigned_at ? ` · ${fmt.fdate(day(m.assigned_at))}` : ''}` : '—'],
              [t('Submitted', 'اتبعت'), fmt.fdate(day(m.created_at))],
              [t('Resolved', 'اتحل'), m.resolved_at ? fmt.fdate(day(m.resolved_at)) : '—'],
              m.resolution_note ? [t('Resolution note', 'ملاحظة الحل'), m.resolution_note] : null,
              m.rejection_reason ? [t('Rejection reason', 'سبب الرفض'), m.rejection_reason] : null,
            ]} />
            {!!m.attachments?.length && <>
              <h3 className="h-s">{t('Attachments', 'المرفقات')}</h3>
              {m.attachments.map((a) => (
                <button key={a.id} type="button" className="link" style={{ display: 'flex', gap: 6, alignItems: 'center' }} onClick={() => download(a.id)}>
                  <Icon name="download" size="sm" />{a.original_name}
                </button>
              ))}
            </>}
            <h3 className="h-s">{t('Comments', 'التعليقات')}</h3>
            <p className="muted-s">{t('Comments are visible to the student and the owner.', 'التعليقات ظاهرة للطالب والمالك.')}</p>
            {m.comments?.length ? m.comments.map((c) => (
              <div key={c.id} className="note-i"><b>{c.author?.name ?? '—'}</b><small>{fmt.fdate(day(c.created_at))}</small><p>{c.body}</p></div>
            )) : <p className="muted-s">{t('No comments yet.', 'مفيش تعليقات.')}</p>}
            <div className="field">
              <textarea className="textarea" value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} aria-label={t('Comment', 'تعليق')} placeholder={t('Add a comment…', 'ضيف تعليق…')} />
              {cErr && <small role="alert" style={{ color: 'var(--danger)' }}>{cErr}</small>}
              <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => addComment(m)}><Icon name="send" size="sm" />{t('Add comment', 'ضيف تعليق')}</button>
            </div>
          </>}
          foot={open(m.status) && (canManage || canAssign) ? <>
            {canAssign && m.assigned_to?.id !== meId && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(() => maintAssign(m.id, meId), t('Assigned to you', 'اتعيّن ليك'))}><Icon name="user" size="sm" />{t('Assign to me', 'عيّنه ليا')}</button>}
            {canManage && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setPrompt({ kind: 'reject', id: m.id })}>{t('Reject', 'ارفض')}</button>}
            {canManage && m.status === 'pending' && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => maintStart(m.id), t('Marked in progress', 'اتعلّم جاري'))}>{t('Start work', 'ابدأ الشغل')}</button>}
            {canManage && m.status === 'in_progress' && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setPrompt({ kind: 'resolve', id: m.id })}><Icon name="check" size="sm" />{t('Resolve', 'اتحل')}</button>}
          </> : undefined}
        />
      )}
      {prompt && (
        <TextPrompt
          title={prompt.kind === 'resolve' ? t('Resolve this request?', 'تقفل الطلب ده كمحلول؟') : t('Reject this request?', 'ترفض الطلب ده؟')}
          label={prompt.kind === 'resolve' ? t('Resolution note', 'ملاحظة الحل') : t('Reason', 'السبب')}
          required max={prompt.kind === 'resolve' ? 2000 : 500}
          okLabel={prompt.kind === 'resolve' ? t('Resolve', 'اتحل') : t('Reject', 'ارفض')} danger={prompt.kind === 'reject'}
          onClose={() => setPrompt(null)}
          onSubmit={async (text) => {
            try {
              live.replace(await (prompt.kind === 'resolve' ? maintResolve(prompt.id, text) : maintReject(prompt.id, text)));
              toastMsg(prompt.kind === 'resolve' ? t('Request resolved', 'الطلب اتحل') : t('Request rejected', 'الطلب اترفض'));
              return null;
            } catch (e) { return apiErrText(e, t('Action failed', 'الإجراء فشل')); }
          }} />
      )}
    </>
  );
}
