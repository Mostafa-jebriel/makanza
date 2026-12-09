/* ==========================================================
   Student portal service layer (design B2 `api`), as pure selectors over a PortalDB.
   Every selector only sees the signed-in student's data. The demo state reproduces the
   design's three cases: active rental (A), previous rentals only (C), never rented (B).
   Replace with REST/Firebase calls later — the components only use these functions.
   ========================================================== */
import { L, type LText } from '@/lib/i18n';
import { byId, LISTINGS } from '@/lib/data';
import type { DemoState, Payment, PortalDB, PortalRequest, Property, Rental, RoommateView } from './types';

/** Today (YYYY-MM-DD). */
export const PORTAL_TODAY = new Date().toISOString().slice(0, 10);
export const PORTAL_NOW = new Date();

const TYPE_FROM_LISTING: Record<string, string> = { private: 'private_rooms', shared: 'shared_rooms', bed: 'shared_beds', apartment: 'full_apartment' };
const AREA_FROM_LISTING: Record<string, string> = { bsu: 'bsu', nahda: 'new-beni-suef', downtown: 'downtown', corniche: 'corniche' };

/** Public website listings (p1…p9) seen through the portal's Property shape (requests made on the site). */
function listingProperty(id: string): Property | null {
  const p = byId(id);
  if (!p) return null;
  return {
    id: p.id, listingId: p.id, ownerId: `listing-owner-${p.owner}`, type: TYPE_FROM_LISTING[p.type], area: AREA_FROM_LISTING[p.area], university: p.uni,
    name: p.title, address: L('Beni Suef', 'بني سويف'), description: p.desc, facilities: [], photos: p.imgs, rules: [], sharedSpaces: [],
  };
}

export function createApi(db: PortalDB, demo: DemoState) {
  const today = PORTAL_TODAY;
  const api = {
    me: () => db.student,
    rentals(): Rental[] {
      const own = db.rentals.filter((r) => r.studentId === db.student.id);
      if (demo === 'none') return [];
      if (demo === 'previous') return own.filter((r) => r.status !== 'active');
      return own;
    },
    activeRental(): Rental | null {
      return api.rentals().find((r) => r.status === 'active' && r.start <= today && r.end >= today) ?? null;
    },
    rental: (id: string) => api.rentals().find((r) => r.id === id) ?? null,
    property: (id?: string | null): Property | null => (id ? db.properties[id] ?? listingProperty(id) : null),
    landlord: (id?: string | null) => (id ? db.landlords[id] ?? null : null),
    /** Roommates of the ACTIVE rental only — identification data, never financial. */
    roommates(): RoommateView[] {
      const a = api.activeRental();
      if (!a) return [];
      return db.roommates
        .filter((r) => r.propertyId === a.propertyId)
        .map(({ id, name, initials, university, faculty, room, bed, sharesContact, contact, movingIn }) => ({ id, name, initials, university, faculty, room, bed, movingIn, contact: sharesContact ? contact : null }));
    },
    payments(): Payment[] {
      const ids = new Set(api.rentals().map((r) => r.id));
      return db.payments.filter((p) => ids.has(p.rentalId)).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
    },
    payment: (id: string) => api.payments().find((p) => p.id === id) ?? null,
    /** Totals for one rental — "due" counts only items whose due date has passed. */
    finance(rentalId: string) {
      const ps = api.payments().filter((p) => p.rentalId === rentalId);
      const dueNow = ps.filter((p) => p.dueDate <= today);
      const totalDue = dueNow.reduce((s, p) => s + p.amountDue, 0);
      const paid = ps.reduce((s, p) => s + p.amountPaid, 0);
      const next = ps.filter((p) => p.status !== 'paid' && p.dueDate > today).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
      const current = ps.filter((p) => p.kind === 'rent' && p.dueDate <= today).sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
      const lastPaid = ps.filter((p) => p.paidDate).sort((a, b) => (b.paidDate ?? '').localeCompare(a.paidDate ?? ''))[0];
      return { totalDue, paid, outstanding: Math.max(0, totalDue - dueNow.reduce((s, p) => s + p.amountPaid, 0)), next, current, lastPaid };
    },
    requests(): PortalRequest[] {
      return db.requests.filter((r) => demo !== 'none' || !r.rentalLink).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    },
    request: (id: string) => api.requests().find((r) => r.id === id) ?? null,
    /** API rule: a booking can be cancelled while pending or accepted; a viewing while proposed or confirmed. */
    canCancel: (r: PortalRequest) => r.apiStatus
      ? (r.kind === 'booking' ? ['pending', 'accepted'] : ['proposed', 'confirmed']).includes(r.apiStatus)
      : r.status === 'new' || r.status === 'under_review',
    /** A viewing the owner proposed: only the student (the other party) can confirm it. */
    canConfirm: (r: PortalRequest) => r.kind === 'viewing' && r.apiStatus === 'proposed' && r.proposedByMe === false,
    maintenance() {
      const ids = new Set(api.rentals().map((r) => r.id));
      return db.maintenance.filter((m) => ids.has(m.rentalId)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    },
    maint: (id: string) => api.maintenance().find((m) => m.id === id) ?? null,
    notifications() {
      const resolves = (link: string | null) => {
        if (!link || !/^(maintenance|payments|rental-history)\//.test(link)) return true;
        const [k, id] = link.split('/');
        return k === 'maintenance' ? !!api.maint(id) : k === 'payments' ? !!api.payment(id) : !!api.rental(id);
      };
      return db.notifications
        .filter((n) => demo === 'active' || (demo === 'none' ? n.cat === 'system' : !['rent_reminder', 'owner_message'].includes(n.cat) && resolves(n.link)))
        .sort((a, b) => b.at.localeCompare(a.at));
    },
    /** Server unread count (all pages) when known; otherwise counted from the loaded list. */
    unreadCount: () => db.notifMeta?.unread ?? api.notifications().filter((n) => !n.read).length,
  };
  return api;
}
export type StudentApi = ReturnType<typeof createApi>;

/* ---------- small derived helpers used across screens ---------- */
export const daysLeft = (r: Rental) => Math.max(0, Math.round((+new Date(r.end + 'T12:00:00') - +new Date(PORTAL_TODAY + 'T12:00:00')) / 864e5));
export const rentalProgress = (r: Rental) => {
  const s = +new Date(r.start + 'T12:00:00'), e = +new Date(r.end + 'T12:00:00'), n = +new Date(PORTAL_TODAY + 'T12:00:00');
  return Math.min(1, Math.max(0, (n - s) / (e - s)));
};

/** Fresh, empty portal for a newly registered student (Case B: no rentals yet). */
export function emptyPortal(id: string, first: string, last: string, email: string, phone: string, memberSince: string): PortalDB {
  const full = `${first} ${last}`.trim();
  const initials = [first, last].map((w) => w.trim()[0] ?? '').join('').toUpperCase() || '?';
  return {
    student: {
      id, name: L(full, full), initials, photo: null, email, phone: phone ? `+20 ${phone}` : '', phoneVerified: true,
      university: 'bsu', faculty: L('', ''), year: 1, studentId: '', address: L('', ''), emergency: { name: '', relation: '', phone: '' }, memberSince,
    },
    landlords: {}, properties: {}, rentals: [], roommates: [], payments: [], requests: [], maintenance: [],
    notifications: [{ id: 'n-welcome', cat: 'system', read: false, at: `${memberSince}T10:00:00`, link: null, title: L('Welcome to your student portal', 'أهلاً بيك في بوابة الطالب'), body: L('Follow your rent, requests and maintenance in one place.', 'تابع إيجارك وطلباتك والصيانة من مكان واحد.') }],
  };
}

export const listingIds = () => LISTINGS.map((p) => p.id);
export type { LText };
