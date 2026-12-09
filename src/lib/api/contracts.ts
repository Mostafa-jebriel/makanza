/* Rental contracts (matrix 5.16): list / upload / private download, for the tenant and the landlord of a rental. */
import { apiAll, apiData } from './client';

export type ContractRole = 'tenant' | 'landlord';
export interface ApiContract {
  id: number; rental_id: number; original_name: string; mime_type: string; size_bytes: number; sha256: string; version: number;
  status: 'uploaded' | 'approved' | 'rejected' | 'superseded' | string; reviewed_at: string | null; review_note: string | null; uploaded_by: number | null; created_at: string;
}
export const rentalContracts = (role: ContractRole, rentalId: number) => apiAll<ApiContract>(`/${role}/rentals/${rentalId}/contracts`);
/** Multipart `file`; allowed types and max size are admin settings (default PDF only) — 422 `invalid_contract_type` / `contract_too_large`. */
export const uploadContract = (role: ContractRole, rentalId: number, file: File) => {
  const fd = new FormData(); fd.append('file', file);
  return apiData<ApiContract>(`/${role}/rentals/${rentalId}/contracts`, { method: 'POST', body: fd });
};
export const contractDownloadPath = (role: ContractRole, id: number) => `/${role}/contracts/${id}/download`;
