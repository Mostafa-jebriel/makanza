'use client';

/* Analytics & reports — live (roadmap 7.4, D81). One tab per report the role may read
   (GET /admin/analytics/{users|properties|occupancy|bookings|financial|maintenance}, `analytics.{report}`),
   a shared date range + interval, export buttons (POST /admin/exports, `exports.create`: CSV/XLSX raw rows,
   PDF summary) and "My exports" (GET /admin/exports; download streams the private file). Money is per currency. */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  analyticsReport, exportDownloadPath, myExports, requestExport,
  type ApiExport, type ApiReport, type ExportFormat, type ReportKey, type ReportQuery,
} from '@/lib/api/admin';
import { ApiError, downloadPrivateFile } from '@/lib/api/client';
import { EXPORT_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { EmptyState, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { BarChart, C, Donut, HBars, LineChart, type ChartSeries } from '../charts';
import { DataTable } from '../DataTable';
import { Section, Seg } from '../ui';
import { LiveState, apiErrText, day, useLive, useStaff } from '../ops/live';

const REPORTS: ReportKey[] = ['users', 'properties', 'occupancy', 'bookings', 'financial', 'maintenance'];
const PALETTE = [C.cedar, C.saff, C.terra, C.sage, C.olive, C.rust, C.clay];
const iso = (d: Date) => d.toISOString().slice(0, 10);
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown) => Number(v ?? 0) || 0;

function useText() {
  const { t } = useI18n();
  const report: Record<ReportKey, string> = {
    users: t('Users', 'المستخدمين'), properties: t('Properties', 'العقارات'), occupancy: t('Occupancy', 'الإشغال'),
    bookings: t('Bookings', 'الحجوزات'), financial: t('Financial', 'المالية'), maintenance: t('Maintenance', 'الصيانة'),
  };
  const words: Record<string, string> = {
    tenant: t('Students', 'الطلاب'), landlord: t('Owners', 'الملاك'), active: t('Active', 'نشط'), pending: t('Pending', 'مستني'),
    suspended: t('Suspended', 'موقوف'), blocked: t('Blocked', 'محظور'), inactive: t('Inactive', 'مش نشط'), verified: t('Verified', 'موثّق'),
    unverified: t('Unverified', 'مش موثّق'), rejected: t('Rejected', 'مرفوض'), needs_info: t('Needs info', 'محتاج معلومات'),
    available: t('Available', 'متاح'), rented: t('Fully rented', 'متأجر بالكامل'), approved: t('Approved', 'موافق عليه'),
    unit: t('Units', 'وحدات'), room: t('Rooms', 'أوض'), bed: t('Beds', 'سراير'), occupied: t('Occupied', 'مشغول'), reserved: t('Reserved', 'محجوز'),
    accepted: t('Accepted', 'اتقبل'), cancelled: t('Cancelled', 'اتلغى'), completed: t('Completed', 'اكتمل'), proposed: t('Proposed', 'مقترحة'),
    confirmed: t('Confirmed', 'متأكدة'), no_show: t('No-show', 'محدش حضر'), in_progress: t('In progress', 'شغّال'), resolved: t('Resolved', 'اتحل'),
    created: t('Created', 'اتعمل'), started: t('Started', 'بدأ'), ended: t('Ended', 'انتهى'), rent_paid: t('Rent paid', 'إيجار مدفوع'),
    commission_collected: t('Commission collected', 'عمولة متحصّلة'),
  };
  return { report, w: (k: string) => words[k] ?? k.replace(/_/g, ' ') };
}

export function LiveAnalyticsScreen() {
  const { t } = useI18n();
  const { has } = useStaff();
  const T = useText();
  const allowed = REPORTS.filter((r) => has(`analytics.${r}`));
  const [tab, setTab] = useState<ReportKey | null>(null);
  const cur = tab && allowed.includes(tab) ? tab : allowed[0] ?? null;
  const [range, setRange] = useState(() => { const to = new Date(); const from = new Date(); from.setDate(to.getDate() - 29); return { from: iso(from), to: iso(to) }; });
  const [interval, setInterval_] = useState<ReportQuery['interval']>('day');
  const canExport = has('exports.create'), seeExports = canExport || has('exports.download_all');
  const [exportsKey, setExportsKey] = useState(0);
  const q: ReportQuery = { from: range.from, to: range.to, interval };

  return <>
    <PageHead title={t('Analytics & reports', 'التحليلات والتقارير')} sub={t('Live figures from the platform for the selected dates. Money is shown per currency.', 'أرقام حقيقية من المنصة للفترة اللي تختارها. الفلوس بتظهر لكل عملة لوحدها.')} />
    {!cur ? (
      <div className="c" style={{ padding: 8 }}><EmptyState title={t('No reports for your role', 'مفيش تقارير لدورك')} body={t('Ask a platform owner for an analytics permission.', 'اطلب صلاحية تحليلات من مالك المنصة.')} /></div>
    ) : <>
      <div className="row wrap" style={{ ['--gap' as string]: '12px', alignItems: 'end', marginBottom: 16 }}>
        <Seg<ReportKey> value={cur} onChange={setTab} label={t('Report', 'التقرير')} items={allowed.map((r) => [r, T.report[r]])} />
        <label className="field" style={{ margin: 0 }}><span className="label">{t('From', 'من')}</span>
          <input className="input" type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))} /></label>
        <label className="field" style={{ margin: 0 }}><span className="label">{t('To', 'لحد')}</span>
          <input className="input" type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))} /></label>
        <Seg<ReportQuery['interval']> value={interval} onChange={setInterval_} label={t('Interval', 'التقسيم')} items={[['day', t('Day', 'يوم')], ['week', t('Week', 'أسبوع')], ['month', t('Month', 'شهر')]]} />
      </div>
      {canExport && <ExportBar report={cur} q={q} onQueued={() => setExportsKey((k) => k + 1)} />}
      <Report key={`${cur}-${q.from}-${q.to}-${q.interval}`} report={cur} q={q} />
    </>}
    {seeExports && <MyExports key={exportsKey} />}
  </>;
}

function ExportBar({ report, q, onQueued }: { report: ReportKey; q: ReportQuery; onQueued: () => void }) {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const T = useText();
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const go = (format: ExportFormat) => async () => {
    setBusy(format);
    try { await requestExport(report, format, q); toastMsg(t('Export requested — it appears in “My exports” when ready', 'طلب التصدير اتبعت — هيظهر في "تصديراتي" لما يجهز')); onQueued(); }
    catch (e) { toastMsg(apiErrText(e, t('Could not request the export', 'معرفناش نطلب التصدير')), 'alert'); }
    finally { setBusy(null); }
  };
  return (
    <div className="row wrap" style={{ ['--gap' as string]: '8px', marginBottom: 16, alignItems: 'center' }}>
      <span className="muted-s">{t(`Export “${T.report[report]}”:`, `صدّر "${T.report[report]}":`)}</span>
      <button type="button" className={`btn btn-ghost btn-sm ${busy === 'csv' ? 'is-loading' : ''}`} disabled={!!busy} onClick={go('csv')}><Icon name="download" size="sm" />CSV</button>
      <button type="button" className={`btn btn-ghost btn-sm ${busy === 'xlsx' ? 'is-loading' : ''}`} disabled={!!busy} onClick={go('xlsx')}><Icon name="download" size="sm" />Excel</button>
      <button type="button" className={`btn btn-ghost btn-sm ${busy === 'pdf' ? 'is-loading' : ''}`} disabled={!!busy} onClick={go('pdf')}><Icon name="doc" size="sm" />{t('PDF summary', 'ملخص PDF')}</button>
    </div>
  );
}

function Report({ report, q }: { report: ReportKey; q: ReportQuery }) {
  const { t } = useI18n();
  const [data, setData] = useState<ApiReport | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    let live = true;
    setLoading(true); setError(null);
    analyticsReport(report, q).then((d) => { if (live) setData(d); }).catch((e) => { if (live) setError(e instanceof ApiError ? e : new ApiError(0, 'network', String(e))); }).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [report, q.from, q.to, q.interval]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  const state = { loading, loaded: !!data, error, reload: () => { load(); } };
  return <LiveState live={state}>{data ? <ReportBody data={data} /> : <p className="muted-s">{t('Loading…', 'بيحمّل…')}</p>}</LiveState>;
}

function ReportBody({ data }: { data: ApiReport }) {
  const { t, num } = useI18n();
  const { fmt } = useAdmin();
  const T = useText();
  const periods = data.series.map((s) => String(s.period));
  const labels = periods.map((p) => fmt.fdate(p, data.range.interval === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }));
  const seriesOf = (keys: string[]): ChartSeries[] => keys.map((k, i) => ({ name: T.w(k), color: PALETTE[i % PALETTE.length], values: data.series.map((s) => n(s[k])) }));
  const parts = (o: unknown) => Object.entries(obj(o)).map(([k, v], i) => ({ label: T.w(k), v: n(v), color: PALETTE[i % PALETTE.length] }));
  const bars = (o: unknown) => Object.entries(obj(o)).map(([k, v]) => ({ label: T.w(k), v: n(v) }));
  const pct = (v: unknown) => (v == null ? '—' : fmt.pct(n(v)));
  const chart = (title: string, body: ReactNode) => <Section title={title} className="span-2">{body}</Section>;
  const tot = obj(data.totals);

  switch (data.report) {
    case 'users': {
      const roles = Object.keys(obj(data.new_in_range));
      const ver = obj(data.verification);
      return <>
        <div className="stats">
          {roles.map((r) => <StatCard key={r} icon={r === 'tenant' ? 'cap' : 'key'} tone={r === 'tenant' ? 't-cedar' : 't-saff'} value={num(n(tot[r]))} label={t(`${T.w(r)} · total`, `${T.w(r)} · الإجمالي`)} />)}
          {roles.map((r) => <StatCard key={`n${r}`} icon="plus" tone="t-succ" value={num(n(obj(data.new_in_range)[r]))} label={t(`New ${T.w(r).toLowerCase()} in range`, `${T.w(r)} جداد في الفترة`)} />)}
        </div>
        <div className="ogrid">
          {chart(t('New signups', 'تسجيلات جديدة'), <BarChart labels={labels} series={seriesOf(roles)} />)}
          {!!ver.students && <Section title={t('Student verification', 'توثيق الطلاب')}><Donut parts={parts(ver.students)} /></Section>}
          {!!ver.owners && <Section title={t('Owner verification', 'توثيق الملاك')}><Donut parts={parts(ver.owners)} /></Section>}
        </div>
      </>;
    }
    case 'properties':
      return <>
        <div className="stats">
          <StatCard icon="building" tone="t-cedar" value={num(n(tot.all))} label={t('All properties', 'كل العقارات')} />
          <StatCard icon="plus" tone="t-succ" value={num(n(data.new_in_range))} label={t('New in range', 'جديدة في الفترة')} />
          <StatCard icon="clock" tone="t-saff" value={num(n(obj(data.by_display_status).pending))} label={t('Pending approval', 'مستنية موافقة')} />
          <StatCard icon="star" tone="t-terra" value={num(n(tot.featured))} label={t('Featured', 'مميّزة')} />
        </div>
        <div className="ogrid">
          {chart(t('New properties', 'عقارات جديدة'), <LineChart labels={labels} series={seriesOf(['created']).map((s) => ({ ...s, area: true }))} />)}
          <Section title={t('By status now', 'حسب الحالة دلوقتي')}><Donut parts={parts(data.by_display_status)} /></Section>
          <Section title={t('Top areas', 'أكتر المناطق')}><HBars items={(data.by_location as { name: string; count: number }[]).map((l) => ({ label: l.name, v: l.count, color: C.cedar }))} /></Section>
        </div>
      </>;
    case 'occupancy': {
      const byType = obj(data.by_rentable_type);
      const rows = data.by_property as { property_id: number; title: string; rentable_type: string; total: number; occupied: number; reserved: number; available: number; rate: number | null }[];
      return <>
        <div className="stats">
          <StatCard icon="percent" tone="t-cedar" value={pct(tot.rate)} label={t('Occupancy now', 'الإشغال دلوقتي')} />
          <StatCard icon="bed" tone="t-succ" value={num(n(tot.occupied))} label={t('Occupied places', 'أماكن مشغولة')} />
          <StatCard icon="building" tone="t-saff" value={num(n(tot.places))} label={t('All places', 'كل الأماكن')} />
          <StatCard icon="key" tone="t-terra" value={num(data.series.reduce((s, x) => s + n(x.started), 0))} label={t('Rentals started in range', 'إيجارات بدأت في الفترة')} />
        </div>
        <div className="ogrid">
          {chart(t('Rentals started and ended', 'إيجارات بدأت وانتهت'), <BarChart labels={labels} series={seriesOf(['started', 'ended'])} />)}
          <Section title={t('Places by type', 'الأماكن حسب النوع')}>
            <BarChart stacked labels={Object.keys(byType).map(T.w)} series={['occupied', 'reserved', 'available'].map((k, i) => ({ name: T.w(k), color: PALETTE[i], values: Object.values(byType).map((v) => n(obj(v)[k])) }))} />
          </Section>
        </div>
        <h2 className="h-sec">{t('Occupancy by property (lowest first)', 'الإشغال حسب العقار (الأقل الأول)')}</h2>
        <DataTable<(typeof rows)[number] & { id: number }>
          id="an-occ" rows={rows.map((r, i) => ({ ...r, id: i + 1 }))} rowKey={(r) => String(r.id)} exportName="occupancy-by-property"
          search={(r) => `${r.property_id} ${r.title}`} placeholder={t('Search property…', 'دوّر بالعقار…')}
          columns={[
            { key: 'p', header: t('Property', 'العقار'), render: (r) => <b>{r.title}</b>, sortValue: (r) => r.title, csv: (r) => r.title },
            { key: 'type', header: t('Rented by', 'بيتأجر بـ'), render: (r) => T.w(r.rentable_type), csv: (r) => r.rentable_type },
            { key: 'occ', header: t('Occupied', 'مشغول'), render: (r) => <span className="num">{num(r.occupied)} / {num(r.total)}</span>, sortValue: (r) => r.occupied, csv: (r) => `${r.occupied}/${r.total}` },
            { key: 'rate', header: t('Rate', 'النسبة'), render: (r) => <span className="num">{pct(r.rate)}</span>, sortValue: (r) => r.rate ?? -1, csv: (r) => r.rate ?? '' },
          ]} />
      </>;
    }
    case 'bookings':
      return <>
        <div className="stats">
          <StatCard icon="inbox" tone="t-cedar" value={num(n(tot.created))} label={t('Requests in range', 'طلبات في الفترة')} />
          <StatCard icon="key" tone="t-succ" value={num(n(tot.completed))} label={t('Became rentals', 'بقت إيجارات')} />
          <StatCard icon="percent" tone="t-saff" value={pct(data.conversion_rate)} label={t('Conversion', 'نسبة التحويل')} />
          <StatCard icon="clock" tone="t-terra" value={data.avg_response_hours == null ? '—' : t(`${num(n(data.avg_response_hours))} h`, `${num(n(data.avg_response_hours))} ساعة`)} label={t('Avg. owner response', 'متوسط رد المالك')} />
        </div>
        <div className="ogrid">
          {chart(t('New booking requests', 'طلبات حجز جديدة'), <LineChart labels={labels} series={seriesOf(['created']).map((s) => ({ ...s, area: true }))} />)}
          <Section title={t('Requests by status', 'الطلبات حسب الحالة')}><HBars items={bars(data.by_status)} /></Section>
          <Section title={t('Viewings by status', 'المعاينات حسب الحالة')}><HBars items={bars(data.viewings_by_status)} color={C.saff} /></Section>
        </div>
      </>;
    case 'financial': {
      const rows = data.by_currency as { currency: string; rent: Obj; commissions: Obj; refunds: Obj }[];
      const currencies = [...new Set(data.series.map((s) => String(s.currency)))];
      return <>
        {rows.length === 0 && <p className="muted-s">{t('No money records in this range.', 'مفيش سجلات فلوس في الفترة دي.')}</p>}
        {rows.map((r) => (
          <div key={r.currency}>
            <h2 className="h-sec">{r.currency}</h2>
            <div className="stats">
              <StatCard icon="wallet" tone="t-succ" value={`${num(Math.round(n(r.rent.paid)))} ${r.currency}`} label={t('Rent paid (owners’ money)', 'إيجار مدفوع (فلوس الملاك)')} />
              <StatCard icon="alert" tone="t-terra" value={`${num(Math.round(n(r.rent.overdue)))} ${r.currency}`} label={t('Rent overdue', 'إيجار متأخر')} />
              <StatCard icon="coins" tone="t-cedar" value={`${num(Math.round(n(r.commissions.collected)))} ${r.currency}`} label={t('Commission collected (revenue)', 'عمولة متحصّلة (إيرادات)')} />
              <StatCard icon="close" tone="t-saff" value={`${num(Math.round(n(r.refunds.processed)))} ${r.currency}`} label={t('Refunded', 'اترد')} />
            </div>
          </div>
        ))}
        {currencies.map((c) => {
          const ps = [...new Set(data.series.filter((s) => s.currency === c).map((s) => String(s.period)))].sort();
          const pick = (k: string) => ps.map((p) => n(data.series.find((s) => s.currency === c && s.period === p)?.[k]));
          return <Section key={c} title={t(`Money over time · ${c}`, `الفلوس على مدار الوقت · ${c}`)}>
            <BarChart money labels={ps.map((p) => fmt.fdate(p))} series={[{ name: T.w('rent_paid'), color: C.sage, values: pick('rent_paid') }, { name: T.w('commission_collected'), color: C.saff, values: pick('commission_collected') }]} />
          </Section>;
        })}
      </>;
    }
    case 'maintenance':
      return <>
        <div className="stats">
          <StatCard icon="wrench" tone="t-cedar" value={num(n(tot.created))} label={t('Requests in range', 'طلبات في الفترة')} />
          <StatCard icon="clock" tone="t-saff" value={num(n(tot.open_now))} label={t('Open now', 'مفتوحة دلوقتي')} />
          <StatCard icon="check" tone="t-succ" value={data.avg_resolution_hours == null ? '—' : t(`${num(n(data.avg_resolution_hours))} h`, `${num(n(data.avg_resolution_hours))} ساعة`)} label={t('Avg. time to resolve', 'متوسط وقت الحل')} />
        </div>
        <div className="ogrid">
          {chart(t('Created and resolved', 'اتعملت واتحلّت'), <BarChart labels={labels} series={seriesOf(['created', 'resolved'])} />)}
          <Section title={t('By status', 'حسب الحالة')}><HBars items={bars(data.by_status)} /></Section>
          <Section title={t('By category', 'حسب النوع')}><HBars items={bars(data.by_category)} color={C.saff} /></Section>
        </div>
      </>;
    default:
      return null;
  }
}

function MyExports() {
  const { t, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const T = useText();
  const live = useLive<ApiExport>(myExports);
  const pending = live.rows.some((x) => x.status === 'queued' || x.status === 'processing');
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => { void live.reload(); }, 4000);
    return () => clearInterval(id);
  }, [pending, live.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const size = (b: number | null) => (b == null ? '—' : b < 1024 ? `${num(b)} B` : b < 1048576 ? `${num(Math.round(b / 1024))} KB` : `${num(Math.round(b / 104857.6) / 10)} MB`);
  const download = (x: ApiExport) => downloadPrivateFile(exportDownloadPath(x.id), `makanza-${x.report}-${x.id}.${x.format}`)
    .catch((e) => toastMsg(apiErrText(e, t('Could not download the export', 'معرفناش ننزّل التصدير')), 'alert'));
  const rows = useMemo(() => live.rows, [live.rows]);
  return <>
    <h2 className="h-sec">{t('My exports', 'تصديراتي')}</h2>
    <p className="muted-s" style={{ marginTop: -8, marginBottom: 12 }}>{t('Files are kept for a limited time (retention setting), then removed.', 'الملفات بتفضل فترة محدودة (حسب إعداد الاحتفاظ) وبعدين بتتمسح.')}</p>
    <LiveState live={live}>
      <DataTable<ApiExport>
        id="my-exports" rows={rows} rowKey={(x) => String(x.id)} exportName="exports"
        search={(x) => `${x.id} ${x.report} ${x.format}`} placeholder={t('Search exports…', 'دوّر في التصديرات…')}
        columns={[
          { key: 'r', header: t('Report', 'التقرير'), render: (x) => <span><b>{T.report[x.report]}</b><small className="muted-s" style={{ display: 'block' }}>{x.format.toUpperCase()}{x.filters?.from ? ` · ${String(x.filters.from)} → ${String(x.filters.to)}` : ''}</small></span>, sortValue: (x) => x.report, csv: (x) => x.report },
          { key: 'by', header: t('By', 'طلبه'), render: (x) => x.requested_by?.name ?? '—', csv: (x) => x.requested_by?.name ?? '' },
          { key: 'st', header: t('Status', 'الحالة'), render: (x) => <span><StatusPill map={EXPORT_API_ST} k={x.status} />{x.error && <small className="muted-s" style={{ display: 'block', color: 'var(--danger)' }}>{x.error}</small>}</span>, sortValue: (x) => x.status, csv: (x) => x.status },
          { key: 'sz', header: t('Size', 'الحجم'), render: (x) => <span className="num">{size(x.size_bytes)}{x.row_count ? ` · ${num(x.row_count)} ${t('rows', 'صف')}` : ''}</span>, sortValue: (x) => x.size_bytes ?? 0, csv: (x) => x.size_bytes ?? '' },
          { key: 'at', header: t('Requested', 'اتطلب'), render: (x) => <span className="muted-s">{fmt.fdate(day(x.created_at))}{x.expires_at ? <small style={{ display: 'block' }}>{t('until', 'لحد')} {fmt.fdate(day(x.expires_at))}</small> : null}</span>, sortValue: (x) => x.created_at, csv: (x) => x.created_at },
          { key: 'dl', header: '', render: (x) => (x.status === 'ready' ? <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); void download(x); }}><Icon name="download" size="sm" />{t('Download', 'نزّل')}</button> : null) },
        ]} />
    </LiveState>
  </>;
}
