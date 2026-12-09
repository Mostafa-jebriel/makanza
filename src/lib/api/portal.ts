/* Rentals, rent payments, maintenance, notifications and reviews shared by the student and owner portals. */
import { api, apiAll, apiData, type Money } from './client';
import type { ApiHistory } from './bookings';

export interface ApiRental {
  id: number; status: 'upcoming' | 'active' | 'ended' | 'cancelled'; booking_id: number | null;
  listing: { id: number; slug: string; title: string } | null; property: { id: number; title: string } | null; unit_id: number | null;
  rentable: { type: string; id: number }; student: { id: number; name: string } | null; owner: { id: number; name: string } | null;
  start_date: string; end_date: string | null; occupants_count: number | null; price: Money; rental_period: string; deposit: Money | null;
  activated_at: string | null; ended_at: string | null; cancellation_reason_code: string | null; cancellation_note: string | null; cancelled_at: string | null;
  history?: ApiHistory[]; created_at: string;
}
export interface ApiRentPayment {
  id: number; rental_id: number; kind: string; period: { start: string | null; end: string | null }; due_date: string; amount: Money;
  status: 'due' | 'pending_confirmation' | 'paid' | 'overdue' | 'cancelled'; paid_at: string | null; method: string | null; reference: string | null;
  collected_via_platform: boolean; reported_at: string | null; confirmed_at: string | null; overdue_at: string | null; note: string | null; created_at: string;
}
export interface ApiMaintenance {
  id: number; rental_id: number; property_id: number; unit_id: number | null; room_id: number | null; bed_id: number | null;
  student: { id: number; name: string } | null; category: string; title: string; description: string;
  status: 'pending' | 'in_progress' | 'resolved' | 'rejected'; assigned_to: { id: number; name: string } | null; assigned_at: string | null;
  resolution_note: string | null; rejection_reason: string | null; resolved_at: string | null;
  comments?: { id: number; author: { id: number; name: string } | null; body: string; created_at: string }[];
  attachments?: { id: number; original_name: string; mime_type: string; size_bytes: number; created_at: string }[];
  created_at: string; updated_at: string;
}
export interface ApiNotification { id: string; type: string | null; title: string | null; body: string | null; data: Record<string, unknown>; read_at: string | null; created_at: string }

/* ---- notifications (any signed-in user) ---- */
/** Paging info of the notification list; `unread` is the server's `meta.unread_count` (all pages). */
export interface NotifMeta { page: number; lastPage: number; total: number; unread: number }
/** One page of `GET /notifications` (newest first, 50 per page). */
export async function fetchNotificationsPage(page = 1): Promise<{ items: ApiNotification[]; meta: NotifMeta }> {
  const r = await api<{ data: ApiNotification[]; meta: { current_page: number; last_page: number; total: number; unread_count: number } }>('/notifications', { query: { page, per_page: 50 } });
  return { items: r.data, meta: { page: r.meta.current_page, lastPage: r.meta.last_page, total: r.meta.total, unread: r.meta.unread_count } };
}
export const readNotification = (id: string) => api(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
export const readAllNotifications = () => api('/notifications/read-all', { method: 'POST' });

/* ---- student ---- */
export const tenantRentals = () => apiAll<ApiRental>('/tenant/rentals');
export const tenantPayments = () => apiAll<ApiRentPayment>('/tenant/rent-payments');
export const reportPaid = (id: number, b: { paid_at?: string; method?: string; reference?: string }) =>
  apiData<ApiRentPayment>(`/tenant/rent-payments/${id}/report-paid`, { method: 'POST', body: b });
export const tenantMaintenance = () => apiAll<ApiMaintenance>('/tenant/maintenance-requests');
export const createTenantMaintenance = (b: { rental_id: number; category: string; title: string; description: string; room_id?: number; bed_id?: number }) =>
  apiData<ApiMaintenance>('/tenant/maintenance-requests', { method: 'POST', body: b });
export const commentTenantMaintenance = (id: number, body: string) => api(`/tenant/maintenance-requests/${id}/comments`, { method: 'POST', body: { body } });
export const attachTenantMaintenance = (id: number, file: File) => {
  const fd = new FormData(); fd.append('file', file);
  return api(`/tenant/maintenance-requests/${id}/attachments`, { method: 'POST', body: fd });
};

/* ---- owner ---- */
export const landlordRentals = () => apiAll<ApiRental>('/landlord/rentals');
export const endRental = (id: number) => apiData<ApiRental>(`/landlord/rentals/${id}/end`, { method: 'POST' });
export const cancelTenantRental = (id: number, reason_code: string, note?: string) => apiData<ApiRental>(`/tenant/rentals/${id}/cancel`, { method: 'POST', body: { reason_code, note } });
export const cancelLandlordRental = (id: number, reason_code: string, note?: string) => apiData<ApiRental>(`/landlord/rentals/${id}/cancel`, { method: 'POST', body: { reason_code, note } });
export const landlordPayments = () => apiAll<ApiRentPayment>('/landlord/rent-payments');
export const confirmPayment = (id: number) => apiData<ApiRentPayment>(`/landlord/rent-payments/${id}/confirm`, { method: 'POST' });
export const rejectPaymentReport = (id: number, note: string) => apiData<ApiRentPayment>(`/landlord/rent-payments/${id}/reject`, { method: 'POST', body: { note } });
/** `PATCH /landlord/rent-payments/{id}` — adjusts a payment's schedule. The API accepts it only while the payment is `due`
 * (otherwise 422 `invalid_transition`); `amount` is a decimal string (up to 3 decimals, must be > 0 → else 422 `invalid_amount`); `note` ≤ 500 chars or null. */
export const updatePaymentSchedule = (id: number, b: { due_date?: string; amount?: string; note?: string | null }) =>
  apiData<ApiRentPayment>(`/landlord/rent-payments/${id}`, { method: 'PATCH', body: b });
export const landlordMaintenance = () => apiAll<ApiMaintenance>('/landlord/maintenance-requests');
export const maintenanceTransition = (id: number, action: 'start' | 'resolve' | 'reject', body?: { note?: string; reason?: string }) =>
  apiData<ApiMaintenance>(`/landlord/maintenance-requests/${id}/${action}`, { method: 'POST', body });
export const commentLandlordMaintenance = (id: number, body: string) => api(`/landlord/maintenance-requests/${id}/comments`, { method: 'POST', body: { body } });
export const attachLandlordMaintenance = (id: number, file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return api(`/landlord/maintenance-requests/${id}/attachments`, { method: 'POST', body: fd });
};

/* ---- maintenance attachments (private files streamed by the API) ---- */
/** Accepted by the API: JPEG, PNG, WebP images and PDF, up to `media.max_size_kb` (5 MB by default). */
export const MAINT_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const MAINT_FILE_MAX_BYTES = 5 * 1024 * 1024;
export const maintAttachmentPath = (role: 'tenant' | 'landlord', attachmentId: number) => `/${role}/maintenance-attachments/${attachmentId}/download`;

/* ---- reviews (own) ---- */
export interface ApiOwnReview { id: number; rental_id: number; author: { id: number; name: string } | null; reviewable_type: string; reviewable_id: number; rating: number; comment: string | null; status: string; created_at: string }
export const ownReviews = () => apiAll<ApiOwnReview>('/reviews');
/** Create a review (`POST /reviews`): student → property or its owner (`user`) of an active/ended rental; 409 `duplicate_review`. */
export const createReview = (b: { rental_id: number; reviewable_type: 'property' | 'user'; reviewable_id: number; rating: number; comment?: string | null }) =>
  apiData<ApiOwnReview>('/reviews', { method: 'POST', body: b });
export const updateReview = (id: number, b: { rating?: number; comment?: string | null }) => apiData<ApiOwnReview>(`/reviews/${id}`, { method: 'PATCH', body: b });
export const deleteReview = (id: number) => api(`/reviews/${id}`, { method: 'DELETE' });

/* ---- dashboards (INT-09): server counts for the overview screens (`Tenant/` and `Landlord/DashboardController`) ---- */
type Counts = Record<string, number>;
export interface PlaceCounts { total: number; available: number; reserved: number; occupied: number }
export interface TenantDashboard {
  bookings: Counts; rentals: Counts;
  appointments: { upcoming: number };
  payments: { due: number; overdue: number; next: { id: number; due_date: string | null; amount: Money; status: string } | null };
  commissions: { due: { currency: string; count: number; amount: string }[] };
}
export interface LandlordDashboard {
  properties: { total: number; by_approval: Counts };
  rentables: { unit: PlaceCounts; room: PlaceCounts; bed: PlaceCounts };
  listings: Counts; bookings: Counts;
  appointments: { upcoming: number };
  payments: { due: number; overdue: number; pending_confirmation: number };
}
export const tenantDashboard = () => apiData<TenantDashboard>('/tenant/dashboard');
export const landlordDashboard = () => apiData<LandlordDashboard>('/landlord/dashboard');
/** All rentable places (whole units, rooms and beds) added together. */
export const placeTotals = (d: LandlordDashboard): PlaceCounts =>
  (['unit', 'room', 'bed'] as const).reduce((s, k) => ({ total: s.total + d.rentables[k].total, available: s.available + d.rentables[k].available, reserved: s.reserved + d.rentables[k].reserved, occupied: s.occupied + d.rentables[k].occupied }), { total: 0, available: 0, reserved: 0, occupied: 0 });


/* ---- 8.3 student commission + coupon: GET /tenant/commissions, POST /tenant/coupons/redeem ---- */
export interface ApiTenantCommission {
  id: number; rental_id: number; amount: Money; discount: Money; coupon_code: string | null;
  status: 'due' | 'collected' | 'waived'; due_date: string | null; created_at: string | null;
}
export const tenantCommissions = (status?: 'due' | 'collected' | 'waived') => apiAll<ApiTenantCommission>('/tenant/commissions', status ? { 'filter[status]': status } : {});
export const redeemCoupon = (code: string, commissionId: number) => apiData<ApiTenantCommission>('/tenant/coupons/redeem', { method: 'POST', body: { code, commission_id: commissionId } });

/* ---- 8.4 referral: GET /me/referral (code created on first call) ---- */
export interface MyReferral {
  code: string; is_active: boolean;
  counts: { pending: number; qualified: number; rewarded: number; rejected: number };
  rewards: { code: string; discount_type: 'fixed' | 'percent'; value: string; currency_code: string | null; valid_until: string | null; used: boolean; status: 'active' | 'disabled' }[];
}
export const myReferral = () => apiData<MyReferral>('/me/referral');
