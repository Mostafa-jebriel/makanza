/* 7.2-E verification requests of the signed-in student (`/tenant`) or owner (`/landlord`). Files go to the
   private disk; responses never carry file URLs. Rules (D79): PDF/JPEG/PNG, ≤5 MB each, 1–5 per request. */
import { api, apiData } from './client';

export type VerificationRole = 'tenant' | 'landlord';
export type OwnVerificationType = 'student' | 'owner_identity' | 'property_ownership';
export interface ApiOwnVerification {
  id: number; type: OwnVerificationType; status: 'pending' | 'approved' | 'rejected' | 'needs_info';
  subject: { type: 'user' | 'property'; id: number; name: string | null };
  reviewed_at: string | null; review_note: string | null; created_at: string | null;
  documents: { id: number; original_name: string; mime_type: string; size_bytes: number; created_at: string | null }[];
}

export const VERIFY_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const VERIFY_DOC_MAX_BYTES = 5 * 1024 * 1024;
export const VERIFY_DOC_MAX_FILES = 5;

export const myVerifications = (role: VerificationRole) => api<{ data: ApiOwnVerification[] }>(`/${role}/verification-requests`).then((r) => r.data);

export function submitVerification(role: VerificationRole, type: OwnVerificationType, files: File[], propertyId?: number) {
  const fd = new FormData();
  fd.append('type', type);
  if (propertyId) fd.append('property_id', String(propertyId));
  files.forEach((f) => fd.append('documents[]', f));
  return apiData<ApiOwnVerification>(`/${role}/verification-requests`, { method: 'POST', body: fd });
}
