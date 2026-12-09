'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { ApiError } from '@/lib/api/client';
import { REPORT_REASONS, createReport, type ReportReason, type ReportTarget } from '@/lib/api/reports';

/** "Report" sheet, rendered through openModal(). Sends `POST /reports` (matrix 6.05); admins review it in the report queue. */
export function ReportModal({ type, id, subject }: { type: ReportTarget; id: number; subject: string }) {
  const { i18n, closeModal, toast } = useApp();
  const { t } = i18n;
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    first.current?.focus();
    return () => { opener?.focus?.(); };
  }, []);

  const label: Record<ReportReason, string> = {
    spam: t('Spam', 'سبام / إعلان مزعج'),
    fraud: t('Fraud or scam', 'نصب أو احتيال'),
    inaccurate: t('Inaccurate information', 'معلومات غلط'),
    inappropriate: t('Inappropriate content', 'محتوى غير لائق'),
    other: t('Something else', 'حاجة تانية'),
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason) { setErr(t('Choose a reason.', 'اختار سبب.')); first.current?.focus(); return; }
    setErr(null); setBusy(true);
    createReport({ reportable_type: type, reportable_id: id, reason, ...(details.trim() ? { details: details.trim() } : {}) }).then(
      () => { closeModal(); toast(t('Report sent. Our team will review it.', 'البلاغ اتبعت. فريقنا هيراجعه.'), 'flag'); },
      (e) => {
        setBusy(false);
        if (e instanceof ApiError && e.code === 'duplicate_open_report') setErr(t('You already reported this and it is still under review.', 'إنت بلّغت عن ده قبل كده والبلاغ لسه تحت المراجعة.'));
        else setErr(e instanceof ApiError ? (e.field() ?? e.message) : t('Could not send the report.', 'مقدرناش نبعت البلاغ.'));
      },
    );
  };

  return (
    <>
      <div className="sheet-grab" />
      <div className="sheet-head">
        <h2 className="h4">{t('Report', 'إبلاغ')}</h2>
        <button type="button" className="icon-btn" onClick={closeModal} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
      </div>
      <form className="sheet-body stack" style={{ '--gap': '14px', paddingTop: 16 } as React.CSSProperties} noValidate onSubmit={submit}>
        <b style={{ fontSize: 14.5, color: 'var(--cedar)' }}>{subject}</b>
        <div className={`field ${err && !reason ? 'has-error' : ''}`}>
          <label className="label" htmlFor="rpReason">{t('Reason', 'السبب')}</label>
          <select ref={first} className="input" id="rpReason" required value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
            <option value="" disabled>{t('Choose…', 'اختار…')}</option>
            {REPORT_REASONS.map((r) => <option key={r} value={r}>{label[r]}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="rpDetails">{t('Details (optional)', 'تفاصيل (اختياري)')}</label>
          <textarea className="textarea" id="rpDetails" maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)}
            placeholder={t('What is wrong? Anything that helps our team check.', 'إيه المشكلة؟ أي حاجة تساعد فريقنا يتأكد.')} />
        </div>
        {err && <p role="alert" className="row" style={{ '--gap': '6px', color: 'var(--danger)', fontSize: 13, fontWeight: 500 } as React.CSSProperties}><Icon name="alert" size="xs" />{err}</p>}
        <p className="hint row" style={{ '--gap': '6px' } as React.CSSProperties}><Icon name="lock" size="xs" />{t('Reports are private. The person you report is not told who reported them.', 'البلاغات سرية. اللي بتبلّغ عنه مش بيعرف مين بلّغ.')}</p>
        <button className={`btn btn-primary btn-lg btn-block ${busy ? 'is-loading' : ''}`} type="submit" aria-busy={busy} disabled={busy}>{t('Send report', 'ابعت البلاغ')}</button>
      </form>
    </>
  );
}
