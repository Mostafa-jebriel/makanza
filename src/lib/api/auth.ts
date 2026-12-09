/* Authentication endpoints (API spec §2). */
import { normalizePhone, roleFromApi, type SessionUser } from '@/lib/auth';
import { api, apiData } from './client';

export interface ApiStudentProfile {
  university: { id: number; name: string; slug: string } | null;
  faculty: { id: number; name: string; slug: string } | null;
  student_number: string | null;
  year_of_study: number | null;
  verification_status: string;
  verified_at: string | null;
  is_complete: boolean;
}
export interface ApiUser {
  id: number; name: string; email: string; role: string | null; roles: string[]; permissions: string[];
  email_verified: boolean; phone: string | null; locale: 'en' | 'ar'; avatar_path: string | null; status: string;
  landlord_profile?: { display_name: string | null; bio: string | null; contact_phone: string | null; contact_email: string | null; verification_status: string } | null;
  student_profile?: ApiStudentProfile | null;
  created_at: string;
}

export function toSession(u: ApiUser): SessionUser {
  const [first, ...rest] = (u.name ?? '').trim().split(/\s+/);
  return {
    id: String(u.id), apiId: u.id, role: roleFromApi(u.roles ?? []), first: first ?? '', last: rest.join(' '),
    email: u.email, phone: u.phone ? normalizePhone(u.phone) : '', permissions: u.permissions ?? [], roles: u.roles ?? [],
    status: u.status, emailVerified: !!u.email_verified, locale: u.locale ?? 'en',
  };
}

export const me = () => apiData<ApiUser>('/me');

export const login = (email: string, password: string, remember = true) =>
  apiData<ApiUser>('/login', { method: 'POST', body: { email, password, remember } });

export interface RegisterInput { name: string; email: string; password: string; role: 'tenant' | 'landlord'; phone?: string; locale?: 'en' | 'ar'; /** 8.4: students only */ referral_code?: string }
export const register = (b: RegisterInput) =>
  apiData<ApiUser>('/register', { method: 'POST', body: { ...b, password_confirmation: b.password } });

export const logout = () => api('/logout', { method: 'POST' });

export const updateMe = (b: { name?: string; phone?: string | null; locale?: 'en' | 'ar' }) => apiData<ApiUser>('/me', { method: 'PATCH', body: b });

export const updatePassword = (current_password: string, password: string) =>
  api('/me/password', { method: 'PUT', body: { current_password, password, password_confirmation: password } });

export const forgotPassword = (email: string) => api('/forgot-password', { method: 'POST', body: { email } });

export const resetPassword = (b: { token: string; email: string; password: string }) =>
  api('/reset-password', { method: 'POST', body: { ...b, password_confirmation: b.password } });

export const resendVerification = () => api('/email/verification-notification', { method: 'POST' });
/** Signed email-verification link parts (from `/verify-email?id&hash&expires&signature`) → `GET /email/verify/{id}/{hash}`. */
export const verifyEmail = (p: { id: string; hash: string; expires: string; signature: string }) =>
  api<{ data: { message: string } }>(`/email/verify/${encodeURIComponent(p.id)}/${encodeURIComponent(p.hash)}`, { query: { expires: p.expires, signature: p.signature } });

/* Student profile (`/tenant/student-profile`) and reference data for it. */
export const getStudentProfile = () => apiData<ApiStudentProfile>('/tenant/student-profile');
export const saveStudentProfile = (b: { university_id?: number | null; faculty_id?: number | null; student_number?: string | null; year_of_study?: number | null }) =>
  apiData<ApiStudentProfile>('/tenant/student-profile', { method: 'PUT', body: b });
