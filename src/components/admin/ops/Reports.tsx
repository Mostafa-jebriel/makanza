'use client';

/* Abuse-report queue (matrix 6.06, task 3.1 / D71 — new screen approved in the existing admin Ops design). Live API:
   GET /admin/reports (open first, then reviewing, then the rest), GET /admin/reports/{id} (opening an `open`
   report moves it to `reviewing`, audited), POST …/resolve {note ≤2000, required}, POST …/dismiss {note?}.
   Resolve/dismiss only from open|reviewing. Statuses: open | reviewing | resolved | dismissed. */
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { adminReport, adminReports, dismissReport, resolveReport, type ApiAdminReport } from '@/lib/api/admin';
import { ABUSE_REASON, ABUSE_ST, ABUSE_TARGET } from '@/lib/admin/labels';
import { Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from './shared';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from './live';

const ST_ORDER = ['open', 'reviewing', 'resolved', 'dismissed'];

export function ReportsScreen() {
  const { t, lt, num } = useI18n();
  const { p, fmt, toastMsg } = useAdmin();
  const { has } = useStaff();
  const canHandle = has('reports.handle');
  const q = useOpsQuery();
  const live = useLive<ApiAdminReport>(useCallback(() => adminReports(), []));
  const [openId, setOpenId] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<'resolve' | 'dismiss' | null>(null);
  const R = live.rows;
  const r = openId != null ? R.find((x) => x.id === openId) : undefined;
  const cnt = (s: string) => num(R.filter((x) => x.status === s).length);

  /** Open the drawer; the backend marks an open report as reviewing when it is read. */
  const openReport = (id: number) => {
    setOpenId(id);
    const row = live.rows.find((x) => x.id === id);
    if (row && row.status !== 'open') return;
    adminReport(id).then(live.replace).catch((e) => toastMsg(apiErrText(e, t('Could not open the report', 'معرفناش نفتح البلاغ')), 'alert'));
  };
  useOpenParam(q.open, (id) => { const n = Number(id); if (n) openReport(n); });

  const target = (x: ApiAdminReport) => {
    const txt = `${lt(ABUSE_TARGET[x.reportable_type])} #${x.reportable_id}`;
    return x.reportable_type === 'review' ? <Link className="link" href={p(`reviews?open=${x.reportable_id}`)}>{txt}</Link> : txt;
  };
  const active = (x: ApiAdminReport) => x.status === 'open' || x.status === 'reviewing';

  return (
    <>
      <PageHead title={t('Abuse reports', 'البلاغات')} sub={t('Reports users filed on listings, properties, reviews and users. Opening a new report marks it as being reviewed.', 'بلاغات المستخدمين على الإعلانات والعقارات والتقييمات والمستخدمين. فتح بلاغ جديد بيعلّمه قيد المراجعة.')} />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="flag" tone="t-terra" value={cnt('open')} label={t('New', 'جديدة')} />
          <StatCard icon="clock" tone="t-saff" value={cnt('reviewing')} label={t('Reviewing', 'قيد المراجعة')} />
          <StatCard icon="check" tone="t-succ" value={cnt('resolved')} label={t('Resolved', 'اتحلّت')} />
          <StatCard icon="doc" tone="t-cedar" value={cnt('dismissed')} label={t('Dismissed', 'مرفوضة')} />
        </div>
        <DataTable<ApiAdminReport>
          id="abuse" rows={R} rowKey={(x) => String(x.id)} exportName="abuse-reports" tab={q.tab}
          placeholder={t('Search details or reporter…', 'دوّر في التفاصيل أو المُبلّغ…')}
          search={(x) => `${x.id} ${x.details ?? ''} ${x.reporter?.name ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            { value: 'active', label: t('Needs action', 'محتاجة إجراء'), test: active },
            ...ST_ORDER.map((k) => ({ value: k, label: lt(ABUSE_ST[k].label), test: (x: ApiAdminReport) => x.status === k })),
          ]}
          filters={[
            { key: 'type', label: t('Any target', 'أي نوع'), options: Object.entries(ABUSE_TARGET).map(([k, v]) => [k, lt(v)] as [string, string]), test: (x, v) => x.reportable_type === v },
            { key: 'reason', label: t('Any reason', 'أي سبب'), options: Object.entries(ABUSE_REASON).map(([k, v]) => [k, lt(v)] as [string, string]), test: (x, v) => x.reason === v },
          ]}
          dateFilter={{ label: t('Reported', 'اتبلّغ'), get: (x) => day(x.created_at) }}
          columns={[
            { key: 'tg', header: t('Target', 'المبلّغ عنه'), render: (x) => `${lt(ABUSE_TARGET[x.reportable_type])} #${x.reportable_id}`, sortValue: (x) => `${x.reportable_type}${x.reportable_id}` },
            { key: 'rs', header: t('Reason', 'السبب'), render: (x) => <div className="cell-sub"><b>{lt(ABUSE_REASON[x.reason]) || x.reason}</b>{x.details && <small>{x.details.slice(0, 80)}</small>}</div>, sortValue: (x) => x.reason, csv: (x) => `${x.reason} ${x.details ?? ''}` },
            { key: 'by', header: t('Reporter', 'المُبلّغ'), render: (x) => x.reporter?.name ?? '—', sortValue: (x) => x.reporter?.name ?? '' },
            { key: 'at', header: t('Reported', 'اتبلّغ'), render: (x) => <span className="muted-s">{fmt.fdate(day(x.created_at))}</span>, sortValue: (x) => x.created_at, csv: (x) => x.created_at },
            { key: 'st', header: t('Status', 'الحالة'), render: (x) => <StatusPill map={ABUSE_ST} k={x.status} />, sortValue: (x) => ST_ORDER.indexOf(x.status), csv: (x) => lt(ABUSE_ST[x.status]?.label) },
          ]}
          onRowClick={(x) => openReport(x.id)}
        />
      </LiveState>
      {r && !prompt && (
        <Overlay kind="drawer" onClose={() => setOpenId(null)} title={`${t('Report', 'بلاغ')} #${r.id}`} sub={lt(ABUSE_REASON[r.reason]) || r.reason}
          body={<>
            <div className="dw-sec"><StatusPill map={ABUSE_ST} k={r.status} /></div>
            {r.details && <blockquote className="rv-q">{r.details}</blockquote>}
            <KV rows={[
              [t('Target', 'المبلّغ عنه'), target(r)],
              [t('Reporter', 'المُبلّغ'), r.reporter?.name ?? '—'],
              [t('Reported', 'اتبلّغ'), fmt.fdate(day(r.created_at))],
              r.handled_by ? [t('Handled by', 'اتعامل معاه'), `${r.handled_by.name}${r.handled_at ? ` · ${fmt.fdate(day(r.handled_at))}` : ''}`] : null,
              r.resolution_note ? [t('Note', 'ملاحظة'), r.resolution_note] : null,
            ]} />
            {r.reportable_type === 'review' && <p className="muted-s">{t('To hide or delete the review, open it in Reviews.', 'عشان تخفي أو تمسح التقييم، افتحه من التقييمات.')}</p>}
            {!canHandle && <p className="muted-s">{t('Your role can view reports but not handle them.', 'دورك يقدر يشوف البلاغات بس مايقدرش يتعامل معاها.')}</p>}
          </>}
          foot={canHandle && active(r) ? <>
            <button type="button" className="btn btn-ghost" onClick={() => setPrompt('dismiss')}>{t('Dismiss', 'ارفض البلاغ')}</button>
            <button type="button" className="btn btn-primary" onClick={() => setPrompt('resolve')}>{t('Resolve', 'اتحلّ')}</button>
          </> : undefined}
        />
      )}
      {r && prompt && (
        <TextPrompt
          title={prompt === 'resolve' ? t('Resolve this report?', 'تقفل البلاغ ده كمحلول؟') : t('Dismiss this report?', 'ترفض البلاغ ده؟')}
          body={prompt === 'resolve' ? t('Write what was done about it.', 'اكتب اللي اتعمل بخصوصه.') : undefined}
          label={t('Note', 'ملاحظة')} required={prompt === 'resolve'} max={2000}
          okLabel={prompt === 'resolve' ? t('Resolve', 'اتحلّ') : t('Dismiss', 'ارفض البلاغ')} danger={prompt === 'dismiss'}
          onClose={() => setPrompt(null)}
          onSubmit={async (note) => {
            try {
              live.replace(await (prompt === 'resolve' ? resolveReport(r.id, note) : dismissReport(r.id, note || undefined)));
              toastMsg(prompt === 'resolve' ? t('Report resolved', 'البلاغ اتحلّ') : t('Report dismissed', 'البلاغ اترفض'));
              return null;
            } catch (e) { return apiErrText(e, t('Action failed', 'الإجراء فشل')); }
          }} />
      )}
    </>
  );
}
