/* Founder overview — computations (design a-overview.js: activityFeed, kpis, revenueSeries,
   revBreakdown, geoData). Pure functions over the console DB; i18n only for labels. */
import type { I18n } from '@/lib/i18n';
import type { IconName } from '@/components/Icon';
import type { StatusDef } from '@/lib/portal/labels';
import { REQUEST_STATUS, RENTAL_STATUS, PAYMENT_STATUS, MAINT_STATUS } from '@/lib/portal/labels';
import { OWNER_ST, PROP_ST, TKT_ST } from '@/lib/admin/labels';
import { PTYPE, PT_TONE } from '@/lib/admin/data';
import { START, TODAY, addD, addM, diffD } from '@/lib/admin/dates';
import { buckets, countIn, prevRange, sumIn, type AdminApi } from '@/lib/admin/api';
import type { AdminDB, AreaRef, DateRange, Property } from '@/lib/admin/types';
import { C, type ChartSeries, type HBarItem } from '@/components/admin/charts';

/* ---------- view state (design UI.revGran … UI.geo — kept for the session like the design's UI object) ---------- */
export type RevGran = 'auto' | 'month' | 'quarter' | 'year';
export type RevBreak = 'area' | 'uni' | 'type';
export type Growth = 'people' | 'listings' | 'funnel' | 'cumulative';
export type RaTab = 'upcoming' | 'ending' | 'done' | 'pc';
export type FeedT = 'all' | 'student' | 'owner' | 'property' | 'request' | 'rental' | 'payment' | 'maintenance' | 'ticket';
export type GeoM = 'properties' | 'students' | 'owners' | 'rentals' | 'revenue';
export interface OverviewPrefs { revGran: RevGran; revBreak: RevBreak; growth: Growth; raTab: RaTab; feed: FeedT; geo: GeoM }
export const overviewPrefs: OverviewPrefs = { revGran: 'auto', revBreak: 'area', growth: 'people', raTab: 'upcoming', feed: 'all', geo: 'properties' };

/* Design sets reviewedAt = createdAt + ri(1,3) days (capped at TODAY) for every non-pending listing at load.
   The ported generator has no reviewedAt, so derive a stable 1–3 day offset from the id instead of Math.random. */
export const reviewedAtOf = (p: Property) => {
  if (p.status === 'pending') return null;
  if (p.reviewedAt) return p.reviewedAt;
  const n = 1 + ((parseInt(p.id.replace(/\D/g, ''), 10) || 0) % 3);
  const d = addD(p.createdAt, n);
  return d > TODAY ? TODAY : d;
};

/* ---------- activity feed ---------- */
export type FeedPill = { map: Record<string, StatusDef>; k: string } | { tone: string; label: string };
export interface FeedEvent { t: Exclude<FeedT, 'all'>; at: string; icon: IconName; tone: string; text: string; href: string; st: FeedPill }

export function activityFeed(db: AdminDB, api: AdminApi, i: I18n): FeedEvent[] {
  const { t, money } = i;
  const ev: FeedEvent[] = [];
  const pname = (id: string) => api.prop(id)?.name ?? { en: '', ar: '' };
  db.students.forEach(s => ev.push({ t: 'student', at: `${s.registeredAt}T10:15:00`, icon: 'cap', tone: 't-saff', text: t(`${s.name.en} registered as a student`, `${s.name.ar} سجّل كطالب`), href: `students/${s.id}`, st: { tone: 'info', label: t('New account', 'حساب جديد') } }));
  db.owners.forEach(o => ev.push({ t: 'owner', at: `${o.registeredAt}T13:40:00`, icon: 'key', tone: 't-cedar', text: t(`${o.name.en} registered as an owner`, `${o.name.ar} سجّل كمالك`), href: `owners/${o.id}`, st: { map: OWNER_ST, k: o.status } }));
  db.properties.forEach(p => {
    ev.push({ t: 'property', at: `${p.createdAt}T16:05:00`, icon: 'building', tone: 't-terra', text: t(`New listing submitted: ${p.name.en}`, `إعلان جديد اتقدّم: ${p.name.ar}`), href: `properties/${p.id}`, st: { tone: 'warning', label: t('Submitted', 'اتقدّم') } });
    const rv = reviewedAtOf(p);
    if (rv && p.status !== 'suspended') ev.push({ t: 'property', at: `${rv}T11:20:00`, icon: p.status === 'rejected' ? 'close' : 'verified', tone: p.status === 'rejected' ? 't-terra' : 't-succ', text: p.status === 'rejected' ? t(`Listing rejected: ${p.name.en}`, `إعلان اترفض: ${p.name.ar}`) : t(`Listing approved: ${p.name.en}`, `إعلان اتوافق عليه: ${p.name.ar}`), href: `properties/${p.id}`, st: { map: PROP_ST, k: p.status } });
  });
  db.requests.forEach(r => { const n = pname(r.propertyId); ev.push({ t: 'request', at: r.at, icon: r.kind === 'viewing' ? 'eye' : 'inbox', tone: 't-saff', text: r.kind === 'viewing' ? t(`Viewing request · ${n.en}`, `طلب معاينة · ${n.ar}`) : t(`Booking request · ${n.en}`, `طلب حجز · ${n.ar}`), href: `requests?open=${r.id}`, st: { map: REQUEST_STATUS, k: r.status } }); });
  db.rentals.forEach(r => ev.push({ t: 'rental', at: `${r.recordedAt}T15:30:00`, icon: 'doc', tone: 't-cedar', text: t(`Rental record ${r.ref} confirmed`, `عقد إيجار ${r.ref} اتسجّل`), href: `rentals?open=${r.id}`, st: { map: RENTAL_STATUS, k: r.status } }));
  db.rentPayments.forEach(p => { if (p.paidAt) ev.push({ t: 'payment', at: `${p.paidAt}T18:10:00`, icon: 'wallet', tone: 't-succ', text: t(`Rent recorded by owner · ${money(p.amountPaid)}`, `المالك سجّل إيجار · ${money(p.amountPaid)}`), href: `payments?open=${p.id}`, st: { map: PAYMENT_STATUS, k: p.status } }); });
  db.maintenance.forEach(m => ev.push({ t: 'maintenance', at: m.at, icon: 'wrench', tone: 't-terra', text: t(`Maintenance: ${m.title.en}`, `صيانة: ${m.title.ar}`), href: `maintenance?open=${m.id}`, st: { map: MAINT_STATUS, k: m.status } }));
  db.tickets.forEach(k => ev.push({ t: 'ticket', at: k.at, icon: 'lifebuoy', tone: 't-terra', text: t(`Ticket ${k.ref}: ${k.subject.en}`, `تذكرة ${k.ref}: ${k.subject.ar}`), href: `complaints?open=${k.id}`, st: { map: TKT_ST, k: k.status } }));
  return ev.filter(e => e.at <= '2026-11-28T11:30:00').sort((a, b) => b.at.localeCompare(a.at));
}

/* ---------- KPI definitions — all computed from records ---------- */
export interface Kpi {
  id: string; icon: IconName; label: string; value: string; flow: number | null; prev: number | null; spark: number[] | null; href: string;
  hint?: string; alert?: boolean; isMoney?: boolean; stateCmp?: boolean;
}
export function kpis(db: AdminDB, api: AdminApi, i: I18n, rg: DateRange, pct: (r: number) => string) {
  const { t, num, money } = i;
  const pr = prevRange(rg);
  const mBuckets = buckets(i, { from: addM(TODAY.slice(0, 8) + '01', -11), to: TODAY }, 'month');
  const spC = <T,>(arr: readonly T[], get: (x: T) => string | null | undefined) => mBuckets.map(b => countIn(arr, get, b));
  const spS = <T,>(arr: readonly T[], get: (x: T) => string | null | undefined, val: (x: T) => number) => mBuckets.map(b => sumIn(arr, get, val, b));
  const live = db.properties.filter(p => p.status === 'published'), pend = db.properties.filter(p => p.status === 'pending');
  const oldest = pend.length ? Math.max(...pend.map(p => diffD(p.createdAt, TODAY))) : 0;
  const ct = api.commissionTotals(), conf = db.rentals.filter(r => r.status !== 'cancelled');
  const activeNow = db.rentals.filter(r => api.isRentalActiveOn(r, TODAY)).length, activeThen = db.rentals.filter(r => api.isRentalActiveOn(r, addD(rg.from, -1))).length;
  const allUsers = [...db.students, ...db.owners];
  const done = db.rentals.filter(r => r.status === 'completed');
  const col = db.commissions.filter(c => c.status === 'collected'), acc = db.commissions.filter(c => c.status !== 'void');
  const k = (id: string, icon: IconName, label: string, value: string, flow: number | null, prev: number | null, spark: number[] | null, href: string, opt: Partial<Kpi> = {}): Kpi => ({ id, icon, label, value, flow, prev, spark, href, ...opt });
  const cnt = <T,>(arr: readonly T[], get: (x: T) => string | null | undefined): [number, number, number[]] => [countIn(arr, get, rg), countIn(arr, get, pr), spC(arr, get)];
  return {
    people: [
      k('users', 'users', t('Registered users', 'المستخدمين المسجلين'), num(allUsers.length), ...cnt(allUsers, u => u.registeredAt), 'users'),
      k('students', 'cap', t('Students', 'الطلاب'), num(db.students.length), ...cnt(db.students, s => s.registeredAt), 'students'),
      k('owners', 'key', t('Owners', 'الملاك'), num(db.owners.length), ...cnt(db.owners, o => o.registeredAt), 'owners'),
    ],
    supply: [
      k('props', 'building', t('Total properties', 'إجمالي العقارات'), num(db.properties.length), ...cnt(db.properties, p => p.createdAt), 'properties'),
      k('live', 'verified', t('Active (live) properties', 'العقارات النشطة'), num(live.length), null, null, null, 'properties', { hint: t(`${pct(live.length / (db.properties.length || 1))} of all listings`, `${pct(live.length / (db.properties.length || 1))} من كل الإعلانات`) }),
      k('pending', 'clock', t('Pending approvals', 'مستنية موافقة'), num(pend.length), null, null, null, 'properties?tab=pending', { hint: pend.length ? t(`Oldest waiting ${num(oldest)} days`, `أقدم واحد مستني ${num(oldest)} يوم`) : t('Queue is clear', 'مفيش حاجة مستنية'), alert: oldest > 2 }),
    ],
    demand: [
      k('requests', 'inbox', t('Rental requests', 'طلبات الإيجار'), num(db.requests.length), ...cnt(db.requests, r => r.at), 'requests', { hint: t('Viewing + booking · not rentals', 'معاينة + حجز · مش إيجارات') }),
      k('confirmed', 'doc', t('Confirmed rentals', 'الإيجارات المؤكدة'), num(conf.length), ...cnt(conf, r => r.recordedAt), 'rentals', { hint: t('Rental records only', 'سجلات إيجار بس') }),
      k('active', 'home', t('Active rentals', 'الإيجارات النشطة'), num(activeNow), activeNow, activeThen, null, 'rentals?tab=active', { hint: t('vs. start of period', 'مقارنة ببداية الفترة'), stateCmp: true }),
      k('completed', 'check', t('Completed rentals', 'الإيجارات المنتهية'), num(done.length), countIn(done, r => r.end, rg), countIn(done, r => r.end, pr), null, 'rentals?tab=completed'),
    ],
    money: [
      k('revenue', 'coins', t('Platform revenue', 'إيرادات المنصة'), money(ct.collected), sumIn(col, c => c.collectedAt, c => c.amount, rg), sumIn(col, c => c.collectedAt, c => c.amount, pr), spS(col, c => c.collectedAt, c => c.amount), 'revenue', { isMoney: true, hint: t('Collected MAKANZA commissions', 'عمولات مكانزا المحصّلة') }),
      k('commissions', 'percent', t('Platform commissions (earned)', 'عمولات المنصة (المستحقة)'), money(ct.total), sumIn(acc, c => c.accruedAt, c => c.amount, rg), sumIn(acc, c => c.accruedAt, c => c.amount, pr), spS(acc, c => c.accruedAt, c => c.amount), 'revenue', { isMoney: true }),
      k('pendingCom', 'clock', t('Pending commissions', 'عمولات لسه ما اتحصلتش'), money(ct.pending + ct.overdue), null, null, null, 'revenue?tab=open', { isMoney: true, hint: ct.overdue ? t(`${money(ct.overdue)} overdue`, `${money(ct.overdue)} متأخرة`) : t('Nothing overdue', 'مفيش متأخر'), alert: ct.overdue > 0 }),
    ],
  };
}

/* ---------- revenue analytics ---------- */
export function revenueSeries(db: AdminDB, i: I18n, gran: RevGran, period: DateRange) {
  const rg = gran === 'auto' ? period : { from: START, to: TODAY }, bs = buckets(i, rg, gran === 'auto' ? undefined : gran);
  const col = db.commissions.filter(c => c.status === 'collected'), acc = db.commissions.filter(c => c.status !== 'void');
  const series: ChartSeries[] = [
    { name: i.t('Revenue (collected commissions)', 'الإيرادات (عمولات محصّلة)'), color: C.cedar, area: true, values: bs.map(b => sumIn(col, c => c.collectedAt, c => c.amount, b)) },
    { name: i.t('Commissions earned', 'العمولات المستحقة'), color: C.saff, dash: true, values: bs.map(b => sumIn(acc, c => c.accruedAt, c => c.amount, b)) },
  ];
  return { rg, labels: bs.map(b => b.label), series };
}
export function revBreakdown(db: AdminDB, api: AdminApi, i: I18n, mode: RevBreak, rg: DateRange): HBarItem[] {
  const col = db.commissions.filter(c => c.status === 'collected' && api.inRange(c.collectedAt, rg));
  const by = (f: (pid: string) => string | undefined) => { const o: Record<string, number> = {}; col.forEach(c => { const k = f(c.propertyId) ?? ''; o[k] = (o[k] || 0) + c.amount; }); return o; };
  if (mode === 'area') { const o = by(id => api.prop(id)?.area); return db.areas.map(a => ({ label: i.lt(a.name), v: o[a.id] || 0 })).sort((a, b) => b.v - a.v); }
  if (mode === 'uni') { const o = by(id => api.prop(id)?.university); return db.unis.map(u => ({ label: i.lt(u.name), v: o[u.id] || 0, color: C.terra })).sort((a, b) => b.v - a.v); }
  const o = by(id => api.prop(id)?.type);
  return (Object.keys(PTYPE) as (keyof typeof PTYPE)[]).map(t => ({ label: i.lt(PTYPE[t]), v: o[t] || 0, color: PT_TONE[t] })).sort((a, b) => b.v - a.v);
}

/* ---------- geography ---------- */
export interface GeoRow { a: AreaRef; properties: number; students: number; owners: number; rentals: number; revenue: number }
export function geoData(db: AdminDB, api: AdminApi): GeoRow[] {
  const live = db.rentals.filter(r => r.status !== 'cancelled');
  const areaOf = (pid: string) => api.prop(pid)?.area;
  return db.areas.map(a => ({
    a,
    properties: db.properties.filter(p => p.area === a.id && p.status === 'published').length,
    students: new Set(db.rentals.filter(r => api.isRentalActiveOn(r, TODAY) && areaOf(r.propertyId) === a.id).map(r => r.studentId)).size,
    owners: new Set(db.properties.filter(p => p.area === a.id).map(p => p.ownerId)).size,
    rentals: live.filter(r => areaOf(r.propertyId) === a.id).length,
    revenue: api.sum(db.commissions.filter(c => c.status === 'collected' && areaOf(c.propertyId) === a.id), c => c.amount),
  }));
}
