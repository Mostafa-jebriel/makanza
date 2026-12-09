/* Tenant refunds (matrix 5.26, D34): only for a `paid` rent payment with `collected_via_platform`; the sum of non-rejected refunds cannot exceed the payment. */
import { apiAll, apiData, type Money } from './client';

export interface ApiRefund {
  id: number; rent_payment_id: number; amount: Money; reason: string; status: 'requested' | 'approved' | 'rejected' | 'processed' | string;
  decision_note: string | null; decided_at: string | null; processed_at: string | null; processing_reference: string | null; created_at: string;
}
export const tenantRefunds = () => apiAll<ApiRefund>('/tenant/refunds');
/** 422 `refund_not_allowed` / `invalid_amount` / `refund_exceeds_payment`. `amount` is a decimal string. */
export const requestRefund = (paymentId: number, body: { amount: string; reason: string }) =>
  apiData<ApiRefund>(`/tenant/rent-payments/${paymentId}/refunds`, { method: 'POST', body });
