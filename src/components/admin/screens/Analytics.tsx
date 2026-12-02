'use client';

/* ==========================================================
   Analytics & reports (design ROUTES.analytics in a-money.js): users, properties, rentals and
   (finance roles only) MAKANZA money. Charts follow the console period with auto granularity;
   every trend chart exports its series as CSV (logged as export_report).
   ========================================================== */
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { PageHead, StatCard } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { RENTAL_STATUS } from '@/lib/portal/labels';
import { PTYPE, PT_TONE } from '@/lib/admin/data';
import { TODAY, diffD } from '@/lib/admin/dates';
import { buckets, countIn, prevRange, sum, sumIn } from '@/lib/admin/api';
import type { PropType } from '@/lib/admin/types';
import { useAdmin } from '../AdminPortal';
import { BarChart, C, ChartCard, Donut, HBars, LineChart, type ChartSeries } from '../charts';
import { Delta, MockTag, PeriodBar, Section, Seg, useRangeText } from '../ui';
import { useExportLog } from '../money/common';

type AnTab = 'users' | 'properties' | 'rentals' | 'finance';
let lastTab: AnTab = 'users'; // design UI.anTab survives navigation

export function Analytics() {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, canFinance, fmt, range: rg } = useAdmin();
  const rangeText = useRangeText();
  const { chartExported } = useExportLog();
  const [tab, setTab] = useState<AnTab>(lastTab);
  const fin = canFinance();
  const cur: AnTab = tab === 'finance' && !fin ? 'users' : tab;
  const pick = (v: AnTab) => { lastTab = v; setTab(v); };

  const bs = buckets(i18n, rg), labels = bs.map(b => b.label), pr = prevRange(rg);
  const chart = (key: string, title: string, sub: string, series: ChartSeries[], body: ReactNode) => (
    <ChartCard className="span-2" title={title} sub={sub} exportName={key} exportData={{ labels, series }} today={TODAY} onExport={chartExported}>{body}</ChartCard>
  );
  const na = (text: string) => <div className="na"><Icon name="info" /><p>{text}</p></div>;

  let body: ReactNode;
  if (cur === 'users') {
    const s1: ChartSeries = { name: t('Students', 'طلاب'), color: C.cedar, values: bs.map(b => countIn(db.students, s => s.registeredAt, b)) };
    const s2: ChartSeries = { name: t('Owners', 'ملاك'), color: C.saff, values: bs.map(b => countIn(db.owners, o => o.registeredAt, b)) };
    const users = [...db.students, ...db.owners];
    const active30 = users.filter(u => diffD(u.lastActive.slice(0, 10), TODAY) <= 30).length, newU = sum(s1.values) + sum(s2.values);
    body = <>
      <div className="stats">
        <StatCard icon="users" tone="t-cedar" value={num(users.length)} label={t('Total users', 'إجمالي المستخدمين')} />
        <StatCard icon="plus" tone="t-saff" value={num(newU)} label={t('New users in period', 'مستخدمين جدد في الفترة')} hint={<Delta cur={newU} prev={countIn(users, u => u.registeredAt, pr)} />} />
        <StatCard icon="activity" tone="t-succ" value={num(active30)} label={t('Active in last 30 days', 'نشطين آخر ٣٠ يوم')} />
        <StatCard icon="pie" tone="t-terra" value={`${num(Math.round(db.students.length / (db.owners.length || 1)))} : 1`} label={t('Students per owner', 'طلاب لكل مالك')} />
      </div>
      <div className="ogrid">
        {chart('regs', t('Registration trend', 'اتجاه التسجيل'), rangeText(rg), [s1, s2], <BarChart labels={labels} series={[s1, s2]} stacked />)}
        <Section title={t('Students vs owners', 'طلاب مقابل ملاك')}>
          <Donut parts={[{ label: t('Students', 'طلاب'), v: db.students.length, color: C.cedar }, { label: t('Owners', 'ملاك'), v: db.owners.length, color: C.saff }]} sub={t('users', 'مستخدم')} />
        </Section>
        <Section title={t('Students by university', 'الطلاب حسب الجامعة')}>
          <HBars items={db.unis.map(u => ({ label: lt(u.name), v: db.students.filter(s => s.university === u.id).length, color: C.terra }))} />
        </Section>
        <Section title={t('Retention', 'الاحتفاظ')}>
          {na(t('Cohort retention needs login-history events, which the current data model doesn’t record. Shown once the backend tracks sessions.', 'الاحتفاظ محتاج سجل دخول، والنموذج الحالي مش بيسجّله. هيظهر لما السيرفر يتابع الجلسات.'))}
        </Section>
      </div>
    </>;
  } else if (cur === 'properties') {
    const P = db.properties;
    const s1: ChartSeries = { name: t('New listings', 'إعلانات جديدة'), color: C.terra, values: bs.map(b => countIn(P, x => x.createdAt, b)) };
    const beds = db.beds.filter(b => api.prop(b.propertyId)?.status === 'published');
    const live = P.filter(x => x.status === 'published').length, occ = beds.filter(b => b.status === 'occupied').length;
    body = <>
      <div className="stats">
        <StatCard icon="building" tone="t-cedar" value={num(P.length)} label={t('Total', 'الإجمالي')} />
        <StatCard icon="verified" tone="t-succ" value={num(live)} label={t('Approved', 'موافق عليها')} />
        <StatCard icon="clock" tone="t-saff" value={num(P.filter(x => x.status === 'pending').length)} label={t('Pending', 'مستنية')} />
        <StatCard icon="close" tone="t-terra" value={num(P.filter(x => x.status === 'rejected').length)} label={t('Rejected', 'مرفوضة')} />
      </div>
      <div className="stats">
        <StatCard icon="bed" tone="t-succ" value={num(beds.filter(b => b.status === 'available').length)} label={t('Available beds', 'سراير متاحة')} />
        <StatCard icon="home" tone="t-cedar" value={num(occ)} label={t('Occupied beds', 'سراير مشغولة')} />
        <StatCard icon="pie" tone="t-saff" value={fmt.pct(occ / (beds.length || 1))} label={t('Occupancy rate', 'نسبة الإشغال')} />
        <StatCard icon="inbox" tone="t-terra" value={num(Math.round(db.requests.length / (live || 1) * 10) / 10)} label={t('Requests per live listing', 'طلبات لكل إعلان نشط')} hint={t('Listing performance', 'أداء الإعلان')} />
      </div>
      <div className="ogrid">
        {chart('listings', t('New listings', 'إعلانات جديدة'), rangeText(rg), [s1], <BarChart labels={labels} series={[s1]} />)}
        <Section title={t('By category', 'حسب النوع')}>
          <Donut parts={(Object.keys(PTYPE) as PropType[]).map(k => ({ label: lt(PTYPE[k]), v: P.filter(x => x.type === k).length, color: PT_TONE[k] }))} sub={t('properties', 'عقار')} />
        </Section>
        <Section title={t('By location', 'حسب المنطقة')}>
          <HBars items={db.areas.map(a => ({ label: lt(a.name), v: P.filter(x => x.area === a.id).length }))} />
        </Section>
      </div>
    </>;
  } else if (cur === 'rentals') {
    const R = db.requests, inR = R.filter(r => api.inRange(r.at, rg));
    const vw = inR.filter(r => r.kind === 'viewing'), bk = inR.filter(r => r.kind === 'booking');
    const conv = bk.filter(r => db.rentals.some(x => x.requestId === r.id)).length;
    const live = db.rentals.filter(r => r.status !== 'cancelled');
    const s1: ChartSeries = { name: t('Viewing', 'معاينة'), color: C.saff, values: bs.map(b => countIn(R.filter(r => r.kind === 'viewing'), r => r.at, b)) };
    const s2: ChartSeries = { name: t('Booking', 'حجز'), color: C.terra, values: bs.map(b => countIn(R.filter(r => r.kind === 'booking'), r => r.at, b)) };
    const s3: ChartSeries = { name: t('Rental records', 'عقود إيجار'), color: C.cedar, values: bs.map(b => countIn(live, r => r.recordedAt, b)) };
    const fun: [string, number][] = [[t('Viewing requests', 'طلبات معاينة'), vw.length], [t('Booking requests', 'طلبات حجز'), bk.length], [t('Bookings accepted', 'حجوزات اتقبلت'), bk.filter(r => r.status === 'accepted').length], [t('Rental records created', 'عقود اتسجلت'), conv]];
    const tones = [C.saff, C.cedar, C.clay, C.terra];
    body = <>
      <div className="stats">
        <StatCard icon="inbox" tone="t-cedar" value={num(inR.length)} label={t('Requests in period', 'طلبات في الفترة')} hint={<Delta cur={inR.length} prev={R.filter(r => api.inRange(r.at, pr)).length} />} />
        <StatCard icon="doc" tone="t-succ" value={num(live.filter(r => api.inRange(r.recordedAt, rg)).length)} label={t('Rentals confirmed in period', 'إيجارات اتأكدت في الفترة')} />
        <StatCard icon="home" tone="t-saff" value={num(db.rentals.filter(r => r.status === 'active').length)} label={t('Active now', 'نشطة دلوقتي')} />
        <StatCard icon="close" tone="t-terra" value={num(db.rentals.filter(r => r.status === 'cancelled').length)} label={t('Cancelled (all time)', 'ملغية (كل الوقت)')} />
      </div>
      <div className="ogrid">
        {chart('reqs', t('Requests vs. rental records', 'الطلبات مقابل عقود الإيجار'), rangeText(rg), [s1, s2, s3], <LineChart labels={labels} series={[s1, s2, s3]} />)}
        <Section title={t('Booking → rental conversion', 'تحويل الحجز لإيجار')} sub={t('Requests sent in the period', 'طلبات اتبعتت في الفترة')}>
          <div className="funnel">
            {fun.map(([l, n], i) => (
              <div key={i} className="fn-r"><span>{l}</span><div className="fn-b"><i style={{ width: `${(n / (fun[0][1] || 1) * 100).toFixed(1)}%`, opacity: 1 - i * .18 }} /></div><b className="num">{num(n)}</b></div>
            ))}
          </div>
          <p className="muted-s" style={{ marginTop: 10 }}>{bk.length
            ? t(`${fmt.pct(conv / bk.length)} of booking requests became a rental record. Viewing requests are tracked separately and never convert directly.`, `${fmt.pct(conv / bk.length)} من طلبات الحجز بقت عقود. طلبات المعاينة بتتحسب لوحدها ومابتتحولش مباشرة.`)
            : t('Not enough data in this period.', 'مفيش بيانات كفاية في الفترة دي.')}</p>
        </Section>
        <Section title={t('Rental status', 'حالة الإيجارات')} sub={t('All rental records', 'كل عقود الإيجار')}>
          <Donut parts={Object.keys(RENTAL_STATUS).map((k, i) => ({ label: lt(RENTAL_STATUS[k].label), v: db.rentals.filter(r => r.status === k).length, color: tones[i] }))} sub={t('records', 'عقد')} />
        </Section>
      </div>
    </>;
  } else {
    // MAKANZA money only: revenue = collected commissions; rent is shown for context, never as revenue
    const col = db.commissions.filter(c => c.status === 'collected'), acc = db.commissions.filter(c => c.status !== 'void'), ct = api.commissionTotals();
    const s1: ChartSeries = { name: t('Revenue (collected)', 'الإيرادات (المحصّل)'), color: C.cedar, values: bs.map(b => sumIn(col, c => c.collectedAt, c => c.amount, b)) };
    const s2: ChartSeries = { name: t('Commissions earned', 'العمولات المستحقة'), color: C.saff, values: bs.map(b => sumIn(acc, c => c.accruedAt, c => c.amount, b)) };
    body = <>
      <div className="stats">
        <StatCard icon="coins" tone="t-cedar" value={money(sum(s1.values))} label={t('Revenue in period', 'الإيرادات في الفترة')} hint={<Delta cur={sum(s1.values)} prev={api.revenue(pr)} />} />
        <StatCard icon="percent" tone="t-saff" value={money(sum(s2.values))} label={t('Commissions earned in period', 'عمولات مستحقة في الفترة')} />
        <StatCard icon="check" tone="t-succ" value={money(ct.collected)} label={t('Collected (all time)', 'المحصّل (كل الوقت)')} />
        <StatCard icon="clock" tone="t-terra" value={money(ct.pending + ct.overdue)} label={t('Pending + overdue', 'مستحق + متأخر')} />
      </div>
      <div className="ogrid">
        {chart('fin', t('Financial trend', 'الاتجاه المالي'), t('MAKANZA money only', 'فلوس مكانزا بس'), [s1, s2], <BarChart labels={labels} series={[s1, s2]} money />)}
        <Section title={t('Refunds', 'الاسترداد')}>
          {na(t('MAKANZA doesn’t process payments, so there are no refunds to report.', 'مكانزا مش بتعالج مدفوعات، فمفيش استرداد يتعرض.'))}
        </Section>
        <Section title={t('Rent recorded (for context)', 'الإيجار المتسجّل (للمرجعية)')} sub={t('Student → owner · not revenue', 'طالب ← مالك · مش إيرادات')}>
          <div className="ctx-n"><b className="num">{money(sumIn(db.rentPayments, x => x.paidAt, x => x.amountPaid, rg))}</b><small>{t('recorded in period by owners', 'سجّلها الملاك في الفترة')}</small></div>
        </Section>
      </div>
    </>;
  }

  const tabs: [AnTab, string][] = [['users', t('Users', 'المستخدمين')], ['properties', t('Properties', 'العقارات')], ['rentals', t('Rentals', 'الإيجارات')], ...(fin ? [['finance', t('Financial', 'الماليات')] as [AnTab, string]] : [])];
  return <>
    <PageHead title={t('Analytics & reports', 'التحليلات والتقارير')} sub={t('Detailed performance across users, supply, rentals and money.', 'أداء تفصيلي للمستخدمين والعرض والإيجارات والفلوس.')} actions={<MockTag />} />
    <div className="row between wrap an-bar" style={{ ['--gap' as string]: '12px' }}>
      <Seg<AnTab> value={cur} onChange={pick} items={tabs} label={t('Report', 'التقرير')} />
    </div>
    <PeriodBar />
    {body}
  </>;
}
