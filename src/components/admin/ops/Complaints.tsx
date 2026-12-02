'use client';

/* Complaints & support — tickets (design ROUTES.complaints + ACT.ticketOpen / ticketSave). */
import Link from 'next/link';
import { useState } from 'react';
import { TCAT } from '@/lib/admin/data';
import { TKT_ST, USER_TYPE } from '@/lib/admin/labels';
import type { Ticket, TicketStatus } from '@/lib/admin/types';
import { L } from '@/lib/i18n';
import { MAINT_PRIORITY } from '@/lib/portal/labels';
import { Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { MockTag, UserLink } from '../ui';
import { PRIO_ORDER, useOpenParam, useOpsQuery } from './shared';

const ST_ORDER = ['open', 'escalated', 'in_progress', 'resolved'];

function TicketDrawer({ t: tk, onClose }: { t: Ticket; onClose: () => void }) {
  const { t, lt } = useI18n();
  const { db, api, p, fmt, actions, toastMsg, confirm } = useAdmin();
  const [st, setSt] = useState<TicketStatus>(tk.status);
  const [as, setAs] = useState(tk.assignee);
  const [note, setNote] = useState('');
  const u = api.anyUser(tk.userId);

  const save = () => {
    const n = note.trim();
    const go = () => {
      const ch = st !== tk.status || as !== tk.assignee || !!n;
      if (ch) actions.mutate((d, { log }) => {
        const x = d.tickets.find((y) => y.id === tk.id)!;
        x.status = st; x.assignee = as;
        if (n) x.notes.push({ by: d.admins[0].id, at: '2026-11-28T11:30:00', text: L(n, n) });
        log('update_ticket', L('Updated ticket', 'حدّث تذكرة'), x.ref);
      });
      onClose();
      toastMsg(ch ? t('Ticket updated', 'التذكرة اتحدّثت') : t('No changes', 'مفيش تغييرات'), ch ? 'check' : 'info');
    };
    if (st === 'resolved' && tk.status !== 'resolved') {
      onClose();
      confirm({ title: t('Resolve this ticket?', 'تقفل التذكرة دي؟'), body: t('The user is told their issue is resolved (demo).', 'المستخدم هيتبلّغ إن مشكلته اتحلّت (تجريبي).'), label: t('Resolve', 'اقفلها'), onOk: go });
    } else go();
  };

  return (
    <Overlay kind="drawer" onClose={onClose} title={lt(tk.subject)} sub={`${tk.ref} · ${lt(TCAT[tk.category])}`}
      body={<>
        <div className="dw-sec"><StatusPill map={TKT_ST} k={tk.status} /> <StatusPill map={MAINT_PRIORITY} k={tk.priority} /></div>
        <div className="dw-grid">
          <div><small>{t('From', 'من')} ({lt(USER_TYPE[tk.byType])})</small><UserLink u={u} sub="" /></div>
          <div><small>{t('Property', 'العقار')}</small>{tk.propertyId ? <Link href={p(`properties/${tk.propertyId}`)} className="link">{lt(api.prop(tk.propertyId)?.name)}</Link> : '—'}</div>
        </div>
        <div className="field"><label className="label" htmlFor="tkSt">{t('Status', 'الحالة')}</label>
          <select className="select" id="tkSt" value={st} onChange={(e) => setSt(e.target.value as TicketStatus)}>
            {Object.entries(TKT_ST).map(([k, v]) => <option key={k} value={k}>{lt(v.label)}</option>)}
          </select>
        </div>
        <div className="field"><label className="label" htmlFor="tkAs">{t('Assignee', 'المسؤول')}</label>
          <select className="select" id="tkAs" value={as} onChange={(e) => setAs(e.target.value)}>
            {db.admins.filter((a) => a.status === 'active' || a.id === tk.assignee).map((a) => <option key={a.id} value={a.id}>{lt(a.name)}</option>)}
          </select>
        </div>
        <h3 className="h-s">{t('Internal notes', 'ملاحظات داخلية')}</h3>
        <div id="tkNotes">
          {tk.notes.length ? tk.notes.map((n, i) => <div key={i} className="note-i"><b>{lt(api.adm(n.by)?.name)}</b><small>{fmt.rel(n.at)}</small><p>{lt(n.text)}</p></div>)
            : <p className="muted-s">{t('No notes yet.', 'مفيش ملاحظات.')}</p>}
        </div>
        <div className="field">
          <textarea className="textarea" id="tkNote" value={note} onChange={(e) => setNote(e.target.value)} aria-label={t('Internal note', 'ملاحظة داخلية')}
            placeholder={t('Add an internal note (not visible to the user)…', 'ضيف ملاحظة داخلية (مش ظاهرة للمستخدم)…')} />
        </div>
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Close', 'قفل')}</button>
        <button type="button" className="btn btn-primary" onClick={save}>{t('Save changes', 'احفظ')}</button>
      </>}
    />
  );
}

export function ComplaintsScreen() {
  const { t, lt, num } = useI18n();
  const { db, api, fmt } = useAdmin();
  const q = useOpsQuery();
  const [openId, setOpenId] = useState<string | null>(null);
  useOpenParam(q.open, setOpenId);
  const T = db.tickets;
  const tk = openId ? T.find((x) => x.id === openId) : undefined;
  const cnt = (s: TicketStatus) => num(T.filter((x) => x.status === s).length);
  const userName = (x: Ticket) => lt(api.anyUser(x.userId)?.name);

  return (
    <>
      <PageHead title={t('Complaints & support', 'الشكاوى والدعم')} sub={t('Tickets from students and owners. Internal notes are never visible to users.', 'تذاكر من الطلاب والملاك. الملاحظات الداخلية عمرها ما بتظهر للمستخدمين.')} actions={<MockTag />} />
      <div className="stats">
        <StatCard icon="inbox" tone="t-saff" value={cnt('open')} label={t('Open', 'مفتوحة')} />
        <StatCard icon="clock" tone="t-cedar" value={cnt('in_progress')} label={t('In progress', 'جاري')} />
        <StatCard icon="alert" tone="t-terra" value={cnt('escalated')} label={t('Escalated', 'مصعّدة')} />
        <StatCard icon="check" tone="t-succ" value={cnt('resolved')} label={t('Resolved', 'اتحلّت')} />
      </div>
      <DataTable<Ticket>
        id="tkts" rows={T} rowKey={(x) => x.id} exportName="tickets" tab={q.tab}
        placeholder={t('Search ticket ref, subject, user…', 'دوّر برقم التذكرة أو الموضوع أو المستخدم…')}
        search={(x) => `${x.ref} ${x.subject.en} ${x.subject.ar} ${api.anyUser(x.userId)?.name.en} ${api.anyUser(x.userId)?.name.ar}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'unresolved', label: t('Unresolved', 'مش محلولة'), test: (x) => x.status !== 'resolved' },
          ...Object.entries(TKT_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (x: Ticket) => x.status === k })),
        ]}
        filters={[
          { key: 'cat', label: t('Any category', 'أي نوع'), options: Object.entries(TCAT).map(([k, v]) => [k, lt(v)] as [string, string]), test: (x, v) => x.category === v },
          { key: 'prio', label: t('Any priority', 'أي أولوية'), options: Object.entries(MAINT_PRIORITY).map(([k, v]) => [k, lt(v.label)] as [string, string]), test: (x, v) => x.priority === v },
          { key: 'by', label: t('From anyone', 'من أي حد'), options: [['student', t('Students', 'طلاب')], ['owner', t('Owners', 'ملاك')]], test: (x, v) => x.byType === v },
        ]}
        dateFilter={{ label: t('Opened', 'اتفتحت'), get: (x) => x.at }}
        columns={[
          { key: 's', header: t('Ticket', 'التذكرة'), render: (x) => <div className="cell-sub"><b>{lt(x.subject)}</b><small><code>{x.ref}</code> · {lt(TCAT[x.category])}</small></div>, sortValue: (x) => x.ref },
          { key: 'u', header: t('From', 'من'), render: (x) => <div className="cell-sub"><b>{userName(x)}</b><small>{lt(USER_TYPE[x.byType])}</small></div>, sortValue: userName },
          { key: 'p', header: t('Property', 'العقار'), render: (x) => (x.propertyId ? lt(api.prop(x.propertyId)?.name) : <span className="muted-s">—</span>), sortValue: (x) => (x.propertyId ? lt(api.prop(x.propertyId)?.name) : '') },
          { key: 'prio', header: t('Priority', 'الأولوية'), render: (x) => <StatusPill map={MAINT_PRIORITY} k={x.priority} />, sortValue: (x) => PRIO_ORDER.indexOf(x.priority), csv: (x) => lt(MAINT_PRIORITY[x.priority]?.label) },
          { key: 'a', header: t('Assignee', 'المسؤول'), render: (x) => lt(api.adm(x.assignee)?.name), sortValue: (x) => x.assignee, csv: (x) => lt(api.adm(x.assignee)?.name) },
          { key: 'at', header: t('Opened', 'اتفتحت'), render: (x) => <span className="muted-s">{fmt.rel(x.at)}</span>, sortValue: (x) => x.at, csv: (x) => x.at },
          { key: 'st', header: t('Status', 'الحالة'), render: (x) => <StatusPill map={TKT_ST} k={x.status} />, sortValue: (x) => ST_ORDER.indexOf(x.status), csv: (x) => lt(TKT_ST[x.status].label) },
        ]}
        onRowClick={(x) => setOpenId(x.id)}
      />
      {tk && <TicketDrawer key={tk.id} t={tk} onClose={() => setOpenId(null)} />}
    </>
  );
}
