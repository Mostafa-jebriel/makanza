'use client';

/* Maintenance — escalations (design ROUTES.maintenance + ACT.mntOpen / mntEsc / mntNudge). */
import Link from 'next/link';
import { useState } from 'react';
import { MCAT } from '@/lib/admin/data';
import { diffD } from '@/lib/admin/dates';
import { sum } from '@/lib/admin/api';
import type { Maintenance } from '@/lib/admin/types';
import { L } from '@/lib/i18n';
import { MAINT_PRIORITY, MAINT_STATUS } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { Overlay, PageHead, Pill, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, MockTag, UserLink } from '../ui';
import { AdminPropCell, PRIO_ORDER, useOpenParam, useOpsQuery } from './shared';

export function MaintenanceScreen() {
  const i18n = useI18n();
  const { t, lt, num } = i18n;
  const { db, api, p, fmt, actions, toastMsg } = useAdmin();
  const q = useOpsQuery();
  const [openId, setOpenId] = useState<string | null>(null);
  useOpenParam(q.open, setOpenId);
  const M = db.maintenance;
  const resolved = M.filter((m) => m.resolvedAt);
  const avg = resolved.length ? `${num(Math.round(sum(resolved, (m) => diffD(m.at.slice(0, 10), m.resolvedAt!)) / resolved.length * 10) / 10)} ${t('d', 'يوم')}` : '—';
  const escOpen = (m: Maintenance) => m.escalated && m.status !== 'resolved';

  const m = openId ? M.find((x) => x.id === openId) : undefined;
  const toggleEsc = (id: string) => {
    const on = actions.mutate((d, { log }) => {
      const x = d.maintenance.find((y) => y.id === id)!; x.escalated = !x.escalated;
      log('escalate_maintenance', x.escalated ? L('Escalated maintenance', 'صعّد صيانة') : L('Removed escalation', 'شال تصعيد'), x.id);
      return x.escalated;
    });
    setOpenId(null);
    toastMsg(on ? t('Escalated — flagged for follow-up', 'اتصعّد — متعلّم للمتابعة') : t('Escalation removed', 'التصعيد اتشال'), 'alert');
  };
  const nudge = (id: string) => {
    actions.mutate((_d, { log }) => log('nudge_owner', L('Nudged owner about maintenance', 'فكّر مالك بصيانة'), id));
    toastMsg(t('Reminder sent to owner (demo)', 'التذكير اتبعت للمالك (تجريبي)'), 'send');
  };

  return (
    <>
      <PageHead title={t('Maintenance', 'الصيانة')} sub={t('Requests students submitted for their active rental. Owners fix; admins watch escalations.', 'طلبات الطلاب على سكنهم الحالي. المالك بيصلّح؛ والأدمن بيتابع التصعيد.')} actions={<MockTag />} />
      <div className="stats">
        <StatCard icon="wrench" tone="t-cedar" value={num(M.length)} label={t('All requests', 'كل الطلبات')} />
        <StatCard icon="alert" tone="t-terra" value={num(M.filter(escOpen).length)} label={t('Escalated', 'مصعّدة')} href={p('maintenance?tab=escalated')} />
        <StatCard icon="clock" tone="t-saff" value={num(M.filter((x) => x.status === 'new' || x.status === 'in_progress').length)} label={t('Open', 'مفتوحة')} />
        <StatCard icon="check" tone="t-succ" value={avg} label={t('Avg. time to resolve', 'متوسط وقت الحل')} />
      </div>
      <DataTable<Maintenance>
        id="mnt" rows={M} rowKey={(x) => x.id} exportName="maintenance" tab={q.tab}
        placeholder={t('Search title, property, student…', 'دوّر بالعنوان أو العقار أو الطالب…')}
        search={(x) => `${x.id} ${x.title.en} ${x.title.ar} ${api.prop(x.propertyId)?.name.en} ${api.prop(x.propertyId)?.name.ar} ${api.stu(x.studentId)?.name.en} ${api.stu(x.studentId)?.name.ar}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'escalated', label: t('Escalated', 'مصعّدة'), test: escOpen },
          ...Object.entries(MAINT_STATUS).map(([k, v]) => ({ value: k, label: lt(v.label), test: (x: Maintenance) => x.status === k })),
        ]}
        filters={[
          { key: 'prio', label: t('Any priority', 'أي أولوية'), options: Object.entries(MAINT_PRIORITY).map(([k, v]) => [k, lt(v.label)] as [string, string]), test: (x, v) => x.priority === v },
          { key: 'cat', label: t('Any category', 'أي نوع'), options: Object.entries(MCAT).map(([k, v]) => [k, lt(v)] as [string, string]), test: (x, v) => x.category === v },
        ]}
        dateFilter={{ label: t('Submitted', 'اتبعت'), get: (x) => x.at }}
        columns={[
          { key: 't', header: t('Issue', 'المشكلة'), render: (x) => <div className="cell-sub"><b>{lt(x.title)}</b><small>{lt(MCAT[x.category])} · <code>{x.id}</code></small></div>, sortValue: (x) => lt(x.title) },
          { key: 'p', header: t('Property', 'العقار'), render: (x) => <div className="cell-sub"><b>{lt(api.prop(x.propertyId)?.name)}</b><small>{lt(api.own(x.ownerId)?.name)}</small></div>, sortValue: (x) => lt(api.prop(x.propertyId)?.name) },
          { key: 's', header: t('Student', 'الطالب'), render: (x) => lt(api.stu(x.studentId)?.name), sortValue: (x) => lt(api.stu(x.studentId)?.name) },
          { key: 'prio', header: t('Priority', 'الأولوية'), render: (x) => <StatusPill map={MAINT_PRIORITY} k={x.priority} />, sortValue: (x) => PRIO_ORDER.indexOf(x.priority), csv: (x) => lt(MAINT_PRIORITY[x.priority]?.label) },
          { key: 'at', header: t('Submitted', 'اتبعت'), render: (x) => <span className="muted-s">{fmt.fdate(x.at.slice(0, 10))}</span>, sortValue: (x) => x.at, csv: (x) => x.at },
          { key: 'st', header: t('Status', 'الحالة'), render: (x) => <><StatusPill map={MAINT_STATUS} k={x.status} />{escOpen(x) && <> <Pill tone="danger" dot={false}>{t('Escalated', 'مصعّد')}</Pill></>}</>, sortValue: (x) => x.status, csv: (x) => lt(MAINT_STATUS[x.status]?.label) },
        ]}
        onRowClick={(x) => setOpenId(x.id)}
      />
      {m && (() => {
        const done = m.status === 'resolved' || m.status === 'rejected';
        const r = api.rental(m.rentalId);
        return (
          <Overlay kind="drawer" onClose={() => setOpenId(null)} title={lt(m.title)} sub={`${lt(MCAT[m.category])} · ${m.id}`}
            body={<>
              <div className="dw-sec"><StatusPill map={MAINT_STATUS} k={m.status} /> <StatusPill map={MAINT_PRIORITY} k={m.priority} /> {m.escalated && !done && <Pill tone="danger" dot={false}>{t('Escalated', 'مصعّد')}</Pill>}</div>
              <Link href={p(`properties/${m.propertyId}`)} className="dw-prop"><AdminPropCell p={api.prop(m.propertyId)} sub={r ? api.unitText(i18n, r) : undefined} /></Link>
              <div className="dw-grid">
                <div><small>{t('Student', 'الطالب')}</small><UserLink u={api.stu(m.studentId)} sub="" /></div>
                <div><small>{t('Owner (responsible)', 'المالك (المسؤول)')}</small><UserLink u={api.own(m.ownerId)} sub="" /></div>
              </div>
              <KV rows={[
                [t('Submitted', 'اتبعت'), `${fmt.fdate(m.at.slice(0, 10))} · ${fmt.rel(m.at)}`],
                [t('Resolved', 'اتحل'), m.resolvedAt ? fmt.fdate(m.resolvedAt) : '—'],
                [t('Rental', 'الإيجار'), r ? <Link className="link" href={p(`rentals?open=${r.id}`)}>{r.ref}</Link> : '—'],
              ]} />
              <p className="muted-s">{t('Owners update the status. Admins can escalate or contact the owner.', 'المالك بيحدّث الحالة. الأدمن يقدر يصعّد أو يكلّم المالك.')}</p>
            </>}
            foot={done ? undefined : <>
              <button type="button" className="btn btn-outline" onClick={() => nudge(m.id)}><Icon name="send" size="sm" />{t('Nudge owner', 'فكّر المالك')}</button>
              <button type="button" className={`btn ${m.escalated ? 'btn-ghost' : 'btn-primary'}`} onClick={() => toggleEsc(m.id)}>{m.escalated ? t('Remove escalation', 'شيل التصعيد') : t('Escalate', 'صعّد')}</button>
            </>}
          />
        );
      })()}
    </>
  );
}
