'use client';

/* Activity logs (design ROUTES.logs). Two views:
   - Sign-ins — live `GET /admin/login-history` (`login_history.view`, roadmap 7.2-D).
   - Admin actions — still the design's mock log (the audit-log API exists; connecting it is a later step). */
import { useCallback, useState, type ReactNode } from 'react';
import { L } from '@/lib/i18n';
import { loginHistory, type ApiLoginHistory } from '@/lib/api/admin';
import { LOGIN_EVENT } from '@/lib/admin/labels';
import { ROLES } from '@/lib/admin/data';
import { TODAY } from '@/lib/admin/dates';
import type { LogEntry } from '@/lib/admin/types';
import { PageHead, Pill, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { MockTag, Person, Seg } from '../ui';
import { LiveState, day, useLive } from '../ops/live';

type LogView = 'signins' | 'actions';

export function LogsScreen() {
  const { t } = useI18n();
  const [view, setView] = useState<LogView>('signins');
  const seg = <Seg<LogView> value={view} onChange={setView} label={t('Log', 'السجل')} items={[['signins', t('Sign-ins', 'تسجيلات الدخول')], ['actions', t('Admin actions', 'إجراءات الأدمن')]]} />;
  return view === 'signins' ? <SignIns seg={seg} /> : <AdminActions seg={seg} />;
}

function SignIns({ seg }: { seg: ReactNode }) {
  const { t, lt } = useI18n();
  const { fmt } = useAdmin();
  const load = useCallback(() => loginHistory(), []);
  const live = useLive<ApiLoginHistory>(load);
  const who = (l: ApiLoginHistory) => l.user ? `${l.user.name} · ${l.user.email}` : t('Unknown email (hashed)', 'إيميل مش معروف (متشفّر)');
  return (
    <>
      <PageHead title={t('Activity logs', 'سجل النشاط')} sub={t('Every sign-in, sign-out, failed attempt and token change, newest first (latest 200).', 'كل دخول وخروج ومحاولة فاشلة وتغيير توكن، الأحدث الأول (آخر ٢٠٠).')} actions={seg} />
      <LiveState live={live}>
        <DataTable<ApiLoginHistory>
          id="signins" rows={live.rows} rowKey={(l) => String(l.id)} exportName="sign-ins" pageSize={25}
          placeholder={t('Search name, email or IP…', 'دوّر بالاسم أو الإيميل أو الـ IP…')}
          search={(l) => `${l.user?.name ?? ''} ${l.user?.email ?? ''} ${l.ip_address ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            { value: 'failed', label: t('Failed & locked out', 'فشل واتقفل'), test: (l) => l.event === 'failed' || l.event === 'locked_out' },
          ]}
          filters={[{ key: 'ev', label: t('Any event', 'أي حدث'), options: Object.entries(LOGIN_EVENT).map(([k, v]) => [k, lt(v.label)] as [string, string]), test: (l, v) => l.event === v }]}
          dateFilter={{ label: t('Date', 'التاريخ'), get: (l) => day(l.at) }}
          columns={[
            { key: 'at', header: t('When', 'إمتى'), render: (l) => <div className="cell-sub"><b>{l.at ? fmt.fdate(day(l.at)) : '—'}</b><small className="num">{l.at?.slice(11, 16)}</small></div>, sortValue: (l) => l.at ?? '', csv: (l) => l.at ?? '' },
            { key: 'u', header: t('Account', 'الحساب'), render: (l) => (l.user ? <span><b>{l.user.name}</b><small className="muted-s" style={{ display: 'block' }}>{l.user.email}</small></span> : <span className="muted-s">{who(l)}</span>), sortValue: who, csv: who },
            { key: 'e', header: t('Event', 'الحدث'), render: (l) => <StatusPill map={LOGIN_EVENT} k={l.event} />, sortValue: (l) => l.event, csv: (l) => l.event },
            { key: 'g', header: t('Where', 'منين'), render: (l) => (l.guard === 'sanctum' ? t('Mobile app / token', 'تطبيق / توكن') : t('Website', 'الموقع')), sortValue: (l) => l.guard, csv: (l) => l.guard },
            { key: 'ip', header: 'IP', render: (l) => <span className="muted-s num">{l.ip_address ?? '—'}</span>, sortValue: (l) => l.ip_address ?? '', csv: (l) => l.ip_address ?? '' },
          ]}
        />
      </LiveState>
    </>
  );
}

function AdminActions({ seg }: { seg: ReactNode }) {
  const { t, lt, num } = useI18n();
  const { db, api, fmt, actions, toastMsg } = useAdmin();
  const admName = (l: LogEntry) => lt(api.adm(l.adminId)?.name);
  const roleOf = (l: LogEntry) => { const a = api.adm(l.adminId); return a ? lt(ROLES[a.role].label) : ''; };
  return (
    <>
      <PageHead title={t('Activity logs', 'سجل النشاط')} sub={t('Every admin action, newest first. Actions you take in this prototype are added live.', 'كل إجراء أدمن، الأحدث الأول. الإجراءات اللي بتعملها في النموذج ده بتتضاف على طول.')} actions={<>{seg}<MockTag /></>} />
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
