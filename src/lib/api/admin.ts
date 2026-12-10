/* Admin (staff) API — task 3.1, decision D71: only the Phase 6 Stage AC admin screens.
   Routes: `routes/api/v1.php` admin prefix (permission-gated; Laravel is the security boundary).
   - 6.11 reviews:      GET /admin/reviews (filter[status|reviewable_type|reported]), POST hide{reason}/restore, DELETE
   - 6.06 reports:      GET /admin/reports (filter[status|reportable_type]); GET show moves open → reviewing; POST resolve{note}/dismiss{note?}
   - 6.16 maintenance:  GET /admin/maintenance-requests; POST start/resolve{note}/reject{reason}/assign{assignee_id}/comments{body}
   - 6.18 support:      GET /admin/support-cases (index is filtered by the caller's view permissions); POST messages{body,is_internal}/status{status,note}/assign{assignee_id}
   Everything else under /admin stays in roadmap 7.3/7.7 (Stage D). */
import type { ApiAppointment, ApiBooking } from './bookings';
import type { ApiContract } from './contracts';
import type { ApiRental, ApiRentPayment } from './portal';
import type { ApiRefund } from './refunds';
import { api, apiAll, apiData, apiPage, type Money } from './client';
import type { ApiMaintenance } from './portal';
import type { ApiSupportCase, ApiSupportMessage, SupportStatus } from './support';
import type { ReportReason, ReportTarget } from './reports';

type Who = { id: number; name: string } | null;

/* ---- 6.11 reviews ---- */
export type AdminReviewStatus = 'published' | 'hidden';
export interface ApiAdminReview {
  id: number; rental_id: number | null; author: Who; reviewable_type: 'property' | 'user'; reviewable_id: number;
  rating: number; comment: string | null; status: AdminReviewStatus; created_at: string; updated_at: string;
}
export const adminReviews = (filter: { status?: AdminReviewStatus; reported?: boolean } = {}) =>
  apiAll<ApiAdminReview>('/admin/reviews', { 'filter[status]': filter.status, 'filter[reported]': filter.reported });
export const hideReview = (id: number, reason: string) => apiData<ApiAdminReview>(`/admin/reviews/${id}/hide`, { method: 'POST', body: { reason } });
export const restoreReview = (id: number) => apiData<ApiAdminReview>(`/admin/reviews/${id}/restore`, { method: 'POST' });
export const deleteReview = (id: number) => api(`/admin/reviews/${id}`, { method: 'DELETE' });

/* ---- 6.06 abuse reports ---- */
export type AbuseStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export interface ApiAdminReport {
  id: number; reportable_type: ReportTarget; reportable_id: number; reason: ReportReason; details: string | null; status: AbuseStatus;
  reporter: Who; handled_by: Who; handled_at: string | null; resolution_note: string | null; created_at: string; updated_at: string;
}
export const adminReports = () => apiAll<ApiAdminReport>('/admin/reports');
/** Opening a report: the backend moves `open` → `reviewing` (audited). */
export const adminReport = (id: number) => apiData<ApiAdminReport>(`/admin/reports/${id}`);
export const resolveReport = (id: number, note: string) => apiData<ApiAdminReport>(`/admin/reports/${id}/resolve`, { method: 'POST', body: { note } });
export const dismissReport = (id: number, note?: string) => apiData<ApiAdminReport>(`/admin/reports/${id}/dismiss`, { method: 'POST', body: note ? { note } : {} });

/* ---- 6.16 maintenance ---- */
export interface ApiMaintComment { id: number; author: Who; body: string; created_at: string }
export const adminMaintenance = () => apiAll<ApiMaintenance>('/admin/maintenance-requests');
export const adminMaintenanceOne = (id: number) => apiData<ApiMaintenance>(`/admin/maintenance-requests/${id}`);
export const maintStart = (id: number) => apiData<ApiMaintenance>(`/admin/maintenance-requests/${id}/start`, { method: 'POST' });
export const maintResolve = (id: number, note: string) => apiData<ApiMaintenance>(`/admin/maintenance-requests/${id}/resolve`, { method: 'POST', body: { note } });
export const maintReject = (id: number, reason: string) => apiData<ApiMaintenance>(`/admin/maintenance-requests/${id}/reject`, { method: 'POST', body: { reason } });
/** Assignee must be the property owner or staff with `maintenance.manage`. */
export const maintAssign = (id: number, assigneeId: number) => apiData<ApiMaintenance>(`/admin/maintenance-requests/${id}/assign`, { method: 'POST', body: { assignee_id: assigneeId } });
export const maintComment = (id: number, body: string) => apiData<ApiMaintComment>(`/admin/maintenance-requests/${id}/comments`, { method: 'POST', body: { body } });
export const maintAttachmentPath = (id: number) => `/admin/maintenance-attachments/${id}/download`;

/* ---- 6.18 support cases ---- */
export type ApiAdminSupportCase = ApiSupportCase & { assigned_to: Who; assigned_at: string | null };
export const adminSupportCases = () => apiAll<ApiAdminSupportCase>('/admin/support-cases');
export const adminSupportCase = (id: number) => apiData<ApiAdminSupportCase>(`/admin/support-cases/${id}`);
export const supportMessage = (id: number, body: string, isInternal: boolean) =>
  apiData<ApiSupportMessage>(`/admin/support-cases/${id}/messages`, { method: 'POST', body: { body, is_internal: isInternal } });
/** `open` cannot be chosen; resolve needs open/in_progress (dispute: note required); close needs not-closed; in_progress from open/resolved. */
export const supportSetStatus = (id: number, status: Exclude<SupportStatus, 'open'>, note?: string) =>
  apiData<ApiAdminSupportCase>(`/admin/support-cases/${id}/status`, { method: 'POST', body: note ? { status, note } : { status } });
/** Assignee must hold the case type's manage permission. */
export const supportAssign = (id: number, assigneeId: number) => apiData<ApiAdminSupportCase>(`/admin/support-cases/${id}/assign`, { method: 'POST', body: { assignee_id: assigneeId } });
export const adminSupportAttachmentPath = (id: number) => `/admin/support-attachments/${id}/download`;

/* ---- 7.1 dashboard (`GET /admin/dashboard`, `GET /admin/dashboard/growth`, both `dashboard.view`) ----
   `revenue`/`warnings` only with `dashboard.financial`; `recent_activity` only with `audit_logs.view` (D77).
   Aggregates are cached up to 60 s on the server (D53). */
export type RentableCounts = { total: number; available: number; reserved: number; occupied: number };
export interface ApiAdminDashboard {
  users: { students: number; owners: number };
  properties: {
    total: number;
    by_approval: Record<'pending' | 'approved' | 'rejected', number>;
    by_display_status: Record<'available' | 'rented' | 'pending' | 'rejected' | 'inactive', number>;
  };
  rentables: Record<'unit' | 'room' | 'bed', RentableCounts>;
  bookings: Record<'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed', number>;
  listings: { published: number; pending_review: number };
  revenue?: { by_currency: { currency: string; collected: string; count: number }[] };
  warnings?: string[];
  recent_activity?: { id: number; action: string; actor: { id: number; name: string } | null; auditable_type: string; auditable_id: string; created_at: string | null }[];
}
export type GrowthInterval = 'day' | 'week' | 'month';
export interface ApiGrowth {
  interval: GrowthInterval; from: string; to: string;
  series: { period: string; students: number; owners: number; properties: number; bookings: number }[];
}
export const adminDashboard = () => apiData<ApiAdminDashboard>('/admin/dashboard');
export const adminGrowth = (interval: GrowthInterval, from?: string, to?: string) =>
  apiData<ApiGrowth>('/admin/dashboard/growth', { query: { interval, ...(from ? { 'filter[from]': from } : {}), ...(to ? { 'filter[to]': to } : {}) } });

/* ---- 7.2-A users (`/admin/users`: students and owners only; staff are 404) ----
   GET list/detail `users.view`; suspend{reason}/activate `users.manage`; block{reason}/unblock `users.block`.
   `phone`, `student_number`, `contact_phone` are present only with `users.view_sensitive`. */
export type ApiUserStatus = 'active' | 'pending' | 'suspended' | 'deactivated' | 'blocked';
export interface ApiAdminUser {
  id: number; name: string; email: string; role: 'tenant' | 'landlord'; status: ApiUserStatus;
  email_verified: boolean; locale: string; phone?: string | null; created_at: string | null;
  student_profile?: {
    university: { id: number; name: string } | null; faculty: { id: number; name: string } | null;
    year_of_study: number | null; student_number?: string | null; verification_status: string; verified_at: string | null;
  };
  landlord_profile?: { display_name: string | null; contact_email: string | null; contact_phone?: string | null; verification_status: string };
  status_history?: { from: string | null; to: string; note: string | null; actor: { id: number; name: string } | null; at: string | null }[];
}
export const adminUsers = (role?: 'tenant' | 'landlord') => apiAll<ApiAdminUser>('/admin/users', { per_page: 50, ...(role ? { 'filter[role]': role } : {}) });
export const adminUser = (id: number) => apiData<ApiAdminUser>(`/admin/users/${id}`);
export const suspendUser = (id: number, reason: string) => apiData<ApiAdminUser>(`/admin/users/${id}/suspend`, { method: 'POST', body: { reason } });
export const activateUser = (id: number) => apiData<ApiAdminUser>(`/admin/users/${id}/activate`, { method: 'POST' });
export const blockUser = (id: number, reason: string) => apiData<ApiAdminUser>(`/admin/users/${id}/block`, { method: 'POST', body: { reason } });
export const unblockUser = (id: number) => apiData<ApiAdminUser>(`/admin/users/${id}/unblock`, { method: 'POST' });

/* ---- 7.2-B invite (`users.create`) and edit (`users.update`) ----
   POST creates a `pending` account and emails a set-password link; PATCH accepts name/phone/locale/role only.
   A role change with active obligations → 409 `user_has_active_obligations`, `errors.obligations` = keys. */
export interface InviteUserInput { name: string; email: string; role: 'tenant' | 'landlord'; phone?: string | null; locale?: 'en' | 'ar' }
export interface UpdateUserInput { name?: string; phone?: string | null; locale?: 'en' | 'ar'; role?: 'tenant' | 'landlord' }
export const inviteUser = (body: InviteUserInput) => apiData<ApiAdminUser>('/admin/users', { method: 'POST', body });
export const deleteUser = (id: number, reason: string | null) => api<void>(`/admin/users/${id}`, { method: 'DELETE', body: reason ? { reason } : {} });
export const updateUser = (id: number, body: UpdateUserInput) => apiData<ApiAdminUser>(`/admin/users/${id}`, { method: 'PATCH', body });

/* ---- 7.2-D activity (`users.view_activity`) and login history (`login_history.view`) ---- */
export type LoginEvent = 'login' | 'logout' | 'failed' | 'token_issued' | 'token_revoked' | 'password_reset' | 'locked_out';
export interface ApiActivityItem {
  source: 'activity' | 'login' | 'status'; name: string; from_status: string | null; note: string | null;
  subject: { type: string; id: number } | null; ip_address: string | null; at: string | null;
}
export interface ApiLoginHistory {
  id: number; event: LoginEvent; guard: string; user: { id: number; name: string; email: string } | null;
  identifier_hash: string | null; ip_address: string | null; user_agent: string | null; request_id: string | null; at: string | null;
}
export const userActivity = (id: number, page = 1) => apiPage<ApiActivityItem>(`/admin/users/${id}/activity`, { per_page: 20, page });
export const loginHistory = (filter: { event?: LoginEvent; user_id?: number } = {}) =>
  apiAll<ApiLoginHistory>('/admin/login-history', { per_page: 50, ...(filter.event ? { 'filter[event]': filter.event } : {}), ...(filter.user_id ? { 'filter[user_id]': filter.user_id } : {}) }, 4);

/* ---- 7.2-E verification queue (`users.verify` / `properties.verify`) ---- */
export type VerificationType = 'student' | 'owner_identity' | 'property_ownership';
export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'needs_info';
export interface ApiVerificationRequest {
  id: number; type: VerificationType; status: VerificationStatus;
  subject: { type: 'user' | 'property'; id: number; name: string | null };
  submitted_by?: { id: number; name: string; email: string }; reviewed_by?: { id: number; name: string } | null;
  reviewed_at: string | null; review_note: string | null; created_at: string | null;
  documents?: { id: number; original_name: string; mime_type: string; size_bytes: number; created_at: string | null }[];
}
export const verificationsOf = (subjectType: 'user' | 'property', subjectId: number) =>
  apiAll<ApiVerificationRequest>('/admin/verification-requests', { per_page: 50, 'filter[subject_type]': subjectType, 'filter[subject_id]': subjectId }, 2);
export const verificationRequest = (id: number) => apiData<ApiVerificationRequest>(`/admin/verification-requests/${id}`);
export const decideVerification = (id: number, action: 'approve' | 'reject' | 'request-info', note: string | null) =>
  apiData<ApiVerificationRequest>(`/admin/verification-requests/${id}/${action}`, { method: 'POST', body: note ? { note } : {} });
export const verificationDocumentPath = (id: number, documentId: number) => `/admin/verification-requests/${id}/documents/${documentId}`;
export const verificationQueue = (type: VerificationType, status: VerificationStatus = 'pending') =>
  apiAll<ApiVerificationRequest>('/admin/verification-requests', { per_page: 50, 'filter[type]': type, 'filter[status]': status }, 4);

/* ---- 7.3 admin properties (`properties.view_all`; approve/reject/revoke `properties.approve`; feature `properties.feature`) ---- */
export interface ApiAdminProperty {
  id: number; title: string; description: string | null;
  property_type: { id: number; key?: string; name?: string }; location: { id: number; name?: string; slug?: string };
  address_line: string | null; status: 'active' | 'archived';
  approval_status: 'pending' | 'approved' | 'rejected'; approval_reviewed_at: string | null; approval_rejection_reason: string | null;
  is_featured: boolean; featured_at: string | null; featured_until?: string | null; featured_campaign_id?: number | null; display_status: string | null;
  landlord?: { id: number; name: string }; units_count?: number;
  amenities?: { id: number; key: string; name: string }[];
  images?: { id: number; url: string; is_cover: boolean; sort_order: number; alt_text?: string | null }[];
  units?: { id: number; name: string; bedrooms: number; bathrooms: number; rental_mode: string; status: string }[];
  created_at: string | null;
}
export const adminProperties = () => apiAll<ApiAdminProperty>('/admin/properties', { per_page: 50 }, 10);
export const adminProperty = (id: number) => apiData<ApiAdminProperty>(`/admin/properties/${id}`);
export const propertyApproval = (id: number, action: 'approve' | 'reject' | 'revoke', reason?: string) =>
  apiData<ApiAdminProperty>(`/admin/properties/${id}/${action}`, { method: 'POST', body: reason ? { reason } : {} });
/** 8.2: featuring takes an optional end (`featured_until`) and an active `featured` campaign (`campaign_id`). */
export const propertyFeature = (id: number, on: boolean, opts?: { featured_until?: string | null; campaign_id?: number | null }) => apiData<ApiAdminProperty>(`/admin/properties/${id}/${on ? 'feature' : 'unfeature'}`, { method: 'POST', body: on ? opts : undefined });

/* ---- 7.3-B admin bookings (`bookings.view_all|requests.view_all`; actions `bookings.manage`) and rentals
   (`rentals.view_all`; end/cancel `rentals.manage`; contracts `contracts.view` / `contracts.review`) ---- */
export const adminBookings = () => apiAll<ApiBooking>('/admin/bookings', { per_page: 50 }, 10);
export const adminBooking = (id: number) => apiData<ApiBooking>(`/admin/bookings/${id}`);
export const bookingAction = (id: number, action: 'accept' | 'reject' | 'cancel', note: string | null) =>
  apiData<ApiBooking>(`/admin/bookings/${id}/${action}`, { method: 'POST', body: note ? { note } : {} });
export const completeBooking = (id: number, body: { start_date: string; end_date: string; occupants_count?: number | null }) =>
  apiData<ApiRental>(`/admin/bookings/${id}/complete`, { method: 'POST', body });
export const adminRentals = () => apiAll<ApiRental>('/admin/rentals', { per_page: 50 }, 10);
export const adminRental = (id: number) => apiData<ApiRental>(`/admin/rentals/${id}`);
export const endRental = (id: number) => apiData<ApiRental>(`/admin/rentals/${id}/end`, { method: 'POST' });
export const cancelRental = (id: number, reason_code: string, note: string | null) =>
  apiData<ApiRental>(`/admin/rentals/${id}/cancel`, { method: 'POST', body: { reason_code, ...(note ? { note } : {}) } });
export const adminRentalContracts = (rentalId: number) => apiAll<ApiContract>(`/admin/rentals/${rentalId}/contracts`);
export const adminContractPath = (id: number) => `/admin/contracts/${id}/download`;
export const reviewContract = (id: number, action: 'approve' | 'reject', note: string | null) =>
  apiData<ApiContract>(`/admin/contracts/${id}/${action}`, { method: 'POST', body: note ? { note } : {} });

/* ---- 7.3-C admin money: rent payments (`payments.view`; record `payments.record`; platform `payments.record_platform`),
   commissions (`commissions.view`; collect/waive/adjust `commissions.manage`), refunds (`refunds.view`; decide `refunds.manage`) ---- */
export interface RentSummaryRow { currency: string; paid: string; outstanding: string; overdue: string }
export interface CommissionSummaryRow { currency: string; status: string; count: number; amount: string }
export interface ApiCommission {
  id: number; rental_id: number; payer_type: 'student' | 'owner' | string; payer_id: number; amount: Money; status: 'due' | 'collected' | 'waived' | string;
  calculation: Record<string, unknown> | null; due_date: string | null; collected_at: string | null; collection_note: string | null;
  waived_at: string | null; waive_reason: string | null; created_at: string;
}
export const adminRentPayments = () => apiAll<ApiRentPayment>('/admin/rent-payments', { per_page: 50 }, 10);
export const rentSummary = () => apiData<RentSummaryRow[]>('/admin/rent-payments/summary');
export const recordRentPayment = (id: number, body: { paid_at: string; method: string; reference?: string; note?: string }) =>
  apiData<ApiRentPayment>(`/admin/rent-payments/${id}/record`, { method: 'POST', body });
export const markPlatformCollected = (id: number) => apiData<ApiRentPayment>(`/admin/rent-payments/${id}/mark-platform-collected`, { method: 'POST' });
export const adminCommissions = () => apiAll<ApiCommission>('/admin/commissions', { per_page: 50 }, 10);
export const commissionSummary = () => apiData<CommissionSummaryRow[]>('/admin/commissions/summary');
export const collectCommission = (id: number, note: string | null) => apiData<ApiCommission>(`/admin/commissions/${id}/collect`, { method: 'POST', body: note ? { note } : {} });
export const waiveCommission = (id: number, reason: string) => apiData<ApiCommission>(`/admin/commissions/${id}/waive`, { method: 'POST', body: { reason } });
export const adjustCommission = (id: number, amount: string, note: string | null) => apiData<ApiCommission>(`/admin/commissions/${id}`, { method: 'PATCH', body: note ? { amount, note } : { amount } });
export const adminRefunds = () => apiAll<ApiRefund>('/admin/refunds', { per_page: 50 }, 10);
export const decideRefund = (id: number, action: 'approve' | 'reject', note: string | null) => apiData<ApiRefund>(`/admin/refunds/${id}/${action}`, { method: 'POST', body: note ? { note } : {} });
export const processRefund = (id: number, reference: string | null) => apiData<ApiRefund>(`/admin/refunds/${id}/process`, { method: 'POST', body: reference ? { reference } : {} });

/* ---- 7.3-D admin viewing appointments, read only (D81; `bookings.view_all|requests.view_all`) ---- */
export const adminAppointments = () => apiAll<ApiAppointment>('/admin/appointments', { per_page: 50 }, 10);

/* ---- 7.3-E broadcasts (`notifications.view`; send/cancel `notifications.send`) ---- */
export interface ApiBroadcast {
  id: number; title: string; body: string; template_id: number | null;
  audience: { roles?: string[]; user_ids?: number[]; university_id?: number; status?: string } | null; channels: string[];
  status: 'draft' | 'scheduled' | 'queued' | 'sending' | 'sent' | 'failed' | 'cancelled' | string;
  scheduled_at: string | null; started_at: string | null; finished_at: string | null; recipients_count: number | null;
  error: string | null; created_by: number | null; created_at: string;
}
export interface ApiDelivery { id: number; user_id: number; channel: string; status: 'queued' | 'sent' | 'failed' | 'skipped' | string; error: string | null; notification_id: string | null; sent_at: string | null }
export const adminBroadcasts = () => apiAll<ApiBroadcast>('/admin/notifications/broadcasts', { per_page: 50 }, 10);
export const broadcastDeliveries = (id: number) => apiAll<ApiDelivery>(`/admin/notifications/broadcasts/${id}/deliveries`, { per_page: 50 }, 20);
export const sendBroadcast = (body: { title: string; body: string; audience: { roles?: string[]; user_ids?: number[] }; channels: string[]; scheduled_at?: string }) =>
  apiData<ApiBroadcast>('/admin/notifications/broadcasts', { method: 'POST', body });
export const cancelBroadcast = (id: number) => apiData<ApiBroadcast>(`/admin/notifications/broadcasts/${id}/cancel`, { method: 'POST' });

/* ---- 7.4 analytics (`analytics.{report}`) and exports (`exports.create`; others' exports `exports.download_all`) ---- */
export type ReportKey = 'users' | 'properties' | 'occupancy' | 'bookings' | 'financial' | 'maintenance';
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';
export interface ReportQuery { from: string; to: string; interval: 'day' | 'week' | 'month'; filters?: Record<string, string | number> }
export type ApiReport = Record<string, unknown> & { report: ReportKey; range: { from: string; to: string; interval: string }; series: Record<string, string | number>[] };
export interface ApiExport {
  id: number; report: ReportKey; format: ExportFormat; filters: Record<string, unknown> | null;
  status: 'queued' | 'processing' | 'ready' | 'failed' | 'expired'; size_bytes: number | null; row_count: number | null; error: string | null;
  requested_by?: { id: number; name: string }; created_at: string; finished_at: string | null; expires_at: string | null;
}
const reportParams = (q: ReportQuery) => ({ 'filter[from]': q.from, 'filter[to]': q.to, interval: q.interval, ...Object.fromEntries(Object.entries(q.filters ?? {}).map(([k, v]) => [`filter[${k}]`, v])) });
export const analyticsReport = (report: ReportKey, q: ReportQuery) => apiData<ApiReport>(`/admin/analytics/${report}`, { query: reportParams(q) });
export const requestExport = (report: ReportKey, format: ExportFormat, q: ReportQuery) =>
  apiData<ApiExport>('/admin/exports', { method: 'POST', body: { report, format, filters: { from: q.from, to: q.to, interval: q.interval, ...(q.filters ?? {}) } } });
export const myExports = () => apiAll<ApiExport>('/admin/exports', { per_page: 50 }, 2);
export const exportDownloadPath = (id: number) => `/admin/exports/${id}/download`;

/* ---- 7.5 staff (`staff.manage`) and roles (`roles.manage`); anti-escalation is enforced by Laravel ---- */
export type ApiStaff = { id: number; name: string; email: string; phone: string | null; locale: string; status: string; roles: string[]; permissions: string[]; last_login_at: string | null; created_at: string };
export type ApiRole = { id: number; name: string; is_system: boolean; permissions: string[]; users_count: number; created_at: string | null };
export type ApiPermission = { name: string; group: string };
export type ApiAuditEntry = { id: number; actor_id: number | null; action: string; auditable_type: string | null; auditable_id: string | null; created_at: string };
export const adminStaff = () => apiAll<ApiStaff>('/admin/staff', { per_page: 50 });
export const inviteStaff = (body: { name: string; email: string; phone?: string; locale?: string; roles: string[] }) => apiData<ApiStaff>('/admin/staff', { method: 'POST', body });
export const updateStaff = (id: number, body: { name?: string; phone?: string | null; locale?: string }) => apiData<ApiStaff>(`/admin/staff/${id}`, { method: 'PATCH', body });
export const suspendStaff = (id: number, reason: string) => apiData<ApiStaff>(`/admin/staff/${id}/suspend`, { method: 'POST', body: { reason } });
export const activateStaff = (id: number) => apiData<ApiStaff>(`/admin/staff/${id}/activate`, { method: 'POST' });
export const setStaffRoles = (id: number, roles: string[]) => apiData<ApiStaff>(`/admin/staff/${id}/roles`, { method: 'PUT', body: { roles } });
export const staffActivity = (id: number) => apiAll<ApiAuditEntry>(`/admin/staff/${id}/activity`, { per_page: 20 }, 1);
export const adminRoles = () => apiData<ApiRole[]>('/admin/roles');
export const adminPermissions = () => apiData<ApiPermission[]>('/admin/permissions');
export const createRole = (name: string, permissions: string[]) => apiData<ApiRole>('/admin/roles', { method: 'POST', body: { name, permissions } });
export const updateRole = (id: number, permissions: string[]) => apiData<ApiRole>(`/admin/roles/${id}`, { method: 'PUT', body: { permissions } });
export const deleteRole = (id: number) => api(`/admin/roles/${id}`, { method: 'DELETE' });

/* ---- 7.6 file catalog (`files.view`; delete `files.delete`, property images and finished exports only). No paths or URLs. ---- */
export type FileKind = 'property_image' | 'contract' | 'verification' | 'maintenance' | 'support' | 'export';
export type ApiFile = {
  kind: FileKind; id: number; name: string; mime_type: string | null; size_bytes: number | null;
  parent: { type: string; id: number }; uploaded_by: { id: number; name: string; email: string } | null;
  status: string | null; expires_at: string | null; deletable: boolean; created_at: string | null;
};
export const adminFiles = (kind?: FileKind) => apiAll<ApiFile>('/admin/files', { per_page: 50, ...(kind ? { 'filter[kind]': kind } : {}) }, 20);
export const deleteFile = (kind: FileKind, id: number) => api(`/admin/files/${kind}/${id}`, { method: 'DELETE' });

/* ---- 7.7 settings (`settings.manage`; commission `settings.commission.manage`; security `settings.security.manage`) and alert subscriptions (`alerts.receive`) ---- */
export type ApiSetting = { key: string; group: string; type: 'boolean' | 'integer' | 'decimal' | 'string' | 'enum' | 'array' | 'object'; value: unknown; is_set: boolean };
export type SettingsScope = 'general' | 'commission' | 'security';
const settingsPath = (s: SettingsScope) => (s === 'general' ? '/admin/settings' : `/admin/settings/${s}`);
export const adminSettings = (scope: SettingsScope, group?: string) => apiData<ApiSetting[]>(settingsPath(scope), group ? { query: { group } } : undefined);
export const saveSettings = (scope: SettingsScope, settings: Record<string, unknown>) => apiData<ApiSetting[]>(settingsPath(scope), { method: 'PUT', body: { settings } });
export type ApiAlertSub = { key: string; label: string; enabled: boolean };
export const alertSubscriptions = () => apiData<ApiAlertSub[]>('/admin/alert-subscriptions');
export const saveAlertSubscriptions = (subscriptions: Record<string, boolean>) => apiData<ApiAlertSub[]>('/admin/alert-subscriptions', { method: 'PUT', body: { subscriptions } });

/* ---- notification templates (matrix 6.20, D83): `notification_templates.manage`; no delete; key/channel/locale fixed after create ---- */
export type ApiTemplate = { id: number; key: string; channel: 'database' | 'email' | 'push'; locale: 'en' | 'ar'; subject: string | null; body: string; is_system: boolean; is_active: boolean; allowed_placeholders: string[]; updated_at: string | null };
export const TEMPLATE_KEYS: Record<string, string[]> = { 'broadcast.announcement': ['name', 'platform_name'], 'booking.requested': ['name', 'listing_title'], 'booking.accepted': ['name', 'listing_title'], 'payment.overdue': ['name', 'amount', 'due_date'] };
export const adminTemplates = () => apiAll<ApiTemplate>('/admin/notification-templates', { per_page: 50 });
export const createTemplate = (body: { key: string; channel: string; locale: string; subject?: string | null; body: string; is_active?: boolean }) => apiData<ApiTemplate>('/admin/notification-templates', { method: 'POST', body });
export const updateTemplate = (id: number, body: { subject?: string | null; body?: string; is_active?: boolean }) => apiData<ApiTemplate>(`/admin/notification-templates/${id}`, { method: 'PATCH', body });

/* ---- 8.1 CMS admin: pages (`cms_pages.manage`), FAQs (`faqs.manage`), banners (`banners.manage`), contact messages (`contact_messages.manage`) ---- */
export type ApiCmsPage = { id: number; key: string; slug: string; type: 'system' | 'custom'; title: string; body: string | null; translations: { ar?: { title?: string | null; body?: string | null } }; status: 'draft' | 'published'; seo_title: string | null; seo_description: string | null; published_at: string | null; updated_at: string | null };
export type ApiAdminFaq = { id: number; question: string; answer: string; translations: { ar?: { question?: string | null; answer?: string | null } }; category: string | null; sort_order: number; is_active: boolean; updated_at: string | null };
export type ApiBanner = { id: number; type: 'banner' | 'promo'; title: string; translations: { ar?: { title?: string | null; alt_text?: string | null } }; image_url: string; alt_text: string | null; link_url: string | null; placement: string; starts_at: string | null; ends_at: string | null; sort_order: number; is_active: boolean; created_at: string | null };
export type ApiContactMessage = { id: number; name: string; email: string; phone: string | null; subject: string | null; message: string; status: 'new' | 'read' | 'replied' | 'spam'; user_id: number | null; handled_by: { id: number; name: string } | null; handled_at: string | null; created_at: string };
export type CmsPageInput = Partial<Pick<ApiCmsPage, 'slug' | 'title' | 'body' | 'translations' | 'status' | 'seo_title' | 'seo_description'>>;
export const adminCmsPages = () => apiAll<ApiCmsPage>('/admin/cms-pages', { per_page: 50 });
export const createCmsPage = (body: CmsPageInput) => apiData<ApiCmsPage>('/admin/cms-pages', { method: 'POST', body });
export const updateCmsPage = (id: number, body: CmsPageInput) => apiData<ApiCmsPage>(`/admin/cms-pages/${id}`, { method: 'PATCH', body });
export const deleteCmsPage = (id: number) => api(`/admin/cms-pages/${id}`, { method: 'DELETE' });
export type FaqInput = Partial<Pick<ApiAdminFaq, 'question' | 'answer' | 'translations' | 'category' | 'is_active'>>;
export const adminFaqs = () => apiData<ApiAdminFaq[]>('/admin/faqs');
export const createFaq = (body: FaqInput) => apiData<ApiAdminFaq>('/admin/faqs', { method: 'POST', body });
export const updateFaq = (id: number, body: FaqInput) => apiData<ApiAdminFaq>(`/admin/faqs/${id}`, { method: 'PATCH', body });
export const deleteFaq = (id: number) => api(`/admin/faqs/${id}`, { method: 'DELETE' });
export const orderFaqs = (ids: number[]) => apiData<ApiAdminFaq[]>('/admin/faqs/order', { method: 'PUT', body: { ids } });
export const adminBanners = () => apiData<ApiBanner[]>('/admin/banners');
export const createBanner = (form: FormData) => apiData<ApiBanner>('/admin/banners', { method: 'POST', body: form });
export const updateBanner = (id: number, body: Partial<Omit<ApiBanner, 'id' | 'image_url' | 'created_at'>>) => apiData<ApiBanner>(`/admin/banners/${id}`, { method: 'PATCH', body });
export const replaceBannerImage = (id: number, form: FormData) => apiData<ApiBanner>(`/admin/banners/${id}/image`, { method: 'POST', body: form });
export const deleteBanner = (id: number) => api(`/admin/banners/${id}`, { method: 'DELETE' });
export const adminContactMessages = () => apiAll<ApiContactMessage>('/admin/contact-messages', { per_page: 50 }, 5);
export const openContactMessage = (id: number) => apiData<ApiContactMessage>(`/admin/contact-messages/${id}`);
export const setContactMessageStatus = (id: number, status: 'read' | 'replied' | 'spam') => apiData<ApiContactMessage>(`/admin/contact-messages/${id}/status`, { method: 'POST', body: { status } });

/* ---- 8.2 campaigns (`campaigns.manage`) ---- */
export type CampaignType = 'discount' | 'featured' | 'announcement';
export type ApiCampaign = { id: number; name: string; description: string | null; type: CampaignType; status: 'draft' | 'scheduled' | 'active' | 'ended' | 'cancelled'; starts_at: string | null; ends_at: string | null; featured_properties_count?: number; created_by?: { id: number; name: string } | null; created_at: string | null; updated_at: string | null };
export type CampaignInput = Partial<Pick<ApiCampaign, 'name' | 'description' | 'type' | 'starts_at' | 'ends_at'>>;
export const adminCampaigns = (filter: Record<string, string> = {}) => apiAll<ApiCampaign>('/admin/campaigns', { per_page: 50, ...Object.fromEntries(Object.entries(filter).map(([k, v]) => [`filter[${k}]`, v])) });
export const createCampaign = (body: CampaignInput) => apiData<ApiCampaign>('/admin/campaigns', { method: 'POST', body });
export const updateCampaign = (id: number, body: CampaignInput) => apiData<ApiCampaign>(`/admin/campaigns/${id}`, { method: 'PATCH', body });
export const startCampaign = (id: number) => apiData<ApiCampaign>(`/admin/campaigns/${id}/start`, { method: 'POST' });
export const endCampaign = (id: number) => apiData<ApiCampaign>(`/admin/campaigns/${id}/end`, { method: 'POST' });

/* ---- 8.3 coupons (`coupons.manage`); target is always the student's commission (Q21) ---- */
export type ApiCoupon = {
  id: number; code: string; discount_type: 'fixed' | 'percent'; value: string; currency_code: string | null; target: 'commission';
  max_redemptions: number | null; per_user_limit: number | null; redemptions_count: number; valid_from: string | null; valid_until: string | null;
  status: 'active' | 'disabled'; source: 'manual' | 'referral'; campaign?: { id: number; name: string; status: string } | null;
  issued_to?: { id: number; name: string } | null; created_at: string | null;
  redemptions?: { id: number; user: { id: number; name: string } | null; commission_id: number; discount: { amount: string; currency: string }; created_at: string | null }[];
};
export type CouponInput = Partial<Pick<ApiCoupon, 'code' | 'discount_type' | 'value' | 'currency_code' | 'max_redemptions' | 'per_user_limit' | 'valid_from' | 'valid_until'> & { campaign_id: number | null }>;
export const adminCoupons = () => apiAll<ApiCoupon>('/admin/coupons', { per_page: 50 });
export const adminCoupon = (id: number) => apiData<ApiCoupon>(`/admin/coupons/${id}`);
export const createCoupon = (body: CouponInput) => apiData<ApiCoupon>('/admin/coupons', { method: 'POST', body });
export const updateCoupon = (id: number, body: CouponInput) => apiData<ApiCoupon>(`/admin/coupons/${id}`, { method: 'PATCH', body });
export const disableCoupon = (id: number) => apiData<ApiCoupon>(`/admin/coupons/${id}/disable`, { method: 'POST' });

/* ---- 8.4 referrals (`referrals.view`, read-only) ---- */
export type ApiReferral = {
  id: number; status: 'pending' | 'qualified' | 'rewarded' | 'rejected'; code: string | null;
  referrer: { id: number; name: string; email: string } | null; referred: { id: number; name: string; email: string } | null;
  qualified_at: string | null; qualifying_rental_id: number | null; reward_coupon: { id: number; code: string; used: boolean; status: string } | null;
  rejection_reason: string | null; created_at: string | null;
};
export const adminReferrals = () => apiAll<ApiReferral>('/admin/referrals', { per_page: 50 });

/* ---- 8.5 campaign analytics (`marketing_analytics.view`); impressions/clicks are not tracked (Q32) ---- */
export type ApiCampaignAnalytics = {
  campaign: Pick<ApiCampaign, 'id' | 'name' | 'type' | 'status' | 'starts_at' | 'ends_at'>;
  coupons: { count: number; redemptions: number; discounts: { currency: string; amount: string; redemptions: number }[] };
  attributed: { rentals: number; bookings: number };
  featured: { properties: number; bookings_in_window: number; rentals_from_those_bookings: number };
  tracking: { impressions: null; clicks: null };
};
export const campaignAnalytics = (id: number) => apiData<ApiCampaignAnalytics>(`/admin/marketing/campaigns/${id}/analytics`);
