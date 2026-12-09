/* Support cases (`/support-cases`, matrix 6.17): tickets, complaints and disputes opened by students and owners. */
import { api, apiAll, apiData } from './client';

export type SupportType = 'ticket' | 'complaint' | 'dispute';
export type SupportStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export interface ApiSupportMessage { id: number; author: { id: number; name: string } | null; body: string; is_internal: boolean; created_at: string }
export interface ApiSupportAttachment { id: number; support_case_message_id: number | null; original_name: string; mime_type: string; size_bytes: number; created_at: string }
export interface ApiSupportCase {
  id: number; reference: string; type: SupportType; category: string | null; subject: string; description: string; status: SupportStatus;
  opened_by: { id: number; name: string } | null; against_user: { id: number; name: string } | null; rental_id: number | null; booking_id: number | null; property_id: number | null;
  resolution_note: string | null; resolved_at: string | null; closed_at: string | null; created_at: string; updated_at: string;
  messages?: ApiSupportMessage[]; attachments?: ApiSupportAttachment[];
}

export const supportCases = () => apiAll<ApiSupportCase>('/support-cases');
export const supportCase = (id: number) => apiData<ApiSupportCase>(`/support-cases/${id}`);
/** `POST /support-cases`: a dispute needs `rental_id` (the counterparty is then the other side of the rental). */
export const openSupportCase = (b: { type: SupportType; subject: string; description: string; rental_id?: number }) =>
  apiData<ApiSupportCase>('/support-cases', { method: 'POST', body: b });
export const replySupportCase = (id: number, body: string) => apiData<ApiSupportMessage>(`/support-cases/${id}/messages`, { method: 'POST', body: { body } });
export const attachSupportCase = (id: number, file: File) => {
  const fd = new FormData(); fd.append('file', file);
  return apiData<ApiSupportAttachment>(`/support-cases/${id}/attachments`, { method: 'POST', body: fd });
};
/** Only the opener can reopen a `resolved` case. */
export const reopenSupportCase = (id: number) => apiData<ApiSupportCase>(`/support-cases/${id}/reopen`, { method: 'POST' });
export const supportAttachmentPath = (id: number) => `/support-attachments/${id}/download`;
