'use client';

/* Activity logs (design ROUTES.logs). Newest first; actions taken in the console are added live. */
import { L } from '@/lib/i18n';
import { ROLES } from '@/lib/admin/data';
import { TODAY } from '@/lib/admin/dates';
import type { LogEntry } from '@/lib/admin/types';
import { PageHead, Pill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { MockTag, Person } from '../ui';

export function LogsScreen() {
  const { t, lt, num } = useI18n();
  const { db, api, fmt, actions, toastMsg } = useAdmin();
  const admName = (l: LogEntry) => lt(api.adm(l.adminId)?.name);
  const roleOf = (l: LogEntry) => { const a = api.adm(l.adminId); return a ? lt(ROLES[a.role].label) : ''; };
  return (
    <>
      <PageHead title={t('Activity logs', 'سجل النشاط')} sub={t('Every admin action, newest first. Actions you take in this prototype are added live.', 'كل إجراء أدمن، الأحدث الأول. الإجراءات اللي بتعملها في النموذج ده بتتضاف على طول.')} actions={<MockTag />} />
      <DataTable<LogEntry>
        id="logs" rows={db.logs} rowKey={(l) => l.id} exportName="activity-log" today={TODAY} pageSize={25}
        onExport={(n, name) => { actions.mutate((_d, { log }) => log('export_report', L('Exported report', 'صدّر تقرير'), name)); toastMsg(t(`Exported ${num(n)} rows (mock data)`, `اتصدّر ${num(n)} صف (بيانات تجريبية)`), 'download'); }}
        placeholder={t('Search action or record…', 'دوّر بالإجراء أو السجل…')}
        search={(l) => { const a = api.adm(l.adminId); return `${l.label.en} ${l.label.ar} ${l.target} ${a?.name.en ?? ''} ${a?.name.ar ?? ''}`; }}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'success', label: t('Succeeded', 'نجحت'), test: (l) => l.result === 'success' },
          { value: 'failed', label: t('Failed', 'فشلت'), test: (l) => l.result === 'failed' },
        ]}
        filters={[{ key: 'adm', label: t('Any admin', 'أي أدمن'), options: db.admins.map((a) => [a.id, lt(a.name)]), test: (l, v) => l.adminId === v }]}
        dateFilter={{ label: t('Date', 'التاريخ'), get: (l) => l.at, max: TODAY }}
        columns={[
          { key: 'at', header: t('When', 'إمتى'), render: (l) => <div className="cell-sub"><b>{fmt.fdate(l.at.slice(0, 10))}</b><small className="num">{l.at.slice(11, 16)}</small></div>, sortValue: (l) => l.at, csv: (l) => l.at },
          { key: 'adm', header: t('Admin', 'الأدمن'), render: (l) => <Person u={api.adm(l.adminId)} sub={roleOf(l)} />, sortValue: admName, csv: admName },
          { key: 'a', header: t('Action', 'الإجراء'), render: (l) => lt(l.label), sortValue: (l) => lt(l.label) },
          { key: 't', header: t('Affected record', 'السجل المتأثر'), render: (l) => <code>{l.target}</code>, sortValue: (l) => l.target, csv: (l) => l.target },
          { key: 'ip', header: 'IP', render: (l) => <span className="muted-s num">{l.ip}</span>, sortValue: (l) => l.ip, csv: (l) => l.ip },
          { key: 'r', header: t('Result', 'النتيجة'), render: (l) => (l.result === 'success' ? <Pill tone="success">{t('Success', 'نجح')}</Pill> : <Pill tone="danger">{t('Failed', 'فشل')}</Pill>), sortValue: (l) => l.result, csv: (l) => l.result },
        ]}
      />
    </>
  );
}
