/* Abuse reports (matrix 6.05): `POST /reports` — any signed-in user. 409 `duplicate_open_report` while an earlier report on the same target is still open/reviewing. */
import { apiData } from './client';

export type ReportTarget = 'listing' | 'property' | 'review' | 'user';
export type ReportReason = 'spam' | 'fraud' | 'inaccurate' | 'inappropriate' | 'other';
export const REPORT_REASONS: ReportReason[] = ['spam', 'fraud', 'inaccurate', 'inappropriate', 'other'];
export interface ApiAbuseReport { id: number; reportable_type: ReportTarget; reportable_id: number; reason: ReportReason; details: string | null; status: string; created_at: string }

export const createReport = (body: { reportable_type: ReportTarget; reportable_id: number; reason: ReportReason; details?: string }) =>
  apiData<ApiAbuseReport>('/reports', { method: 'POST', body });
