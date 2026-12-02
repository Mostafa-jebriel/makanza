'use client';

/* Founder overview cards (design a-overview.js: kpiRow, feed, revenueCard, growthCard,
   rentalActivity, pendingActions, listings health, geoCard) + the suspicious-activity drawer (a-main.js showFlags). */
import Link from 'next/link';
import { useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { L } from '@/lib/i18n';
import { PTYPE, PT_TONE } from '@/lib/admin/data';
import { PROP_ST, SEV } from '@/lib/admin/labels';
import { START, TODAY, addD, diffD } from '@/lib/admin/dates';
import { buckets, countIn } from '@/lib/admin/api';
import type { PropStatus } from '@/lib/admin/types';
import { Icon } from '@/components/Icon';
import { Avatar, Overlay, Pill, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { Delta, Section, Seg, useRangeText } from '../ui';
import { BarChart, C, Donut, HBars, LineChart, Sparkline, shortNum } from '../charts';
import {
  geoData, overviewPrefs, revBreakdown, revenueSeries,
  type FeedEvent, type FeedT, type GeoM, type Growth, type Kpi, type OverviewPrefs, type RaTab, type RevBreak, type RevGran,
} from './data';

/** Session-persistent view toggle (design keeps these in the global UI object). */
export function usePref<K extends keyof OverviewPrefs>(k: K): [OverviewPrefs[K], (v: OverviewPrefs[K]) => void] {
  const [v, setV] = useState(overviewPrefs[k]);
  return [v, (n) => { overviewPrefs[k] = n; setV(n); }];
}

/* ---------- KPI groups ---------- */
function KpiRow({ k }: { k: Kpi }) {
  const { t, num, isAr } = useI18n();
  const { p } = useAdmin();
  const flowTxt = k.flow === null || k.stateCmp ? null : <small className="kp-f">{k.isMoney ? '+' + shortNum(k.flow, isAr) : '+' + num(k.flow)} {t('in period', 'في الفترة')}</small>;
  return (
    <Link className={`kp ${k.alert ? 'is-alert' : ''}`} href={p(k.href)} data-k={k.id}>
      <span className="kp-ic"><Icon name={k.icon} /></span>
      <span className="kp-m"><span className="kp-l">{k.label}</span><b className="kp-v num">{k.value}</b>{flowTxt}{k.hint && <small className="kp-h">{k.hint}</small>}</span>
      <span className="kp-r">{k.prev !== null && k.flow !== null && <Delta cur={k.flow} prev={k.prev} />}{k.spark && <Sparkline values={k.spark} color={k.alert ? C.terra : C.cedar} />}</span>
    </Link>
  );
}
export function KpiGroup({ title, icon, list }: { title: string; icon: 'users' | 'building' | 'inbox' | 'coins'; list: Kpi[] }) {
  return <section className="c kg"><div className="kg-h"><Icon name={icon} size="sm" /><span>{title}</span></div>{list.map(k => <KpiRow key={k.id} k={k} />)}</section>;
}

/* ---------- live activity feed ---------- */
export function FeedCard({ feed }: { feed: FeedEvent[] }) {
  const { t } = useI18n();
  const { p, fmt } = useAdmin();
  const [cur, setCur] = usePref('feed');
  const types: [FeedT, string][] = [['all', t('All', 'الكل')], ['student', t('Students', 'طلاب')], ['owner', t('Owners', 'ملاك')], ['property', t('Listings', 'إعلانات')], ['request', t('Requests', 'طلبات')], ['rental', t('Rentals', 'إيجارات')], ['payment', t('Payments', 'مدفوعات')], ['maintenance', t('Maintenance', 'صيانة')], ['ticket', t('Support', 'دعم')]];
  const list = feed.filter(e => cur === 'all' || e.t === cur).slice(0, 9);
  return (
    <Section title={t('Recent activity', 'آخر نشاط')} sub={t('Live-style feed from platform records', 'متابعة لحظية من سجلات المنصة')} actions={<span className="live-dot">{t('Live', 'لايف')}</span>}>
      <div className="chips-f" role="group" aria-label={t('Filter activity', 'فلتر النشاط')}>
        {types.map(([v, l]) => <button key={v} type="button" className={cur === v ? 'is-on' : ''} aria-pressed={cur === v} onClick={() => setCur(v)}>{l}</button>)}
      </div>
      <div id="feedBox" aria-live="polite">
        <div className="afeed">
          {list.length ? list.map((e, k) => (
            <Link key={k} className="af-i" href={p(e.href)}>
              <span className={`feed-ic ${e.tone}`}><Icon name={e.icon} /></span>
              <span className="af-t"><b>{e.text}</b><small>{fmt.rel(e.at)} · {fmt.fdate(e.at.slice(0, 10), { day: 'numeric', month: 'short' })}</small></span>
              {'map' in e.st ? <StatusPill map={e.st.map} k={e.st.k} /> : <Pill tone={e.st.tone}>{e.st.label}</Pill>}
            </Link>
          )) : <p className="muted-s">{t('No activity.', 'مفيش نشاط.')}</p>}
        </div>
      </div>
    </Section>
  );
}

/* ---------- needs your attention ---------- */
export function PendingActions({ onFlags }: { onFlags: () => void }) {
  const { t, num } = useI18n();
  const { db, p } = useAdmin();
  const pend = db.properties.filter(x => x.status === 'pending'), ow = db.owners.filter(o => o.status === 'pending'), rep = db.reports.filter(r => r.status === 'open' && r.target.startsWith('stu'));
  const tk = db.tickets.filter(x => x.status !== 'resolved'), mt = db.maintenance.filter(m => m.escalated && m.status !== 'resolved' && m.status !== 'rejected'), fl = db.flags.filter(f => f.status === 'open');
  const adminQ = db.reviews.filter(r => r.status === 'reported' || r.status === 'pending').length + db.commissions.filter(c => c.status === 'overdue').length;
  const oldest = pend.length ? Math.max(...pend.map(x => diffD(x.createdAt, TODAY))) : 0;
  const items: [Parameters<typeof Icon>[0]['name'], string, string, number, string, string][] = [
    ['building', 't-terra', t('Properties waiting for approval', 'عقارات مستنية موافقة'), pend.length, pend.length ? t(`Oldest: ${num(oldest)} days`, `الأقدم: ${num(oldest)} يوم`) : '', 'properties?tab=pending'],
    ['userCheck', 't-saff', t('Owner accounts awaiting verification', 'حسابات ملاك مستنية توثيق'), ow.length, t(`${num(ow.filter(o => o.docs !== 'complete').length)} missing documents`, `${num(ow.filter(o => o.docs !== 'complete').length)} ناقصهم مستندات`), 'owners?tab=pending'],
    ['flag', 't-terra', t('Student reports', 'بلاغات على طلاب'), rep.length, t('Filed by owners', 'من الملاك'), 'users?tab=reported'],
    ['lifebuoy', 't-terra', t('Unresolved complaints', 'شكاوى مفتوحة'), tk.length, t(`${num(tk.filter(x => x.status === 'escalated').length)} escalated`, `${num(tk.filter(x => x.status === 'escalated').length)} مصعّدة`), 'complaints'],
    ['wrench', 't-saff', t('Escalated maintenance', 'صيانة مصعّدة'), mt.length, t('Urgent or open > 10 days', 'عاجلة أو مفتوحة أكتر من ١٠ أيام'), 'maintenance?tab=escalated'],
    ['shield', 't-terra', t('Suspicious activity', 'نشاط مشبوه'), fl.length, t(`${num(fl.filter(f => f.severity === 'high').length)} high severity`, `${num(fl.filter(f => f.severity === 'high').length)} خطورة عالية`), 'flags'],
    ['inbox', 't-cedar', t('Other admin actions', 'إجراءات أدمن تانية'), adminQ, t('Reviews to moderate · overdue commissions', 'تقييمات للمراجعة · عمولات متأخرة'), 'reviews'],
  ];
  return (
    <Section title={t('Needs your attention', 'محتاج انتباهك')} sub={t('Everything waiting on an admin decision.', 'كل حاجة مستنية قرار من الأدمن.')}>
      <div className="pa">
        {items.map(([ic, tone, l, n, h, href]) => {
          const inner = <><span className={`feed-ic ${tone}`}><Icon name={ic} /></span><span className="pa-t"><b>{l}</b><small>{h}</small></span><b className="pa-n num">{num(n)}</b><Icon name="chevR" size="sm" /></>;
          return href === 'flags'
            ? <a key={href} className={`pa-i ${n ? '' : 'is-zero'}`} href={`${p()}?flags=1`} onClick={(e: MouseEvent) => { e.preventDefault(); onFlags(); }}>{inner}</a>
            : <Link key={href} className={`pa-i ${n ? '' : 'is-zero'}`} href={p(href)}>{inner}</Link>;
        })}
      </div>
    </Section>
  );
}

/* ---------- revenue analytics ---------- */
export function RevenueCard() {
  const i = useI18n();
  const { t, money } = i;
  const { db, api, range, fmt } = useAdmin();
  const rangeText = useRangeText();
  const [gran, setGran] = usePref('revGran');
  const [brk, setBrk] = usePref('revBreak');
  const s = revenueSeries(db, i, gran, range), tot = api.sum(s.series[0].values), earned = api.sum(s.series[1].values);
  return (
    <Section className="span-2" title={t('Revenue analytics', 'تحليل الإيرادات')} sub={t('MAKANZA’s own money only — collected platform commissions vs. commissions earned on new rental records.', 'فلوس مكانزا بس — العمولات المحصّلة مقابل العمولات المستحقة على عقود جديدة.')}
      actions={<Seg<RevGran> value={gran} onChange={setGran} label={t('Granularity', 'التقسيم')} items={[['auto', t('By period', 'حسب الفترة')], ['month', t('Monthly', 'شهري')], ['quarter', t('Quarterly', 'ربع سنوي')], ['year', t('Annual', 'سنوي')]]} />}>
      <div className="rv-top">
        <div><small>{t('Collected', 'المحصّل')} · {rangeText(s.rg)}</small><b className="num">{money(tot)}</b></div>
        <div><small>{t('Earned (accrued)', 'المستحق')}</small><b className="num" style={{ color: '#9a6312' }}>{money(earned)}</b></div>
        <div><small>{t('Collection rate', 'نسبة التحصيل')}</small><b className="num">{earned ? fmt.pct(Math.min(1, tot / earned)) : '—'}</b></div>
      </div>
      <LineChart labels={s.labels} series={s.series} money h={250} />
      <div className="rv-break">
        <div className="row between wrap" style={{ '--gap': '8px' } as CSSProperties}>
          <h3 className="h-s">{t('Where the revenue comes from', 'الإيرادات جاية منين')}</h3>
          <Seg<RevBreak> value={brk} onChange={setBrk} label={t('Breakdown', 'التقسيم')} items={[['area', t('Location', 'المنطقة')], ['uni', t('University', 'الجامعة')], ['type', t('Rental type', 'نوع الإيجار')]]} />
        </div>
        <HBars items={revBreakdown(db, api, i, brk, s.rg)} money />
      </div>
    </Section>
  );
}

/* ---------- platform growth ---------- */
export function GrowthCard() {
  const i = useI18n();
  const { t } = i;
  const { db, api, range, ui } = useAdmin();
  const rangeText = useRangeText();
  const [g, setG] = usePref('growth');
  const rg = ui.period === 'today' || ui.period === '7d' ? { from: addD(TODAY, -29), to: TODAY } : range, bs = buckets(i, rg);
  const labels = bs.map(b => b.label);
  let chart: ReactNode;
  if (g === 'people') chart = <BarChart h={230} labels={labels} series={[{ name: t('New students', 'طلاب جدد'), color: C.cedar, values: bs.map(b => countIn(db.students, s => s.registeredAt, b)) }, { name: t('New owners', 'ملاك جدد'), color: C.saff, values: bs.map(b => countIn(db.owners, o => o.registeredAt, b)) }]} />;
  else if (g === 'listings') chart = <BarChart h={230} labels={labels} series={[{ name: t('New listings', 'إعلانات جديدة'), color: C.terra, values: bs.map(b => countIn(db.properties, x => x.createdAt, b)) }]} />;
  else if (g === 'funnel') chart = <LineChart h={230} labels={labels} series={[{ name: t('New requests', 'طلبات جديدة'), color: C.saff, values: bs.map(b => countIn(db.requests, r => r.at, b)) }, { name: t('New confirmed rentals', 'إيجارات مؤكدة جديدة'), color: C.cedar, area: true, values: bs.map(b => countIn(db.rentals.filter(r => r.status !== 'cancelled'), r => r.recordedAt, b)) }]} />;
  else { const all = buckets(i, { from: START, to: TODAY }, 'month'); chart = <LineChart h={230} labels={all.map(b => b.label)} series={[{ name: t('Total users', 'إجمالي المستخدمين'), color: C.cedar, area: true, values: all.map(b => api.countAt('users', b.to)) }, { name: t('Total listings', 'إجمالي الإعلانات'), color: C.terra, values: all.map(b => api.countAt('properties', b.to)) }]} />; }
  return (
    <Section title={t('Platform growth', 'نمو المنصة')} sub={g === 'cumulative' ? t('Cumulative, all time', 'تراكمي، كل الوقت') : rangeText(rg)}
      actions={<Seg<Growth> value={g} onChange={setG} label={t('Growth view', 'عرض النمو')} items={[['people', t('Registrations', 'التسجيلات')], ['listings', t('Listings', 'الإعلانات')], ['funnel', t('Requests → rentals', 'طلبات ← إيجارات')], ['cumulative', t('Cumulative', 'تراكمي')]]} />}>
      {chart}
    </Section>
  );
}

/* ---------- listings health ---------- */
export function ListingsHealth() {
  const { t, lt, num } = useI18n();
  const { db, api, fmt } = useAdmin();
  const occ = db.beds.filter(b => api.prop(b.propertyId)?.status === 'published'), n = occ.length || 1;
  const o = occ.filter(b => b.status === 'occupied').length, r = occ.filter(b => b.status === 'reserved').length, a = occ.filter(b => b.status === 'available').length;
  const tones = [C.cedar, C.saff, C.terra, C.clay];
  return (
    <Section title={t('Listings health', 'صحة الإعلانات')} sub={t('Approval status and bed occupancy', 'حالة الموافقة وإشغال السراير')}>
      <Donut size={150} sub={t('properties', 'عقار')} parts={(Object.keys(PROP_ST) as PropStatus[]).map((k, i) => ({ label: lt(PROP_ST[k].label), v: db.properties.filter(x => x.status === k).length, color: tones[i] }))} />
      <div className="occ-bar">
        <div className="row between"><small>{t('Bed occupancy on live listings', 'إشغال السراير في الإعلانات النشطة')}</small><b className="num">{fmt.pct(o / n)}</b></div>
        <div className="ob"><i style={{ width: `${o / n * 100}%`, background: C.cedar }} /><i style={{ width: `${r / n * 100}%`, background: C.saff }} /></div>
        <small className="muted-s">{num(o)} {t('occupied', 'مشغول')} · {num(r)} {t('reserved (upcoming)', 'محجوز (قادم)')} · {num(a)} {t('available', 'متاح')}</small>
      </div>
    </Section>
  );
}

/* ---------- rental activity ---------- */
export function RentalActivity() {
  const i = useI18n();
  const { t, lt, num } = i;
  const { db, api, p, fmt } = useAdmin();
  const [tab, setTab] = usePref('raTab');
  const up = db.rentals.filter(r => r.status === 'upcoming').sort((a, b) => a.start.localeCompare(b.start));
  const end = db.rentals.filter(r => r.status === 'active' && diffD(TODAY, r.end) <= 75).sort((a, b) => a.end.localeCompare(b.end));
  const done = db.rentals.filter(r => r.status === 'completed').sort((a, b) => b.end.localeCompare(a.end));
  const pc = api.pendingConfirmations().sort((a, b) => a.at.localeCompare(b.at));
  const tabs: [RaTab, string, number][] = [['upcoming', t('Upcoming starts', 'بدايات قريبة'), up.length], ['ending', t('Ending soon', 'بتخلص قريب'), end.length], ['done', t('Recently completed', 'خلصت مؤخراً'), done.length], ['pc', t('Pending confirmation', 'مستنية تأكيد'), pc.length]];
  const who = (sid: string, pid: string) => ({ s: api.stu(sid), pr: api.prop(pid) });
  const row = (r: (typeof db.rentals)[number], right: ReactNode) => {
    const { s, pr } = who(r.studentId, r.propertyId);
    return <Link key={r.id} className="ra-i" href={p(`rentals?open=${r.id}`)}><Avatar initials={s?.initials ?? '?'} size={34} i={1} /><span><b>{lt(s?.name)}</b><small>{lt(pr?.name)} · {api.unitText(i, r)}</small></span>{right}</Link>;
  };
  const dm = { day: 'numeric', month: 'short' } as const;
  const list = tab === 'upcoming' ? up.slice(0, 6).map(r => row(r, <span className="ra-d">{fmt.fdate(r.start, dm)}<small>{t('in', 'بعد')} {num(diffD(TODAY, r.start))} {t('d', 'يوم')}</small></span>))
    : tab === 'ending' ? end.slice(0, 6).map(r => row(r, <span className="ra-d">{fmt.fdate(r.end, dm)}<small>{num(diffD(TODAY, r.end))} {t('days left', 'يوم فاضل')}</small></span>))
    : tab === 'done' ? done.slice(0, 6).map(r => row(r, <span className="ra-d">{fmt.fdate(r.end, { day: 'numeric', month: 'short', year: '2-digit' })}</span>))
    : pc.slice(0, 6).map(q => { const { s, pr } = who(q.studentId, q.propertyId); return <Link key={q.id} className="ra-i" href={p(`requests?open=${q.id}`)}><Avatar initials={s?.initials ?? '?'} size={34} i={2} /><span><b>{lt(s?.name)}</b><small>{lt(pr?.name)} · {t('accepted', 'اتقبل')} {fmt.rel(q.at)}</small></span><Pill tone="warning">{t('No rental record', 'مفيش عقد')}</Pill></Link>; });
  const byType = (Object.keys(PTYPE) as (keyof typeof PTYPE)[]).map(k => ({ label: lt(PTYPE[k]), v: db.rentals.filter(r => r.status !== 'cancelled' && api.prop(r.propertyId)?.type === k).length, color: PT_TONE[k] }));
  return (
    <Section className="span-2" title={t('Rental activity', 'نشاط الإيجارات')} sub={t('Counts rental records only — an accepted booking is not a rental until its record exists.', 'بيعدّ سجلات الإيجار بس — الحجز المقبول مش إيجار لحد ما يتسجّل عقده.')}
      actions={<Link href={p('rentals')} className="link">{t('All rentals', 'كل الإيجارات')}<Icon name="arrowR" size="xs" /></Link>}>
      <div className="ra">
        <div className="ra-dn"><h3 className="h-s">{t('By property type', 'حسب نوع العقار')}</h3><Donut parts={byType} size={150} sub={t('rental records', 'عقد إيجار')} /></div>
        <div className="ra-l">
          <div className="mini-tabs" role="tablist">
            {tabs.map(([v, l, n]) => <button key={v} type="button" role="tab" aria-selected={tab === v} className={tab === v ? 'is-on' : ''} onClick={() => setTab(v)}>{l}<i className="num">{num(n)}</i></button>)}
          </div>
          <div className="ra-list" role="tabpanel">{list.length ? list : <p className="muted-s" style={{ padding: '16px 0' }}>{t('Nothing here right now.', 'مفيش حاجة دلوقتي.')}</p>}</div>
        </div>
      </div>
    </Section>
  );
}

/* ---------- geography (schematic — positions approximate, values computed) ---------- */
interface GeoTip { title: string; rows: [string, string, string][]; x: number; y: number }
export function GeoCard() {
  const { t, lt, num, money, isAr } = useI18n();
  const { db, api } = useAdmin();
  const [m, setM] = usePref('geo');
  const [tip, setTip] = useState<GeoTip | null>(null);
  const [host, setHost] = useState<Element | null>(null);
  const d = geoData(db, api), max = Math.max(1, ...d.map(x => x[m])), isM = m === 'revenue';
  const short = (v: number) => shortNum(v, isAr);
  const tipFor = (x: (typeof d)[number]): Omit<GeoTip, 'x' | 'y'> => ({ title: lt(x.a.name), rows: [[t('Live properties', 'عقارات نشطة'), num(x.properties), C.cedar], [t('Students housed now', 'طلاب ساكنين دلوقتي'), num(x.students), C.saff], [t('Owners', 'ملاك'), num(x.owners), C.clay], [t('Rental records', 'عقود إيجار'), num(x.rentals), C.terra], [t('Revenue', 'الإيرادات'), money(x.revenue), C.cedar]] });
  const show = (x: (typeof d)[number], cx: number, cy: number, el: Element) => { if (!host) setHost(el.closest('.portal-a') ?? document.body); setTip({ ...tipFor(x), x: cx, y: cy }); };
  const cityName = (id: string) => lt(db.cities.find(c => c.id === id)?.name);
  return (
    <Section className="span-2" title={t('Geographic overview', 'نظرة جغرافية')} sub={t('Beni Suef service areas · schematic positions, values from platform records', 'مناطق الخدمة في بني سويف · أماكن توضيحية والأرقام من سجلات المنصة')}
      actions={<Seg<GeoM> value={m} onChange={setM} label={t('Map metric', 'مقياس الخريطة')} items={[['properties', t('Properties', 'عقارات')], ['students', t('Students', 'طلاب')], ['owners', t('Owners', 'ملاك')], ['rentals', t('Rentals', 'إيجارات')], ['revenue', t('Revenue', 'إيرادات')]]} />}>
      <div className="geo">
        <svg viewBox="0 0 100 70" className="geo-map" role="img" aria-label={t('Schematic map of Beni Suef service areas', 'خريطة توضيحية لمناطق الخدمة في بني سويف')}>
          <rect x="0" y="0" width="100" height="70" fill="#f6efe3" />
          <path d="M63 -2 C58 14 66 24 61 36 C56 48 64 58 60 72" fill="none" stroke="#bcd3d0" strokeWidth="5" strokeLinecap="round" />
          <path d="M63 -2 C58 14 66 24 61 36 C56 48 64 58 60 72" fill="none" stroke="#d9e7e5" strokeWidth="2.4" />
          <text x="64.5" y="66" className="geo-river">{t('Nile', 'النيل')}</text>
          <path d="M30 36 H80" stroke="#e4d6bf" strokeWidth=".8" strokeDasharray="1.6 1.4" />
          <path d="M80 36 L84 22" stroke="#e4d6bf" strokeWidth=".8" strokeDasharray="1.6 1.4" />
          {d.map(x => {
            const r = 2.5 + 6.5 * Math.sqrt(x[m] / max);
            const tp = tipFor(x);
            return (
              <g key={x.a.id} className="geo-pt" tabIndex={0} role="img" aria-label={`${tp.title}: ${tp.rows.map(rw => `${rw[0]} ${rw[1]}`).join(', ')}`}
                onPointerEnter={e => show(x, e.clientX, e.clientY, e.currentTarget)} onPointerMove={e => show(x, e.clientX, e.clientY, e.currentTarget)} onPointerLeave={() => setTip(null)}
                onFocus={e => { const b = e.currentTarget.getBoundingClientRect(); show(x, b.left + b.width / 2, b.top, e.currentTarget); }} onBlur={() => setTip(null)}
                onKeyDown={e => { if (e.key === 'Escape') setTip(null); }}>
                <circle cx={x.a.x} cy={x.a.y} r={r.toFixed(2)} fill={C.terra} fillOpacity=".22" stroke={C.terra} strokeWidth=".6" />
                <circle cx={x.a.x} cy={x.a.y} r="1.2" fill={C.cedar} />
                <text x={x.a.x} y={x.a.y + r + 4} textAnchor="middle" className="geo-l">{lt(x.a.name)}</text>
                <text x={x.a.x} y={x.a.y + .9} textAnchor="middle" className="geo-v" dy={-r - 1.6}>{isM ? short(x[m]) : num(x[m])}</text>
              </g>
            );
          })}
        </svg>
        <div className="geo-t tbl-wrap">
          <table className="tbl tbl-mini">
            <thead><tr><th>{t('Area', 'المنطقة')}</th><th>{t('Props', 'عقارات')}</th><th>{t('Students', 'طلاب')}</th><th>{t('Owners', 'ملاك')}</th><th>{t('Rentals', 'إيجارات')}</th><th>{t('Revenue', 'إيرادات')}</th></tr></thead>
            <tbody>
              {[...d].sort((a, b) => b[m] - a[m]).map(x => (
                <tr key={x.a.id}><td><b>{lt(x.a.name)}</b><small className="muted-s" style={{ display: 'block' }}>{cityName(x.a.city)}</small></td><td className="num">{num(x.properties)}</td><td className="num">{num(x.students)}</td><td className="num">{num(x.owners)}</td><td className="num">{num(x.rentals)}</td><td className="num">{short(x.revenue)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {tip && host && createPortal(
        <div className="ch-tip on" role="tooltip" style={{ transform: `translate(${Math.min(tip.x + 14, window.innerWidth - 220)}px,${Math.max(8, tip.y - 150)}px)` }}>
          <b>{tip.title}</b>
          {tip.rows.map((r, k) => <div key={k}><i style={{ background: r[2] }} /><span>{r[0]}</span><strong>{r[1]}</strong></div>)}
        </div>, host)}
    </Section>
  );
}

/* ---------- suspicious-activity drawer (a-main.js showFlags / flagResolve) ---------- */
export function FlagsDrawer({ onClose }: { onClose: () => void }) {
  const { t, lt } = useI18n();
  const { db, p, fmt, actions, toastMsg } = useAdmin();
  const resolve = (id: string) => {
    actions.mutate((d, { log }) => {
      const f = d.flags.find(x => x.id === id);
      if (!f) return;
      f.status = 'reviewed';
      log('review_flag', L('Reviewed suspicious-activity flag', 'راجع تنبيه نشاط مشبوه'), f.ref);
    });
    toastMsg(t('Flag marked as reviewed', 'التنبيه اتعلّم إنه اتراجع'));
  };
  const base = (ref: string) => (ref.startsWith('prop') ? 'properties' : ref.startsWith('own') ? 'owners' : 'students');
  return (
    <Overlay kind="drawer" onClose={onClose} title={t('Suspicious activity', 'نشاط مشبوه')} sub={t('Automatic signals from mock rules — review before acting.', 'إشارات أوتوماتيك من قواعد تجريبية — راجع قبل ما تتصرف.')}
      body={
        <div className="mini-list">
          {db.flags.map(f => (
            <div key={f.id} className={`flag-i ${f.status !== 'open' ? 'is-done' : ''}`}>
              <div className="row between"><StatusPill map={SEV} k={f.severity} /><small className="muted-s">{fmt.rel(f.at)}</small></div>
              <b>{lt(f.title)}</b>
              <small className="muted-s">{t('Record', 'السجل')}: <code>{f.ref}</code></small>
              <div className="row" style={{ '--gap': '8px', marginTop: 8 } as CSSProperties}>
                {f.status === 'open' ? <>
                  <Link className="btn btn-ghost btn-sm" href={p(`${base(f.ref)}/${f.ref}`)}>{t('Open record', 'افتح السجل')}</Link>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => resolve(f.id)}><Icon name="check" size="sm" />{t('Mark reviewed', 'اتراجع')}</button>
                </> : <Pill tone="success">{t('Reviewed', 'اتراجع')}</Pill>}
              </div>
            </div>
          ))}
        </div>
      } />
  );
}
