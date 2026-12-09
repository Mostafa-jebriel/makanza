/* ==========================================================
   Student portal ← Laravel API. Builds the portal's PortalDB from the student's own records:
   /me + /tenant/student-profile, /tenant/rentals, /tenant/rent-payments, /tenant/bookings,
   /tenant/appointments, /tenant/maintenance-requests, /notifications.
   Roommates have no endpoint yet (left empty).
   ========================================================== */
import { L, type LText } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import { getStudentProfile, me } from '@/lib/api/auth';
import { tenantAppointments, tenantBookings, type ApiAppointment, type ApiBooking } from '@/lib/api/bookings';
import { num, tracked, type LoadFailure } from '@/lib/api/client';
import { fetchListing } from '@/lib/api/listings';
import { fetchNotificationsPage, tenantDashboard, tenantMaintenance, tenantPayments, tenantRentals, type ApiMaintenance, type ApiNotification, type ApiRentPayment, type ApiRental } from '@/lib/api/portal';
import type { Landlord, Maintenance, MaintCategory, NotifCat, Payment, PortalDB, PortalNotif, PortalRequest, Property, Rental, RequestStatus, Student } from './types';

const same = (s?: string | null): LText => L(s ?? '', s ?? '');
const day = (iso?: string | null) => (iso ?? '').slice(0, 10);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase() || '?';

function toRental(r: ApiRental, studentId: string): Rental {
  return {
    id: String(r.id), studentId, propertyId: r.listing?.slug ?? `prop-${r.property?.id ?? r.id}`, ownerId: `owner-${r.owner?.id ?? 0}`,
    room: { name: same(r.listing?.title ?? r.property?.title), type: r.rentable.type === 'bed' ? 'shared' : 'private', bathroom: 'shared', note: L('', '') },
    bed: r.rentable.type === 'bed' ? String(r.rentable.id) : null,
    start: r.start_date, end: r.end_date ?? r.start_date, rent: num(r.price), deposit: num(r.deposit),
    // The API `ended` status is shown as RENTAL_STATUS.completed (labelled “Ended”). The rental resource has no agreement
    // field, so `agreementSigned` is not shown (contracts have their own screen — Stage B G5).
    status: r.status === 'ended' ? 'completed' : r.status, agreementSigned: false,
    sourceRequestId: r.booking_id ? `b-${r.booking_id}` : undefined,
    cancelNote: r.cancellation_note ? same(r.cancellation_note) : undefined,
    cancelReason: r.cancellation_reason_code ?? undefined,
    listingId: r.listing?.id,
    propertyApiId: r.property?.id, ownerApiId: r.owner?.id,
    rentable: r.rentable,
  };
}

function toPayment(p: ApiRentPayment): Payment {
  const paid = p.status === 'paid';
  return {
    id: String(p.id), ref: `P-${p.id}`, rentalId: String(p.rental_id), kind: p.kind === 'deposit' ? 'deposit' : 'rent',
    period: p.period.start ? p.period.start.slice(0, 7) : null, amountDue: num(p.amount), amountPaid: paid ? num(p.amount) : 0,
    dueDate: p.due_date, paidDate: p.paid_at ? day(p.paid_at) : null, method: p.method,
    status: paid ? 'paid' : p.status === 'overdue' ? 'overdue' : 'pending',
    notes: same(p.status === 'pending_confirmation' ? `Reported as paid — waiting for the owner to confirm. ${p.note ?? ''}`.trim() : p.note), receipt: paid,
    apiStatus: p.status, collectedViaPlatform: p.collected_via_platform,
  };
}

const BOOKING_STATUS: Record<ApiBooking['status'], RequestStatus> = { pending: 'new', accepted: 'accepted', rejected: 'rejected', cancelled: 'cancelled', completed: 'completed' };
const VIEWING_STATUS: Record<ApiAppointment['status'], RequestStatus> = { proposed: 'under_review', confirmed: 'accepted', completed: 'completed', cancelled: 'cancelled', no_show: 'no_show' };
/** A booking the expiry job cancelled is `cancelled` with `cancel_reason_code: 'expired'` (there is no expired status). */
export const bookingStatus = (b: Pick<ApiBooking, 'status' | 'cancel_reason_code'>): RequestStatus =>
  b.status === 'cancelled' && b.cancel_reason_code === 'expired' ? 'expired' : BOOKING_STATUS[b.status];

export function bookingRequest(b: ApiBooking): PortalRequest {
  const st = bookingStatus(b);
  const history: [RequestStatus, string][] = (b.history ?? []).map((h) => [BOOKING_STATUS[h.to_status as ApiBooking['status']] ?? 'new', day(h.created_at)]);
  return {
    id: `b-${b.id}`, kind: 'booking', propertyId: b.listing?.slug ?? '', submittedAt: day(b.created_at), preferredDate: b.desired_move_in ?? '',
    durationMonths: b.stay_length_periods ?? undefined, occupants: b.occupants ?? 1, message: same(b.message), status: st,
    rentalLink: b.rental_id ? String(b.rental_id) : undefined,
    ownerResponse: b.response_note ? { text: same(b.response_note), at: day(b.responded_at) } : null,
    history: history.length ? history : [[st, day(b.created_at)]], unit: String(b.rentable.id),
    apiStatus: b.status, cancelNote: b.cancel_note ? same(b.cancel_note) : undefined,
  };
}

function viewingRequest(a: ApiAppointment, myId: number): PortalRequest {
  const st = VIEWING_STATUS[a.status];
  const start = new Date(a.starts_at);
  return {
    id: `v-${a.id}`, kind: 'viewing', propertyId: a.listing?.slug ?? '', submittedAt: day(a.created_at), preferredDate: day(a.starts_at),
    preferredTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`, occupants: 1,
    message: same(a.note), status: st, ownerResponse: a.cancellation_reason ? { text: same(a.cancellation_reason), at: day(a.cancelled_at) } : null,
    history: [[st, day(a.confirmed_at ?? a.cancelled_at ?? a.created_at)]],
    apiStatus: a.status, proposedByMe: a.proposed_by === myId,
  };
}

const CATS: MaintCategory[] = ['electricity', 'plumbing', 'furniture', 'ac', 'internet', 'cleaning', 'other'];
const MAINT_STATUS = { pending: 'new', in_progress: 'in_progress', resolved: 'resolved', rejected: 'rejected' } as const;

function toMaintenance(m: ApiMaintenance, myId: number): Maintenance {
  const status = MAINT_STATUS[m.status];
  const ownerReply = m.resolution_note ?? m.rejection_reason ?? (m.comments ?? []).filter((c) => c.author?.id !== myId).at(-1)?.body ?? null;
  return {
    id: String(m.id), rentalId: String(m.rental_id), space: L('', ''), category: (CATS as string[]).includes(m.category) ? (m.category as MaintCategory) : 'other',
    title: same(m.title), description: same(m.description), priority: 'medium', status, submittedAt: day(m.created_at), images: [], notes: L('', ''),
    ownerResponse: ownerReply ? { text: same(ownerReply), at: day(m.resolved_at ?? m.updated_at) } : null,
    history: [
      { s: 'new' as const, at: m.created_at.slice(0, 16).replace('T', ' ') },
      ...(m.comments ?? []).map((c) => ({ s: 'follow' as const, at: c.created_at.slice(0, 16).replace('T', ' '), note: same(`${c.author?.id === myId ? '' : `${c.author?.name ?? ''}: `}${c.body}`) })),
      ...(status !== 'new' ? [{ s: status, at: (m.resolved_at ?? m.updated_at).slice(0, 16).replace('T', ' ') }] : []),
    ],
    attachments: (m.attachments ?? []).map((a) => ({ id: a.id, name: a.original_name, mime: a.mime_type, size: a.size_bytes })),
  };
}

function notifCat(type: string | null): NotifCat {
  const t = type ?? '';
  if (/payment/.test(t)) return /reminder|due|overdue/.test(t) ? 'rent_reminder' : 'payment_update';
  if (/refund/.test(t)) return 'payment_update';
  if (/maintenance/.test(t)) return 'maintenance';
  if (/rental|booking|appointment|contract/.test(t)) return 'rental';
  if (/message|conversation/.test(t)) return 'owner_message';
  return 'system';
}
function notifLink(n: ApiNotification): string | null {
  const d = n.data ?? {};
  if (d.maintenance_request_id) return `maintenance/${d.maintenance_request_id}`;
  if (d.rent_payment_id) return `payments/${d.rent_payment_id}`;
  if (d.rental_id) return `rental-history/${d.rental_id}`;
  if (d.booking_id) return `requests/b-${d.booking_id}`;
  if (d.appointment_id) return `requests/v-${d.appointment_id}`;
  return null;
}
export const toNotif = (n: ApiNotification): PortalNotif => ({
  id: n.id, cat: notifCat(n.type), read: !!n.read_at, at: n.created_at.slice(0, 19), link: notifLink(n),
  title: same(n.title ?? n.type ?? ''), body: same(n.body),
});

/**
 * Everything the student portal shows, read from the API. `/me` failing rejects the whole load. Any other
 * section that fails is reported in `failures` (and left empty) so the portal can say what is missing.
 */
export async function loadStudentPortal(u: SessionUser): Promise<{ db: PortalDB; failures: LoadFailure[] }> {
  const failures: LoadFailure[] = [];
  const list = <T,>(section: string, p: Promise<T[]>) => tracked(failures, section, p, [] as T[]);
  const [user, profile, rentals, payments, bookings, viewings, maintenance, notifPage, dashboard] = await Promise.all([
    me(), tracked(failures, 'student_profile', getStudentProfile(), null), list('rentals', tenantRentals()), list('payments', tenantPayments()), list('bookings', tenantBookings()),
    list('viewings', tenantAppointments()), list('maintenance', tenantMaintenance()), tracked(failures, 'notifications', fetchNotificationsPage(1), null),
    tracked(failures, 'dashboard', tenantDashboard(), null),
  ]);
  const name = user.name ?? `${u.first} ${u.last}`;
  const profileFailed = failures.some((f) => f.section === 'student_profile');
  const student: Student = {
    id: String(user.id), name: same(name), initials: initials(name), photo: user.avatar_path, email: user.email,
    phone: user.phone ?? '', phoneVerified: false, university: profile?.university?.slug ?? '', faculty: same(profile?.faculty?.name),
    year: profile?.year_of_study ?? 0, studentId: profile?.student_number ?? '', address: L('', ''),
    emergency: { name: '', relation: '', phone: '' }, memberSince: day(user.created_at),
    // `undefined` when the profile request failed (reported in `failures`), `null` when there is none yet.
    profile: profileFailed ? undefined : profile ? {
      universityId: profile.university?.id ?? null, universityName: profile.university?.name ?? '',
      facultyId: profile.faculty?.id ?? null, facultyName: profile.faculty?.name ?? '',
      studentNumber: profile.student_number ?? '', year: profile.year_of_study, verification: profile.verification_status, complete: profile.is_complete,
    } : null,
  };

  // Property cards for every listing the student rented or requested (cover photo when still published).
  const props: Record<string, Property> = {};
  const landlords: Record<string, Landlord> = {};
  const slugs = new Map<string, string>();
  rentals.forEach((r) => {
    if (r.listing) slugs.set(r.listing.slug, r.listing.title); else if (r.property) slugs.set(`prop-${r.property.id}`, r.property.title);
    if (r.owner) landlords[`owner-${r.owner.id}`] = { id: `owner-${r.owner.id}`, name: same(r.owner.name), initials: initials(r.owner.name), phone: null, email: null, whatsapp: false, verified: false, reply: L('', '') };
  });
  bookings.forEach((b) => b.listing && slugs.set(b.listing.slug, b.listing.title));
  viewings.forEach((a) => a.listing && slugs.set(a.listing.slug, a.listing.title));
  const ownerOf = new Map(rentals.filter((r) => r.listing && r.owner).map((r) => [r.listing!.slug, `owner-${r.owner!.id}`]));
  await Promise.all([...slugs].map(async ([slug, title]) => {
    // null = no longer published (404); other failures are reported.
    const l = slug.startsWith('prop-') ? null : await tracked(failures, 'listing_details', fetchListing(slug), null);
    props[slug] = {
      id: slug, listingId: l ? slug : undefined, ownerId: ownerOf.get(slug) ?? '', type: l?.type ?? '', area: l?.areaLabel?.en ?? '', university: '',
      name: l?.title ?? same(title), address: l?.areaLabel ?? L('', ''), description: l?.desc ?? L('', ''), facilities: l?.amen ?? [],
      photos: (l?.imgs ?? ['hero']) as Property['photos'], rules: [], sharedSpaces: [],
    };
  }));

  const db: PortalDB = {
    student, landlords, properties: props,
    rentals: rentals.map((r) => toRental(r, student.id)),
    roommates: [],
    payments: payments.filter((p) => p.status !== 'cancelled').map(toPayment),
    requests: [...bookings.map(bookingRequest), ...viewings.map((a) => viewingRequest(a, user.id))],
    maintenance: maintenance.map((m) => toMaintenance(m, user.id)),
    notifications: (notifPage?.items ?? []).map(toNotif),
    notifMeta: notifPage?.meta,
    dashboard,
  };
  return { db, failures };
}
