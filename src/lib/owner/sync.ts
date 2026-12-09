/* ==========================================================
   Owner dashboard ← Laravel API. Builds the OwnerDB from the owner's own records:
   /me, /landlord/properties (+ units, rooms, beds, images), /landlord/listings, /landlord/bookings,
   /landlord/appointments, /landlord/rentals, /landlord/rent-payments, /landlord/maintenance-requests,
   /notifications and the public reviews of the owner's published listings.
   Activity feed, owner replies to reviews and per-room photos have no API yet.
   ========================================================== */
import { L, type LText } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import { me } from '@/lib/api/auth';
import { ApiError, apiAll, apiData, num, tracked, type LoadFailure, type Money } from '@/lib/api/client';
import { landlordAppointments, landlordBookings, type ApiAppointment, type ApiBooking } from '@/lib/api/bookings';
import { fetchListingReviews } from '@/lib/api/listings';
import { fetchNotificationsPage, landlordDashboard, landlordMaintenance, landlordPayments, landlordRentals, type ApiNotification } from '@/lib/api/portal';
import type { Bed, OwnerDB, OwnerMaintenance, OwnerNotif, OwnerProperty, OwnerRental, OwnerRequest, OwnerRequestStatus, OwnerStudent, PaymentRecord, PropertyStatus, Review, Room } from './types';

export interface ApiProperty {
  id: number; title: string; description: string | null; property_type: { id: number; key?: string; name?: string };
  location: { id: number; name?: string; slug?: string }; address_line: string | null; status: 'active' | 'archived';
  approval_status: 'pending' | 'approved' | 'rejected'; approval_rejection_reason: string | null; is_featured: boolean; display_status: string | null;
  amenities?: { id: number; key: string; name: string }[];
  cover_image?: { id: number; url: string } | null; images?: { id: number; url: string; is_cover: boolean; sort_order: number; alt_text?: string | null }[];
  units_count?: number; approval_reviewed_at: string | null; created_at: string; updated_at: string;
}
export interface ApiUnit { id: number; property_id: number; name: string; bedrooms: number; bathrooms: number; area_sqm: number | null; floor: number | null; furnishing: string | null; max_occupants: number | null; description: string | null; status: string; rental_mode: 'whole_unit' | 'per_room' | 'per_bed' }
export interface ApiRoom { id: number; unit_id: number; name: string; capacity: number; area_sqm: number | null; furnishing: string | null; description: string | null; status: string }
export interface ApiBed { id: number; room_id: number; label: string; status: string }
export interface ApiOwnerListing {
  id: number; unit_id: number; rentable: { type: 'unit' | 'room' | 'bed'; id: number }; title: string; slug: string; description: string | null;
  price: Money; rental_period: string; deposit: Money | null; available_from: string | null; status: 'draft' | 'pending_review' | 'published' | 'rejected' | 'paused' | 'archived';
  rejection_reason: string | null; published_at: string | null; created_at: string;
}

const same = (s?: string | null): LText => L(s ?? '', s ?? '');
const day = (iso?: string | null) => (iso ?? '').slice(0, 10);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase() || '?';
const FURN: Record<string, string> = { furnished: 'furnished', partially_furnished: 'semi_furnished', unfurnished: 'unfurnished' };

/** Website property status from the API approval/record status and the property's listings. */
function propStatus(p: ApiProperty, listings: ApiOwnerListing[]): PropertyStatus {
  if (p.status === 'archived') return 'archived';
  if (p.approval_status === 'pending') return 'pending_approval';
  if (p.approval_status === 'rejected') return 'rejected';
  if (listings.some((l) => l.status === 'published')) return 'published';
  if (listings.some((l) => l.status === 'pending_review')) return 'pending_approval';
  // Approved property whose listings still need (re)submission: show the submit action, not "Publish again"
  // (which only resumes paused listings).
  if (listings.some((l) => l.status === 'rejected')) return 'rejected';
  if (listings.some((l) => l.status === 'draft')) return 'draft';
  if (listings.some((l) => l.status === 'paused')) return 'unpublished';
  return 'draft';
}

const REQ_STATUS: Record<ApiBooking['status'], OwnerRequestStatus> = { pending: 'new', accepted: 'accepted', rejected: 'rejected', cancelled: 'cancelled', completed: 'completed' };
const VIEW_STATUS: Record<ApiAppointment['status'], OwnerRequestStatus> = { proposed: 'new', confirmed: 'accepted', completed: 'completed', cancelled: 'cancelled', no_show: 'no_show' };

/** Ids used by the owner screens: properties `<id>`, rooms `r<id>`, beds `b<id>`, whole-unit pseudo bed `u<unitId>`. */
export const ids = {
  room: (id: number) => `r${id}`, bed: (id: number) => `b${id}`, unitBed: (id: number) => `u${id}`,
  num: (s?: string | null) => Number(String(s ?? '').replace(/^[a-z-]+/i, '')) || 0,
};

export interface OwnerMeta {
  /** unit of each property (the website models one unit per property) */
  unitOf: Record<string, ApiUnit | undefined>;
  listings: ApiOwnerListing[];
}
export let ownerMeta: OwnerMeta = { unitOf: {}, listings: [] };

/**
 * Loads the owner's workspace. `/me` failing rejects the whole load. Any other section that fails is
 * reported in `failures` (and left empty) so the dashboard can say what is missing instead of looking empty.
 */
/** Owner notification: category from its type, link to the owner screen of the record it is about (list pages; they have no per-record URL). */
export function toOwnerNotif(n: ApiNotification, ownerId: number): OwnerNotif {
  const t = n.type ?? '', d = n.data ?? {};
  const category = /appointment/.test(t) ? 'viewing' : /booking/.test(t) ? 'booking' : /rental/.test(t) ? 'rental' : /payment|refund/.test(t) ? 'payment'
    : /maintenance/.test(t) ? 'maintenance' : 'system';
  const href = d.booking_id || d.appointment_id ? '/owner/requests' : d.rent_payment_id || d.refund_id ? '/owner/payments' : d.rental_id ? '/owner/rentals'
    : d.maintenance_request_id ? '/owner/maintenance' : null;
  return { id: n.id, ownerId: String(ownerId), category, read: !!n.read_at, at: n.created_at.slice(0, 19), href, title: same(n.title ?? n.type ?? ''), body: same(n.body) };
}

export async function loadOwnerDB(u: SessionUser): Promise<{ db: OwnerDB; failures: LoadFailure[] }> {
  const failures: LoadFailure[] = [];
  const list = <T,>(section: string, p: Promise<T[]>) => tracked(failures, section, p, [] as T[]);
  const [user, props, listings, bookings, viewings, rentals, payments, maintenance, notifPage, dashboard] = await Promise.all([
    me(), list('properties', apiAll<ApiProperty>('/landlord/properties')), list('listings', apiAll<ApiOwnerListing>('/landlord/listings')), list('bookings', landlordBookings()),
    list('viewings', landlordAppointments()), list('rentals', landlordRentals()), list('payments', landlordPayments()), list('maintenance', landlordMaintenance()), tracked(failures, 'notifications', fetchNotificationsPage(1), null),
    tracked(failures, 'dashboard', landlordDashboard(), null),
  ]);

  const rooms: Room[] = [];
  const beds: Bed[] = [];
  const properties: OwnerProperty[] = [];
  const unitOf: OwnerMeta['unitOf'] = {};
  const activeRentable = new Set(rentals.filter((r) => r.status === 'active' || r.status === 'upcoming').map((r) => `${r.rentable.type}:${r.rentable.id}:${r.status}`));
  const occState = (type: string, id: number): Bed['status'] =>
    activeRentable.has(`${type}:${id}:active`) ? 'occupied' : activeRentable.has(`${type}:${id}:upcoming`) ? 'reserved' : 'available';
  const priceOf = (type: string, id: number) => num(listings.find((l) => l.rentable.type === type && l.rentable.id === id && l.status !== 'archived')?.price);

  await Promise.all(props.map(async (p) => {
    const pid = String(p.id);
    const [detail, units] = await Promise.all([
      tracked(failures, 'property_details', apiData<ApiProperty>(`/landlord/properties/${p.id}`), p),
      list('units', apiAll<ApiUnit>(`/landlord/properties/${p.id}/units`)),
    ]);
    const unit = units.find((x) => x.status === 'active') ?? units[0];
    unitOf[pid] = unit;
    const myListings = listings.filter((l) => units.some((x) => x.id === l.unit_id));
    if (unit) {
      const rs = unit.rental_mode === 'whole_unit' ? [] : await list('rooms', apiAll<ApiRoom>(`/landlord/units/${unit.id}/rooms`));
      await Promise.all(rs.filter((r) => r.status === 'active').map(async (r) => {
        const bs = await list('beds', apiAll<ApiBed>(`/landlord/rooms/${r.id}/beds`));
        rooms.push({ id: ids.room(r.id), propertyId: pid, name: same(r.name), type: r.capacity > 1 ? 'shared' : 'private', capacity: r.capacity,
          monthlyPrice: priceOf('room', r.id), furnishing: FURN[r.furnishing ?? ''] ?? 'furnished', bathroom: 'shared', description: same(r.description), photos: [] });
        if (unit.rental_mode === 'per_room') {
          // Rooms rented whole: one pseudo bed per room so the occupancy gauges keep working.
          beds.push({ id: `rb${r.id}`, roomId: ids.room(r.id), propertyId: pid, label: '—', monthlyPrice: priceOf('room', r.id), status: occState('room', r.id) });
        }
        bs.filter((b) => b.status === 'active').forEach((b) => beds.push({ id: ids.bed(b.id), roomId: ids.room(r.id), propertyId: pid, label: b.label,
          monthlyPrice: priceOf('bed', b.id) || priceOf('room', r.id), status: occState('bed', b.id) }));
      }));
    }
    const wholeListing = unit ? myListings.find((l) => l.rentable.type === 'unit' && l.status !== 'archived') : undefined;
    const imgs = (detail.images ?? []).slice().sort((a, b) => a.sort_order - b.sort_order);
    const firstListing = myListings.find((l) => l.status !== 'archived');
    properties.push({
      id: pid, ownerId: String(user.id), type: detail.property_type?.key ?? String(detail.property_type?.id ?? ''), university: '',
      area: detail.location?.name ?? '', name: same(detail.title), description: same(detail.description), address: same(detail.address_line),
      contactPhone: user.phone ?? '', totalAreaM2: unit?.area_sqm ?? 0, floors: unit?.floor ?? 0, bedrooms: unit?.bedrooms ?? 0, bathrooms: unit?.bathrooms ?? 0,
      furnishing: FURN[unit?.furnishing ?? ''] ?? 'furnished', facilities: (detail.amenities ?? []).map((a) => a.key), rules: [],
      pricing: {
        mode: unit?.rental_mode === 'per_room' ? 'per_room' : unit?.rental_mode === 'per_bed' ? 'per_bed' : 'per_property',
        monthlyPrice: wholeListing ? num(wholeListing.price) : undefined, deposit: num(firstListing?.deposit), includedUtilities: [],
        additionalUtilityCosts: L('', ''), minRentalMonths: 0, availableFrom: firstListing?.available_from ?? '', conditions: L('', ''),
      },
      photos: imgs.map((x) => ({ id: String(x.id), src: x.url, alt: x.alt_text ?? null })), coverPhotoId: imgs.find((x) => x.is_cover) ? String(imgs.find((x) => x.is_cover)!.id) : undefined,
      status: propStatus(detail, myListings), createdAt: day(detail.created_at), updatedAt: day(detail.updated_at),
      reviewedAt: day(detail.approval_reviewed_at) || undefined, publishedAt: day(myListings.find((l) => l.published_at)?.published_at) || undefined,
      rejectionReason: detail.approval_rejection_reason ? same(detail.approval_rejection_reason) : myListings.find((l) => l.rejection_reason) ? same(myListings.find((l) => l.rejection_reason)!.rejection_reason) : undefined,
      unitId: unit?.id, approvalStatus: detail.approval_status,
      // D66: one unit per property is shown; other non-archived units are counted so the screen can say they exist.
      otherUnits: units.filter((x) => x !== unit && x.status !== 'archived').map((x) => x.name),
      listings: myListings.map((l) => ({ id: l.id, status: l.status, rentable: l.rentable, slug: l.slug })),
    });
    // Whole-unit properties: a pseudo bed carries the occupancy state of the unit.
    if (unit && unit.rental_mode === 'whole_unit') {
      beds.push({ id: ids.unitBed(unit.id), roomId: '', propertyId: pid, label: unit.name, monthlyPrice: priceOf('unit', unit.id), status: occState('unit', unit.id) });
    }
  }));
  ownerMeta = { unitOf, listings };

  const listingProp = (listingId?: number | null) => {
    const l = listings.find((x) => x.id === listingId);
    return l ? Object.entries(unitOf).find(([, un]) => un?.id === l.unit_id)?.[0] ?? '' : '';
  };
  const rentableIds = (type: string, id: number) =>
    type === 'room' ? { roomId: ids.room(id) } : type === 'bed' ? { bedId: ids.bed(id), roomId: beds.find((b) => b.id === ids.bed(id))?.roomId } : { bedId: ids.unitBed(id) };

  const students = new Map<string, OwnerStudent>();
  const addStudent = (s: { id: number; name: string; university?: string | null; faculty?: string | null; phone?: string | null } | null) => {
    if (!s) return '';
    const id = `stu-${s.id}`;
    const prev = students.get(id);
    students.set(id, { id, name: same(s.name), initials: initials(s.name), phone: s.phone ?? prev?.phone ?? '', university: s.university ?? prev?.university ?? '', faculty: same(s.faculty ?? prev?.faculty.en) });
    return id;
  };

  const requests: OwnerRequest[] = [
    ...bookings.map((b): OwnerRequest => ({
      id: `b-${b.id}`, kind: 'booking', ownerId: String(user.id), propertyId: listingProp(b.listing?.id), ...rentableIds(b.rentable.type, b.rentable.id),
      studentId: addStudent(b.student), preferredDate: b.desired_move_in ?? '', occupants: b.occupants ?? 1, durationMonths: b.stay_length_periods ?? undefined,
      message: same(b.message), submittedAt: day(b.created_at), status: b.status === 'cancelled' && b.cancel_reason_code === 'expired' ? 'expired' : REQ_STATUS[b.status], ownerNote: b.response_note ?? undefined, respondedAt: day(b.responded_at) || undefined,
      apiStatus: b.status, rentalId: b.rental_id ?? undefined,
    })),
    ...viewings.map((a): OwnerRequest => ({
      id: `v-${a.id}`, kind: 'viewing', ownerId: String(user.id), propertyId: listingProp(a.listing?.id), studentId: addStudent(a.tenant),
      preferredDate: day(a.starts_at), preferredTime: new Date(a.starts_at).toTimeString().slice(0, 5), occupants: 1, message: same(a.note),
      submittedAt: day(a.created_at), status: VIEW_STATUS[a.status], apiStatus: a.status, proposedBy: a.proposed_by, proposedByMe: a.proposed_by === user.id,
      startsAt: a.starts_at, endsAt: a.ends_at, listingApiId: a.listing?.id, bookingApiId: a.booking_id ?? undefined, tenantApiId: a.tenant?.id,
    })),
  ];

  const rentalRecords: OwnerRental[] = rentals.map((r) => ({
    id: String(r.id), ownerId: String(user.id), propertyId: r.property ? String(r.property.id) : listingProp(r.listing?.id), ...rentableIds(r.rentable.type, r.rentable.id),
    studentId: addStudent(r.student), sourceRequestId: r.booking_id ? `b-${r.booking_id}` : undefined, startDate: r.start_date, endDate: r.end_date ?? r.start_date,
    monthlyRent: num(r.price), deposit: num(r.deposit), status: r.status === 'ended' ? 'completed' : r.status, agreementSigned: true, createdAt: day(r.created_at),
    notes: r.cancellation_note ?? undefined,
  }));
  const rentalById = new Map(rentalRecords.map((r) => [r.id, r]));

  const paymentRecords: PaymentRecord[] = payments.filter((p) => p.status !== 'cancelled').map((p) => {
    const r = rentalById.get(String(p.rental_id));
    const paid = p.status === 'paid';
    return {
      id: String(p.id), ownerId: String(user.id), rentalId: String(p.rental_id), studentId: r?.studentId ?? '', propertyId: r?.propertyId ?? '',
      amountDue: num(p.amount), amountPaid: paid ? num(p.amount) : 0, dueDate: p.due_date, paidDate: p.paid_at ? day(p.paid_at) : undefined,
      period: (p.period.start ?? p.due_date).slice(0, 7), method: p.method ?? undefined, status: paid ? 'paid' : p.status === 'overdue' ? 'overdue' : 'pending',
      isDemo: false, notes: p.status === 'pending_confirmation' ? `Reported as paid by the student${p.reference ? ` (ref. ${p.reference})` : ''} — confirm or reject.` : p.note ?? undefined,
      apiStatus: p.status,
    } as PaymentRecord;
  });

  const maint: OwnerMaintenance[] = maintenance.map((m) => ({
    id: String(m.id), ownerId: String(user.id), propertyId: String(m.property_id), roomId: m.room_id ? ids.room(m.room_id) : undefined, bedId: m.bed_id ? ids.bed(m.bed_id) : undefined,
    studentId: addStudent(m.student), title: same(m.title), description: same(m.description), priority: 'medium',
    status: m.status === 'pending' ? 'new' : m.status, submittedAt: day(m.created_at), images: [],
    attachments: (m.attachments ?? []).map((a) => ({ id: a.id, name: a.original_name, mime: a.mime_type, size: a.size_bytes })),
    assignedTo: m.assigned_to?.name ?? null,
    notes: [
      ...(m.comments ?? []).map((c) => ({ id: `c${c.id}`, kind: c.author?.id === user.id ? 'internal' : 'student', text: `${c.author?.id === user.id ? '' : `${c.author?.name ?? ''}: `}${c.body}`, at: day(c.created_at) })),
      ...(m.resolution_note ? [{ id: 'res', kind: 'resolution', text: m.resolution_note, at: day(m.resolved_at) }] : []),
      ...(m.rejection_reason ? [{ id: 'rej', kind: 'resolution', text: m.rejection_reason, at: day(m.updated_at) }] : []),
    ],
    resolvedAt: m.resolved_at ? day(m.resolved_at) : undefined, category: m.category,
  }));

  // Reviews of the owner's published listings (public endpoint; every page of every published listing — Stage B G7).
  // Failures are recorded in `failures` and shown by the portal's LoadState.
  const reviews: Review[] = [];
  const seen = new Set<number>();
  await Promise.all(listings.filter((l) => l.status === 'published').map(async (l) => {
    const pid = Object.entries(unitOf).find(([, un]) => un?.id === l.unit_id)?.[0];
    if (!pid) return;
    // A published listing that is not publicly visible (e.g. its unit is not active) has no public reviews page:
    // the public endpoint answers 404, which means "no public reviews", not a load failure (Stage B G14, owner decision).
    // Every other error is still recorded and shown.
    const reviewsOrNone = fetchListingReviews(l.slug, true).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 404) return { data: [], average: null, count: 0 };
      throw e;
    });
    const r = await tracked(failures, 'reviews', reviewsOrNone, null);
    r?.data.forEach((x) => { if (seen.has(x.id)) return; seen.add(x.id); reviews.push({ id: String(x.id), ownerId: String(user.id), propertyId: pid, studentId: addStudent(x.author ? { id: x.author.id, name: x.author.name } : null),
      rating: x.rating, date: day(x.created_at), isDemo: false, text: same(x.comment), response: null }); });
  }));

  const notifs: OwnerNotif[] = (notifPage?.items ?? []).map((n) => toOwnerNotif(n, user.id));

  const name = user.landlord_profile?.display_name || user.name || `${u.first} ${u.last}`;
  const db: OwnerDB = {
    owner: { id: String(user.id), name: same(name), email: user.email, phone: user.phone ?? '', address: L('', ''), ownerType: 'individual',
      verified: user.landlord_profile?.verification_status === 'verified', memberSince: day(user.created_at), avatarInitials: initials(name) },
    students: [...students.values()], properties, rooms, beds, requests, rentals: rentalRecords, payments: paymentRecords, maintenance: maint,
    reviews, notifications: notifs, notifMeta: notifPage?.meta, dashboard, activities: [],
  };
  return { db, failures };
}
