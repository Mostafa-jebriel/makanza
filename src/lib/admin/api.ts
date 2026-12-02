/* Founder console — lookups + service layer (`api.*`, from a-data.js) and shell helpers
   (counts, can, period ranges, buckets, logAdmin — from a-shell.js).

   i18n choice: everything here is language-free EXCEPT `buckets()` (bucket labels) and `unitText()`,
   which take an `I18n` (from '@/lib/i18n') as their FIRST argument, like the helpers in '@/lib/listing'. */
import type { I18n } from '@/lib/i18n';
import { START, TODAY, addD, addM, diffD, pad } from './dates';
import type {
  AdminDB, AdminRole, AdminSection, AnyUser, Bucket, DateRange, Gran, LogResult, Period, Rental,
} from './types';
import type { LText } from '@/lib/i18n';

/* ---------- pure helpers ---------- */
export const inRange = (d: string | null | undefined, rg: DateRange) => !!d && d.slice(0,10) >= rg.from && d.slice(0,10) <= rg.to;
export function sum(a: readonly number[]): number;
export function sum<T>(a: readonly T[], f: (x: T) => number): number;
export function sum<T>(a: readonly T[], f?: (x: T) => number): number { return a.reduce((s, x) => s + (f ? f(x) : (x as unknown as number)), 0); }
export const isRentalActiveOn = (r: Pick<Rental, 'status' | 'start' | 'end'>, d: string) => r.status !== 'cancelled' && r.start <= d && r.end >= d;

/* periods (a-shell.js). `custom` replaces the design's UI.custom. */
export function rangeOf(k: Period = '30d', custom?: Partial<DateRange>): DateRange {
  const t = TODAY;
  if (k === 'today') return { from:t, to:t };
  if (k === '7d') return { from:addD(t,-6), to:t };
  if (k === '30d') return { from:addD(t,-29), to:t };
  if (k === 'month') return { from:t.slice(0,8)+'01', to:t };
  if (k === 'lastmonth'){ const f = addM(t.slice(0,8)+'01', -1); return { from:f, to:addD(t.slice(0,8)+'01', -1) }; }
  if (k === 'year') return { from:t.slice(0,4)+'-01-01', to:t };
  if (k === 'all') return { from:START, to:t };
  return { from: custom?.from || START, to: custom?.to || t };
}
export const prevRange = (rg: DateRange): DateRange => { const n = diffD(rg.from, rg.to) + 1; return { from:addD(rg.from, -n), to:addD(rg.from, -1) }; };

/** Chart buckets with auto granularity (≤45 days → day, ≤200 → week, else month). Labels are formatted with `i18n`. */
export function buckets(i18n: I18n, rg: DateRange, gran?: Gran): Bucket[] {
  const out: Bucket[] = [], n = diffD(rg.from, rg.to) + 1;
  const fdate = (d: string, o: Intl.DateTimeFormatOptions) => i18n.fdate(d, o);
  const g: Gran = gran || (n <= 1 ? 'day' : n <= 45 ? 'day' : n <= 200 ? 'week' : 'month');
  if (g === 'day'){ for (let d = rg.from; d <= rg.to; d = addD(d, 1)) out.push({ from:d, to:d, label:fdate(d, {day:'numeric', month:'short'}) }); }
  else if (g === 'week'){ for (let d = rg.from; d <= rg.to; d = addD(d, 7)){ const e = addD(d, 6) > rg.to ? rg.to : addD(d, 6); out.push({ from:d, to:e, label:fdate(d, {day:'numeric', month:'short'}) }); } }
  else if (g === 'month'){ let d = rg.from.slice(0,8)+'01'; while (d <= rg.to){ const e = addD(addM(d, 1), -1); out.push({ from: d < rg.from ? rg.from : d, to: e > rg.to ? rg.to : e, label:fdate(d, {month:'short', year:'2-digit'}) }); d = addM(d, 1); } }
  else if (g === 'quarter'){ let d = `${rg.from.slice(0,4)}-${pad(Math.floor((+rg.from.slice(5,7)-1)/3)*3+1)}-01`; while (d <= rg.to){ const e = addD(addM(d, 3), -1), q = Math.floor((+d.slice(5,7)-1)/3)+1; out.push({ from: d < rg.from ? rg.from : d, to: e > rg.to ? rg.to : e, label: i18n.isAr ? `ر${i18n.num(q)} ${i18n.num(+d.slice(0,4))}` : `Q${q} ${d.slice(0,4)}` }); d = addM(d, 3); } }
  else if (g === 'year'){ for (let y = +rg.from.slice(0,4); y <= +rg.to.slice(0,4); y++) out.push({ from: `${y}-01-01` < rg.from ? rg.from : `${y}-01-01`, to: `${y}-12-31` > rg.to ? rg.to : `${y}-12-31`, label: i18n.isAr ? i18n.num(y) : String(y) }); }
  return out;
}
export const countIn = <T>(arr: readonly T[], get: (x: T) => string | null | undefined, b: DateRange) => arr.filter(x => { const d = (get(x) || '').slice(0,10); return d >= b.from && d <= b.to; }).length;
export const sumIn = <T>(arr: readonly T[], get: (x: T) => string | null | undefined, val: (x: T) => number, b: DateRange) => sum(arr.filter(x => { const d = (get(x) || '').slice(0,10); return !!d && d >= b.from && d <= b.to; }), val);

/* ids for records created in the console (design: `let seqN = 500; uid = p => p-(++seqN).toString(36)`) */
let seqN = 500;
export const uid = (p: string) => `${p}-${(++seqN).toString(36)}`;

/** Activity log helper (every admin action writes here). Mutates `db.logs` (unshift), exactly like the design. */
export function logAdmin(db: AdminDB, adminId: string, action: string, label: LText, target: string, result: LogResult = 'success') {
  db.logs.unshift({ id:uid('log'), adminId, action, label, target, at:'2026-11-28T11:30:00', result, ip:'41.38.12.7' });
}

/** Permission check: Founder always has everything, other roles use `db.perms[role]`. */
export const canWith = (db: AdminDB, sec: AdminSection | string, role: AdminRole) => role === 'founder' || ((db.perms[role] || []) as string[]).includes(sec);

export type CountKind = 'students' | 'owners' | 'users' | 'properties' | 'requests' | 'rentals' | 'active' | 'completed' | 'revenue' | 'commissions' | 'rentRecorded';

/* ---------- lookups + service layer (swap for real API calls) ---------- */
export function createAdminApi(db: AdminDB) {
  const DB = db;
  const stu = (id?: string | null) => DB.students.find(s => s.id === id);
  const own = (id?: string | null) => DB.owners.find(o => o.id === id);
  const adm = (id?: string | null) => DB.admins.find(a => a.id === id);
  const prop = (id?: string | null) => DB.properties.find(p => p.id === id);
  const rental = (id?: string | null) => DB.rentals.find(r => r.id === id);
  const anyUser = (id?: string | null): AnyUser | undefined => id?.startsWith('stu') ? stu(id) : id?.startsWith('own') ? own(id) : adm(id);
  const roomsOf = (pid: string) => DB.rooms.filter(r => r.propertyId === pid);
  const bedsOf = (pid: string) => DB.beds.filter(b => b.propertyId === pid);
  const occOf = (pid: string) => { const b = bedsOf(pid); return { total:b.length, occ:b.filter(x=>x.status==='occupied').length, res:b.filter(x=>x.status==='reserved').length, free:b.filter(x=>x.status==='available').length }; };
  const unitText = (i18n: I18n, r: Pick<Rental, 'roomId' | 'bedId'>) => { const parts: string[] = []; if (r.roomId) parts.push(i18n.lt(DB.rooms.find(x=>x.id===r.roomId)?.name)); if (r.bedId) parts.push(i18n.t('Bed ','سرير ') + DB.beds.find(b=>b.id===r.bedId)?.label); return parts.join(' · ') || i18n.t('Whole property','العقار كله'); };

  const api = {
    countAt(kind: CountKind, d: string): number { // cumulative totals as of a date (for period comparison)
      if (kind === 'students') return DB.students.filter(s => s.registeredAt <= d).length;
      if (kind === 'owners') return DB.owners.filter(o => o.registeredAt <= d).length;
      if (kind === 'users') return api.countAt('students', d) + api.countAt('owners', d);
      if (kind === 'properties') return DB.properties.filter(p => p.createdAt <= d).length;
      if (kind === 'requests') return DB.requests.filter(r => r.at.slice(0,10) <= d).length;
      if (kind === 'rentals') return DB.rentals.filter(r => r.recordedAt <= d && r.status !== 'cancelled').length;
      if (kind === 'active') return DB.rentals.filter(r => isRentalActiveOn(r, d)).length;
      if (kind === 'completed') return DB.rentals.filter(r => r.status !== 'cancelled' && r.end < d).length;
      if (kind === 'revenue') return sum(DB.commissions.filter(c => c.status === 'collected' && c.collectedAt !== null && c.collectedAt <= d), c => c.amount);
      if (kind === 'commissions') return sum(DB.commissions.filter(c => c.status !== 'void' && c.accruedAt <= d), c => c.amount);
      if (kind === 'rentRecorded') return sum(DB.rentPayments.filter(p => p.paidAt && p.paidAt <= d), p => p.amountPaid);
      return 0;
    },
    revenue(rg: DateRange) { return sum(DB.commissions.filter(c => c.status === 'collected' && inRange(c.collectedAt, rg)), c => c.amount); },
    commissionTotals() { const by = (s: string) => sum(DB.commissions.filter(c => c.status === s), c => c.amount); return { total: sum(DB.commissions.filter(c=>c.status!=='void'), c=>c.amount), collected:by('collected'), pending:by('pending'), overdue:by('overdue'), void:by('void') }; },
    rentTotals() { return { due: sum(DB.rentPayments, p => p.amountDue), paid: sum(DB.rentPayments, p => p.amountPaid), outstanding: sum(DB.rentPayments.filter(p=>p.status!=='paid'), p => p.amountDue - p.amountPaid) }; },
    pendingConfirmations() { return DB.requests.filter(r => r.kind === 'booking' && r.status === 'accepted' && !DB.rentals.some(x => x.requestId === r.id)); },
  };

  /** Sidebar badge counts (a-shell.js). */
  const counts = () => ({ properties: DB.properties.filter(p=>p.status==='pending').length, owners: DB.owners.filter(o=>o.status==='pending').length, complaints: DB.tickets.filter(t=>t.status==='open'||t.status==='escalated').length, reviews: DB.reviews.filter(r=>r.status==='reported'||r.status==='pending').length, maintenance: DB.maintenance.filter(m=>m.escalated && m.status!=='resolved').length, revenue: DB.commissions.filter(c=>c.status==='overdue').length });
  /** `can(section, role)` — role is required here (the design defaulted to UI.role). */
  const can = (sec: AdminSection | string, role: AdminRole) => canWith(DB, sec, role);

  return {
    db: DB, api, ...api,
    stu, own, adm, prop, rental, anyUser, roomsOf, bedsOf, occOf, unitText, isRentalActiveOn, inRange, sum,
    counts, can, rangeOf, prevRange, buckets, countIn, sumIn,
    logAdmin: (adminId: string, action: string, label: LText, target: string, result: LogResult = 'success') => logAdmin(DB, adminId, action, label, target, result),
  };
}
export type AdminApi = ReturnType<typeof createAdminApi>;
