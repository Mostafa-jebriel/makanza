/* Bookings and viewing appointments (API spec §4, §5.3). */
import { api, apiAll, apiData } from './client';

export interface ApiHistory { from_status: string | null; to_status: string; actor_id: number | null; note: string | null; created_at: string }
export interface ApiBooking {
  id: number; status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed';
  listing: { id: number; slug: string; title: string } | null; rentable: { type: string; id: number };
  student: { id: number; name: string; university: string | null; faculty: string | null; verification_status: string | null; email: string | null; phone: string | null } | null;
  message: string | null; desired_move_in: string | null; occupants: number | null; stay_length_periods: number | null;
  expires_at: string | null; response_note: string | null; responded_at: string | null;
  cancel_reason_code: string | null; cancel_note: string | null; cancelled_at: string | null; completed_at: string | null;
  rental_id?: number | null; history?: ApiHistory[]; created_at: string;
}
export interface ApiAppointment {
  id: number; status: 'proposed' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  listing: { id: number; slug: string; title: string } | null; booking_id: number | null; tenant: { id: number; name: string } | null;
  proposed_by: number | null; starts_at: string; ends_at: string; timezone: string | null; note: string | null;
  cancellation_reason: string | null; confirmed_at: string | null; completed_at: string | null; cancelled_at: string | null; created_at: string;
}

/* ---- student ---- */
export const createBooking = (b: { listing_id: number; message?: string; desired_move_in?: string; occupants?: number; stay_length_periods?: number }) =>
  apiData<ApiBooking>('/tenant/bookings', { method: 'POST', body: b });
export const tenantBookings = () => apiAll<ApiBooking>('/tenant/bookings', { sort: '-created_at' });
export const tenantBooking = (id: number) => apiData<ApiBooking>(`/tenant/bookings/${id}`);
export const cancelTenantBooking = (id: number, reason?: string) => apiData<ApiBooking>(`/tenant/bookings/${id}/cancel`, { method: 'POST', body: { reason } });

export const createAppointment = (b: { listing_id: number; booking_id?: number; starts_at: string; ends_at: string; timezone?: string; note?: string }) =>
  apiData<ApiAppointment>('/tenant/appointments', { method: 'POST', body: b });
export const tenantAppointments = () => apiAll<ApiAppointment>('/tenant/appointments');
export const confirmTenantAppointment = (id: number) => apiData<ApiAppointment>(`/tenant/appointments/${id}/confirm`, { method: 'POST' });
export const cancelTenantAppointment = (id: number, reason?: string) => apiData<ApiAppointment>(`/tenant/appointments/${id}/cancel`, { method: 'POST', body: { reason } });

/* ---- owner ---- */
export const landlordBookings = () => apiAll<ApiBooking>('/landlord/bookings');
export const acceptBooking = (id: number, note?: string) => apiData<ApiBooking>(`/landlord/bookings/${id}/accept`, { method: 'POST', body: { note } });
export const rejectBooking = (id: number, note?: string) => apiData<ApiBooking>(`/landlord/bookings/${id}/reject`, { method: 'POST', body: { note } });
export const cancelLandlordBooking = (id: number, note?: string) => apiData<ApiBooking>(`/landlord/bookings/${id}/cancel`, { method: 'POST', body: { note } });
/** Accepted booking → rental (D28). */
export const completeBooking = (id: number, b: { start_date: string; end_date: string; occupants_count?: number }) =>
  api(`/landlord/bookings/${id}/complete`, { method: 'POST', body: b });

export const landlordAppointments = () => apiAll<ApiAppointment>('/landlord/appointments');
export const confirmLandlordAppointment = (id: number) => apiData<ApiAppointment>(`/landlord/appointments/${id}/confirm`, { method: 'POST' });
export const cancelLandlordAppointment = (id: number, reason?: string) => apiData<ApiAppointment>(`/landlord/appointments/${id}/cancel`, { method: 'POST', body: { reason } });
/** Matrix 5.11: the owner proposes a time (own listing; `booking_id` or `tenant_id`); the student must confirm it. */
export const proposeLandlordAppointment = (b: { listing_id: number; booking_id?: number; tenant_id?: number; starts_at: string; ends_at: string; timezone?: string; note?: string }) =>
  apiData<ApiAppointment>('/landlord/appointments', { method: 'POST', body: b });
/** Matrix 5.11: close a confirmed viewing whose start time has passed (422 `invalid_transition` otherwise). */
export const completeLandlordAppointment = (id: number) => apiData<ApiAppointment>(`/landlord/appointments/${id}/complete`, { method: 'POST' });
export const noShowLandlordAppointment = (id: number) => apiData<ApiAppointment>(`/landlord/appointments/${id}/no-show`, { method: 'POST' });
