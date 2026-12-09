/* ==========================================================
   Owner dashboard selectors (design B2 core.js lookups). Everything is computed from the
   signed-in owner's OwnerDB only. Replace with API calls later; screens only use these.
   ========================================================== */
import type { I18n } from '@/lib/i18n';
import { L } from '@/lib/i18n';
import { imgSrc } from '@/lib/listing';
import { OWNER_TODAY } from './seed';
import type { OwnerDB, OwnerProperty, OwnerRental } from './types';

export { OWNER_TODAY };
export const OWNER_NOW = new Date();

export function createOwnerApi(db: OwnerDB) {
  const prop = (id?: string | null) => db.properties.find((p) => p.id === id);
  const room = (id?: string | null) => db.rooms.find((r) => r.id === id);
  const bed = (id?: string | null) => db.beds.find((b) => b.id === id);
  const stu = (id?: string | null) => db.students.find((s) => s.id === id);
  const roomsOf = (pid: string) => db.rooms.filter((r) => r.propertyId === pid);
  const bedsOfRoom = (rid: string) => db.beds.filter((b) => b.roomId === rid);
  const bedsOf = (pid: string) => db.beds.filter((b) => b.propertyId === pid);
  const cover = (p?: OwnerProperty | null) => (p ? (p.photos.find((x) => x.id === p.coverPhotoId) ?? p.photos[0])?.src : undefined) ?? imgSrc('hero');

  /** Bed occupancy for one property, or for every non-archived property. Reserved counts as occupied. */
  function occ(pid?: string) {
    const bs = pid ? bedsOf(pid) : db.beds.filter((b) => { const p = prop(b.propertyId); return p && p.status !== 'archived'; });
    const c = (s: string) => bs.filter((b) => b.status === s).length;
    const total = bs.length, occupied = c('occupied'), reserved = c('reserved');
    return { total, occupied, reserved, available: c('available'), maintenance: c('maintenance'), rate: total ? (occupied + reserved) / total : 0 };
  }
  /** Lowest advertised price ("from"). */
  function priceFrom(p: OwnerProperty) {
    if (p.pricing.mode === 'per_property') return p.pricing.monthlyPrice || 0;
    const prices: number[] = [];
    roomsOf(p.id).forEach((r) => { if (r.type === 'private') prices.push(r.monthlyPrice); else bedsOfRoom(r.id).forEach((b) => prices.push(b.monthlyPrice)); });
    const ok = prices.filter(Boolean);
    return ok.length ? Math.min(...ok) : 0;
  }
  /** Monthly rent currently contracted (active rentals). */
  const monthlyValue = (pid: string) => db.rentals.filter((r) => r.propertyId === pid && r.status === 'active').reduce((s, r) => s + r.monthlyRent, 0);
  const counts = () => ({
    requests: db.requests.filter((r) => r.status === 'new').length,
    notifications: db.notifMeta?.unread ?? db.notifications.filter((n) => !n.read).length,
    maintenance: db.maintenance.filter((m) => m.status === 'new').length,
    payments: db.payments.filter((p) => p.status === 'overdue').length,
  });
  return { prop, room, bed, stu, roomsOf, bedsOfRoom, bedsOf, cover, occ, priceFrom, monthlyValue, counts };
}
export type OwnerApi = ReturnType<typeof createOwnerApi>;

/* i18n-dependent labels */
export const priceUnit = (i: I18n, p: OwnerProperty) =>
  p.pricing.mode === 'per_property' ? i.t('/ month', '/ شهر') : p.pricing.mode === 'per_bed' ? i.t('from · per bed', 'من · للسرير') : i.t('from · per room', 'من · للأوضة');

export function spaceLabel(i: I18n, api: OwnerApi, r: Pick<OwnerRental, 'roomId' | 'bedId'>) {
  const parts: string[] = [];
  const rm = api.room(r.roomId), b = api.bed(r.bedId);
  if (rm) parts.push(i.lt(rm.name));
  if (b) parts.push(i.t('Bed ', 'سرير ') + b.label);
  return parts.join(' · ') || i.t('Whole property', 'العقار كله');
}

/** Empty workspace for a newly registered owner. */
export function emptyOwnerDB(id: string, first: string, last: string, email: string, phone: string, since: string): OwnerDB {
  const full = `${first} ${last}`.trim();
  return {
    owner: { id, name: L(full, full), email, phone: phone ? `+20 ${phone}` : '', address: L('', ''), ownerType: 'individual', verified: false, memberSince: since,
      avatarInitials: [first, last].map((w) => w.trim()[0] ?? '').join('').toUpperCase() || '?' },
    students: [], properties: [], rooms: [], beds: [], requests: [], rentals: [], payments: [], maintenance: [], reviews: [],
    notifications: [{ id: 'ntf-welcome', ownerId: id, category: 'system', read: false, at: `${since}T10:00:00`, href: '/owner/properties/new',
      title: L('Welcome to your owner dashboard', 'أهلاً بيك في لوحة المالك'), body: L('Add your first property — it goes to the MAKANZA team for approval before students can see it.', 'ضيف أول عقار ليك — هيروح لفريق مكانزا يراجعه قبل ما يظهر للطلبة.') }],
    activities: [],
  };
}
