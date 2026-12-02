'use client';

/* Rent-payments and commissions tables (design rentTable() / comTable() in a-money.js) + the revenue
   analytics card (design revenueCard()/revenueSeries()/revBreakdown() from a-overview.js). */
import { useState } from 'react';
import { StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { PAYMENT_METHOD, PAYMENT_STATUS } from '@/lib/portal/labels';
import { COM_ST } from '@/lib/admin/labels';
import { PTYPE, PT_TONE } from '@/lib/admin/data';
import { START, TODAY, diffD } from '@/lib/admin/dates';
import { buckets, sum, sumIn } from '@/lib/admin/api';
import type { Commission, CommissionStatus, Gran, RentPayment } from '@/lib/admin/types';
import { useAdmin } from '../AdminPortal';
import { DataTable, type DataTableTab } from '../DataTable';
import { C, HBars, LineChart, type ChartSeries, type HBarItem } from '../charts';
import { Section, Seg, useRangeText } from '../ui';
import { RentalLink, useExportLog, useMoneyFilters } from './common';

export function RentTable({ onOpen, onRental }: { onOpen: (id: string) => void; onRental: (id: string) => void }) {
  const { t, lt, money } = useI18n();
  const { db, api, fmt } = useAdmin();
  const { areaFilter } = useMoneyFilters();
  const { tableExported } = useExportLog();
  const nm = (id: string, k: 'stu' | 'own') => (k === 'stu' ? api.stu(id) : api.own(id))?.name;
  return (
    <DataTable<RentPayment> id="rent" rows={db.rentPayments} rowKey={x => x.id} exportName="rent-payments" today={TODAY} onExport={tableExported}
      placeholder={t('Search ref, student, owner…', 'دوّر بالرقم أو الطالب أو المالك…')}
      search={x => `${x.ref} ${nm(x.studentId, 'stu')?.en} ${nm(x.studentId, 'stu')?.ar} ${nm(x.ownerId, 'own')?.en} ${nm(x.ownerId, 'own')?.ar} ${api.rental(x.rentalId)?.ref ?? ''}`}
      tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(PAYMENT_STATUS).map(([k, v]) => ({ value: k, label: lt(v.label), test: (x: RentPayment) => x.status === k }))]}
      filters={[
        { key: 'method', label: t('Any method', 'أي طريقة'), options: Object.entries(PAYMENT_METHOD).map(([k, v]) => [k, lt(v)]), test: (r, v) => r.method === v },
        areaFilter<RentPayment>(x => api.prop(x.propertyId)?.area),
      ]}
      dateFilter={{ label: t('Due', 'الاستحقاق'), get: x => x.due }}
      onRowClick={x => onOpen(x.id)}
      columns={[
        { key: 'ref', header: t('Record', 'السجل'), render: x => <div className="cell-sub"><b><code>{x.ref}</code></b><small>{fmt.fmonth(x.period)}</small></div>, sortValue: x => x.ref, csv: x => `${x.ref} ${x.period}` },
        { key: 'stu', header: t('Student → owner', 'الطالب ← المالك'), render: x => <div className="cell-sub"><b>{lt(nm(x.studentId, 'stu'))}</b><small>→ {lt(nm(x.ownerId, 'own'))}</small></div>, sortValue: x => lt(nm(x.studentId, 'stu')), csv: x => `${lt(nm(x.studentId, 'stu'))} → ${lt(nm(x.ownerId, 'own'))}` },
        { key: 'rental', header: t('Rental', 'الإيجار'), render: x => <RentalLink id={x.rentalId} onOpen={onRental} />, sortValue: x => x.rentalId, csv: x => api.rental(x.rentalId)?.ref ?? '' },
        { key: 'amt', header: t('Paid / due', 'المدفوع / المستحق'), render: x => <span className="num"><b>{money(x.amountPaid)}</b> <small className="muted-s">/ {money(x.amountDue)}</small></span>, sortValue: x => x.amountPaid, csv: x => `${x.amountPaid}/${x.amountDue}` },
        { key: 'date', header: t('Paid on', 'اتدفع'), render: x => x.paidAt ? fmt.fdate(x.paidAt) : <span className="muted-s">{t('Due', 'مستحق')} {fmt.fdate(x.due)}</span>, sortValue: x => x.paidAt || x.due, csv: x => x.paidAt || '' },
        { key: 'method', header: t('Method', 'الطريقة'), render: x => x.method ? lt(PAYMENT_METHOD[x.method]) : '—', sortValue: x => x.method || '', csv: x => x.method ? lt(PAYMENT_METHOD[x.method]) : '' },
        { key: 'status', header: t('Status', 'الحالة'), render: x => <StatusPill map={PAYMENT_STATUS} k={x.status} />, sortValue: x => x.status, csv: x => lt(PAYMENT_STATUS[x.status]?.label) },
      ]} />
  );
}

export function ComTable({ tab, onOpen, onRental }: { tab?: string; onOpen: (id: string) => void; onRental: (id: string) => void }) {
  const { t, lt, num, money } = useI18n();
  const { db, api, fmt } = useAdmin();
  const { areaFilter, typeFilter } = useMoneyFilters();
  const { tableExported } = useExportLog();
  const own = (c: Commission) => api.own(c.ownerId)?.name;
  const anyWaived = db.commissions.some(c => c.status === 'waived');
  const tabs: DataTableTab<Commission>[] = [
    { value: 'all', label: t('All', 'الكل'), test: () => true },
    { value: 'open', label: t('Open (pending + overdue)', 'مفتوحة (مستحقة + متأخرة)'), test: c => c.status === 'pending' || c.status === 'overdue' },
    ...(Object.entries(COM_ST) as [CommissionStatus, (typeof COM_ST)[CommissionStatus]][]).filter(([k]) => k !== 'waived' || anyWaived).map(([k, v]) => ({ value: k, label: lt(v.label), test: (c: Commission) => c.status === k })),
  ];
  return (
    <DataTable<Commission> id="coms" rows={db.commissions} rowKey={c => c.id} exportName="commissions" today={TODAY} onExport={tableExported} tab={tab}
      placeholder={t('Search commission ref, owner or rental…', 'دوّر برقم العمولة أو المالك أو الإيجار…')}
      search={c => `${c.ref} ${own(c)?.en} ${own(c)?.ar} ${api.rental(c.rentalId)?.ref ?? ''}`}
      tabs={tabs}
      filters={[areaFilter<Commission>(c => api.prop(c.propertyId)?.area), typeFilter<Commission>(c => api.prop(c.propertyId)?.type)]}
      dateFilter={{ label: t('Earned', 'استُحقت'), get: c => c.accruedAt }}
      onRowClick={c => onOpen(c.id)}
      columns={[
        { key: 'ref', header: t('Commission', 'العمولة'), render: c => <code>{c.ref}</code>, sortValue: c => c.ref },
        { key: 'rental', header: t('Rental contract', 'عقد الإيجار'), render: c => <div className="cell-sub"><RentalLink id={c.rentalId} onOpen={onRental} /><small>{lt(api.prop(c.propertyId)?.name)}</small></div>, sortValue: c => c.rentalId, csv: c => api.rental(c.rentalId)?.ref ?? '' },
        { key: 'owner', header: t('Owed by', 'على المالك'), render: c => lt(own(c)), sortValue: c => lt(own(c)) },
        { key: 'amt', header: t('Amount', 'المبلغ'), render: c => <><b className="num">{money(c.amount)}</b><small className="muted-s" style={{ display: 'block' }}>{fmt.pct(c.rate)} × {money(c.base)}</small></>, sortValue: c => c.amount, csv: c => c.amount },
        { key: 'due', header: t('Due', 'الاستحقاق'), render: c => <>{fmt.fdate(c.due)}{c.status === 'overdue' && <small style={{ display: 'block', color: 'var(--rust)' }}>{num(diffD(c.due, TODAY))} {t('days late', 'يوم تأخير')}</small>}</>, sortValue: c => c.due, csv: c => c.due },
        { key: 'col', header: t('Collected', 'اتحصّلت'), render: c => c.collectedAt ? fmt.fdate(c.collectedAt) : <span className="muted-s">—</span>, sortValue: c => c.collectedAt || '', csv: c => c.collectedAt || '' },
        { key: 'status', header: t('Status', 'الحالة'), render: c => <StatusPill map={COM_ST} k={c.status} />, sortValue: c => c.status, csv: c => lt(COM_ST[c.status]?.label) },
      ]} />
  );
}

type RevGran = 'auto' | 'month' | 'quarter' | 'year';
type RevBreak = 'area' | 'uni' | 'type';

/** Revenue analytics card: collected vs earned commissions + where revenue comes from (MAKANZA money only). */
export function RevenueCard() {
  const i18n = useI18n();
  const { t, lt, money } = i18n;
  const { db, api, fmt, range } = useAdmin();
  const rangeText = useRangeText();
  const [gran, setGran] = useState<RevGran>('auto');
  const [brk, setBrk] = useState<RevBreak>('area');

  const rg = gran === 'auto' ? range : { from: START, to: TODAY };
  const bs = buckets(i18n, rg, gran === 'auto' ? undefined : gran as Gran);
  const col = db.commissions.filter(c => c.status === 'collected'), acc = db.commissions.filter(c => c.status !== 'void');
  const labels = bs.map(b => b.label);
  const series: ChartSeries[] = [
    { name: t('Revenue (collected commissions)', 'الإيرادات (عمولات محصّلة)'), color: C.cedar, area: true, values: bs.map(b => sumIn(col, c => c.collectedAt, c => c.amount, b)) },
    { name: t('Commissions earned', 'العمولات المستحقة'), color: C.saff, dash: true, values: bs.map(b => sumIn(acc, c => c.accruedAt, c => c.amount, b)) },
  ];
  const tot = sum(series[0].values), earned = sum(series[1].values);

  const inRg = col.filter(c => api.inRange(c.collectedAt, rg));
  const by = (f: (c: Commission) => string | undefined) => { const o: Record<string, number> = {}; inRg.forEach(c => { const k = f(c) ?? ''; o[k] = (o[k] || 0) + c.amount; }); return o; };
  let items: HBarItem[];
  if (brk === 'area') { const o = by(c => api.prop(c.propertyId)?.area); items = db.areas.map(a => ({ label: lt(a.name), v: o[a.id] || 0 })); }
  else if (brk === 'uni') { const o = by(c => api.prop(c.propertyId)?.university); items = db.unis.map(u => ({ label: lt(u.name), v: o[u.id] || 0, color: C.terra })); }
  else { const o = by(c => api.prop(c.propertyId)?.type); items = (Object.keys(PTYPE) as (keyof typeof PTYPE)[]).map(k => ({ label: lt(PTYPE[k]), v: o[k] || 0, color: PT_TONE[k] })); }
  items.sort((a, b) => b.v - a.v);

  return (
    <Section className="span-2" title={t('Revenue analytics', 'تحليل الإيرادات')}
      sub={t('MAKANZA’s own money only — collected platform commissions vs. commissions earned on new rental records.', 'فلوس مكانزا بس — العمولات المحصّلة مقابل العمولات المستحقة على عقود جديدة.')}
      actions={<Seg<RevGran> value={gran} onChange={setGran} label={t('Granularity', 'التقسيم')} items={[['auto', t('By period', 'حسب الفترة')], ['month', t('Monthly', 'شهري')], ['quarter', t('Quarterly', 'ربع سنوي')], ['year', t('Annual', 'سنوي')]]} />}>
      <div className="rv-top">
        <div><small>{t('Collected', 'المحصّل')} · {rangeText(rg)}</small><b className="num">{money(tot)}</b></div>
        <div><small>{t('Earned (accrued)', 'المستحق')}</small><b className="num" style={{ color: '#9a6312' }}>{money(earned)}</b></div>
        <div><small>{t('Collection rate', 'نسبة التحصيل')}</small><b className="num">{earned ? fmt.pct(Math.min(1, tot / earned)) : '—'}</b></div>
      </div>
      <LineChart labels={labels} series={series} money h={250} />
      <div className="rv-break">
        <div className="row between wrap" style={{ ['--gap' as string]: '8px' }}>
          <h3 className="h-s">{t('Where the revenue comes from', 'الإيرادات جاية منين')}</h3>
          <Seg<RevBreak> value={brk} onChange={setBrk} label={t('Where the revenue comes from', 'الإيرادات جاية منين')} items={[['area', t('Location', 'المنطقة')], ['uni', t('University', 'الجامعة')], ['type', t('Rental type', 'نوع الإيجار')]]} />
        </div>
        <HBars items={items} money />
      </div>
    </Section>
  );
}
