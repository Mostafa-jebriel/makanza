'use client';

/* 7.2-E: verification requests with their documents and review buttons. Used by the user drawer and the
   property ownership queue; the parent owns the approve / reject / ask-for-more dialogs. */
import { decideVerification, verificationDocumentPath, type ApiVerificationRequest } from '@/lib/api/admin';
import { openPrivateFile } from '@/lib/api/client';
import { VREQ_ST, VREQ_TYPE } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { apiErrText, day } from '../ops/live';

export type VerificationAsk = 'vreject' | 'vinfo';

export function VerificationList({ rows, showSubject, empty, onApprove, onAsk }: {
  rows: ApiVerificationRequest[]; showSubject?: boolean; empty?: string;
  onApprove: (requestId: number) => void; onAsk: (kind: VerificationAsk, requestId: number) => void;
}) {
  const { t, lt } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const open = (r: ApiVerificationRequest, documentId: number) =>
    openPrivateFile(verificationDocumentPath(r.id, documentId)).catch((e) => toastMsg(apiErrText(e, t('Could not open the file', 'معرفناش نفتح الملف')), 'alert'));
  const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;

  if (!rows.length) return <p className="muted-s">{empty ?? t('No verification requests yet.', 'مفيش طلبات توثيق لسه.')}</p>;
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 14 }}>
      {rows.map((r) => (
        <li key={r.id}>
          <b>{showSubject && r.subject.name ? r.subject.name : lt(VREQ_TYPE[r.type]) || r.type}</b> <StatusPill map={VREQ_ST} k={r.status} />
          <small className="muted-s" style={{ display: 'block' }}>
            {[
              showSubject && r.submitted_by && `${t('sent by', 'بعته')} ${r.submitted_by.name} · ${r.submitted_by.email}`,
              r.created_at && fmt.fdate(day(r.created_at)),
              r.reviewed_by?.name && `${t('reviewed by', 'راجعه')} ${r.reviewed_by.name}`,
            ].filter(Boolean).join(' · ')}
          </small>
          {r.review_note && <p className="muted-s">“{r.review_note}”</p>}
          {r.documents?.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {r.documents.map((d) => (
                <button key={d.id} type="button" className="btn btn-ghost btn-sm" onClick={() => void open(r, d.id)}>
                  <Icon name="doc" size="sm" />{d.original_name} <small className="muted-s">{kb(d.size_bytes)}</small>
                </button>
              ))}
            </div>
          ) : <p className="muted-s">{t('Documents removed.', 'المستندات اتمسحت.')}</p>}
          {r.status === 'pending' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onApprove(r.id)}><Icon name="verified" size="sm" />{t('Approve', 'وافق')}</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onAsk('vinfo', r.id)}>{t('Ask for more', 'اطلب معلومات')}</button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => onAsk('vreject', r.id)}>{t('Reject', 'ارفض')}</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Saves a decision; returns an error text or null. */
export async function saveDecision(requestId: number, kind: 'approve' | VerificationAsk, note: string | null, fail: string): Promise<string | null> {
  try {
    await decideVerification(requestId, kind === 'approve' ? 'approve' : kind === 'vreject' ? 'reject' : 'request-info', note);
    return null;
  } catch (e) { return apiErrText(e, fail); }
}
