'use client';

/* 7.2-E (owner-approved 2026-12-09, D80): "Verification" card on the student and owner profile pages.
   Lists the user's own requests and sends a new one with 1–5 documents (PDF/JPEG/PNG, ≤5 MB). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import {
  VERIFY_DOC_MAX_BYTES, VERIFY_DOC_MAX_FILES, VERIFY_DOC_TYPES, myVerifications, submitVerification,
  type ApiOwnVerification, type OwnVerificationType, type VerificationRole,
} from '@/lib/api/verification';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Field, Pill } from './ui';

type Props = { role: VerificationRole; properties?: { id: string; name: string }[]; onSubmitted?: () => void };

export function VerificationCard({ role, properties = [], onSubmitted }: Props) {
  const { t, fdate } = useLocalFormat();
  const { toast } = useApp();
  const types: [OwnVerificationType, string][] = role === 'tenant'
    ? [['student', t('Student verification', 'توثيق طالب')]]
    : [['owner_identity', t('My identity', 'هويتي')], ['property_ownership', t('Ownership of a property', 'ملكية عقار')]];
  const [rows, setRows] = useState<ApiOwnVerification[] | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [type, setType] = useState<OwnVerificationType>(types[0][0]);
  const [propertyId, setPropertyId] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoadErr(null);
    try { setRows(await myVerifications(role)); }
    catch (e) { setLoadErr(e instanceof ApiError ? e.message : t('Could not load your verification requests.', 'معرفناش نحمّل طلبات التوثيق.')); }
  }, [role, t]);
  useEffect(() => { void load(); }, [load]);

  const STATUS: Record<string, [string, string]> = {
    pending: ['warning', t('Waiting for review', 'مستني مراجعة')],
    approved: ['success', t('Approved', 'اتقبل')],
    rejected: ['danger', t('Rejected', 'اترفض')],
    needs_info: ['info', t('More information needed', 'محتاجين معلومات زيادة')],
  };
  const typeName = (x: ApiOwnVerification) => (types.find(([k]) => k === x.type)?.[1] ?? x.type) + (x.type === 'property_ownership' && x.subject.name ? ` — ${x.subject.name}` : '');

  const pick = (list: FileList | null) => {
    setErr(null);
    const next = [...files, ...Array.from(list ?? [])];
    const bad = next.find((f) => !VERIFY_DOC_TYPES.includes(f.type));
    if (bad) { setErr(t(`${bad.name}: only PDF, JPG or PNG.`, `${bad.name}: PDF أو JPG أو PNG بس.`)); return; }
    const big = next.find((f) => f.size > VERIFY_DOC_MAX_BYTES);
    if (big) { setErr(t(`${big.name} is over 5 MB.`, `${big.name} أكبر من ٥ ميجا.`)); return; }
    if (next.length > VERIFY_DOC_MAX_FILES) { setErr(t('Up to 5 files per request.', 'لحد ٥ ملفات في الطلب.')); return; }
    setFiles(next);
  };

  const send = async () => {
    if (!files.length) { setErr(t('Add at least one document.', 'ضيف مستند واحد على الأقل.')); return; }
    if (type === 'property_ownership' && !propertyId) { setErr(t('Choose the property.', 'اختار العقار.')); return; }
    setBusy(true); setErr(null);
    try {
      await submitVerification(role, type, files, type === 'property_ownership' ? Number(propertyId) : undefined);
      setFiles([]);
      toast(t('Sent — our team will review your documents', 'اتبعت — فريقنا هيراجع المستندات'), 'check');
      await load();
      onSubmitted?.();
    } catch (e) {
      const known: Record<string, string> = {
        verification_already_pending: t('A request is already waiting for review.', 'فيه طلب لسه مستني مراجعة.'),
        already_verified: t('This is already verified.', 'ده متوثّق خلاص.'),
        student_profile_missing: t('Fill in your university details first, then send your documents.', 'كمّل بيانات الجامعة الأول، وبعدين ابعت المستندات.'),
      };
      if (e instanceof ApiError && known[e.code]) setErr(known[e.code]);
      else if (e instanceof ApiError && e.status === 422 && Object.keys(e.errors).length) setErr(Object.values(e.errors)[0][0]);
      else setErr(e instanceof ApiError ? e.message : t('Could not send the documents.', 'معرفناش نبعت المستندات.'));
    } finally { setBusy(false); }
  };

  return (
    <section className="c" style={{ marginTop: 20 }}>
      <div className="c-h"><h2>{t('Verification', 'التوثيق')}</h2></div>
      <div className="c-b">
        <p className="muted-s">{role === 'tenant'
          ? t('Send your student card or enrolment letter. Verified students get a badge that owners can see.', 'ابعت كارنيه الكلية أو إفادة القيد. الطالب الموثّق بياخد علامة بيشوفها الملاك.')
          : t('Send your ID, or a property’s ownership papers. Verified owners and properties get a badge.', 'ابعت بطاقتك، أو أوراق ملكية العقار. المالك والعقار الموثّقين بياخدوا علامة.')}
          {' '}{t('Files stay private: only our review team can open them.', 'الملفات خاصة: فريق المراجعة بس اللي يقدر يفتحها.')}</p>

        {loadErr && <p role="alert" style={{ color: 'var(--danger)' }}>{loadErr} <button type="button" className="link" onClick={() => void load()}>{t('Try again', 'حاول تاني')}</button></p>}
        {rows && rows.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0, margin: '14px 0', display: 'grid', gap: 12 }}>
            {rows.map((x) => (
              <li key={x.id}>
                <b>{typeName(x)}</b> <Pill tone={STATUS[x.status]?.[0] ?? 'muted'}>{STATUS[x.status]?.[1] ?? x.status}</Pill>
                <small className="muted-s" style={{ display: 'block' }}>
                  {[x.created_at && fdate(x.created_at), x.documents.length ? t(`${x.documents.length} file(s)`, `${x.documents.length} ملف`) : ''].filter(Boolean).join(' · ')}
                </small>
                {x.review_note && <p className="muted-s">{t('Note from our team', 'ملاحظة من فريقنا')}: “{x.review_note}”</p>}
              </li>
            ))}
          </ul>
        )}

        <div className="fg" style={{ marginTop: 10 }}>
          {types.length > 1 && (
            <Field label={t('What to verify', 'توثيق إيه')} htmlFor="vf-type">
              <select id="vf-type" className="select" value={type} onChange={(e) => { setType(e.target.value as OwnVerificationType); setErr(null); }}>
                {types.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </Field>
          )}
          {type === 'property_ownership' && (
            <Field label={t('Property', 'العقار')} htmlFor="vf-prop" req>
              <select id="vf-prop" className="select" value={propertyId} onChange={(e) => { setPropertyId(e.target.value); setErr(null); }}>
                <option value="">{t('Choose a property', 'اختار عقار')}</option>
                {properties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={t('Documents', 'المستندات')} htmlFor="vf-files" req className="full"
            hint={t('PDF, JPG or PNG · up to 5 MB each · up to 5 files. Photos must be at least 800×600.', 'PDF أو JPG أو PNG · لحد ٥ ميجا للملف · لحد ٥ ملفات. الصور لازم ٨٠٠×٦٠٠ على الأقل.')} error={err}>
            <div className="row wrap" style={{ ['--gap' as string]: '8px' }}>
              <button type="button" className="btn btn-outline" onClick={() => input.current?.click()} disabled={busy || files.length >= VERIFY_DOC_MAX_FILES}>
                <Icon name="upload" size="sm" />{t('Add files', 'ضيف ملفات')}
              </button>
              {files.map((f, i) => (
                <span key={`${f.name}-${i}`} className="badge badge-soft">
                  {f.name}
                  <button type="button" className="link" aria-label={t(`Remove ${f.name}`, `شيل ${f.name}`)} onClick={() => setFiles((xs) => xs.filter((_, k) => k !== i))} style={{ marginInlineStart: 6 }}>×</button>
                </span>
              ))}
            </div>
            <input ref={input} id="vf-files" type="file" multiple hidden accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
          </Field>
          <div className="full row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy} onClick={() => void send()}>
              <Icon name="verified" size="sm" />{t('Send for review', 'ابعت للمراجعة')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function useLocalFormat() {
  const { t, isAr } = useI18n();
  const fdate = (iso: string) => new Date(iso).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return { t, fdate };
}
