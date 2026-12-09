'use client';

/* ==========================================================
   Rental contracts (2.3 / D70, matrix 5.16) — shared by the student rental page and the owner rental drawer.
   Each upload is a new version; older versions become `superseded`. MAKANZA staff review uploads (approved / rejected).
   Files are private and open through the authorized download endpoint.
   ========================================================== */
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { StatusPill } from '@/components/portal/ui';
import { ApiError, openPrivateFile } from '@/lib/api/client';
import { contractDownloadPath, rentalContracts, uploadContract, type ApiContract, type ContractRole } from '@/lib/api/contracts';
import type { StatusDef } from '@/lib/portal/labels';

const L = (en: string, ar: string) => ({ en, ar });
const STATUS: Record<string, StatusDef> = {
  uploaded: { label: L('Waiting for review', 'مستني المراجعة'), tone: 'info' },
  approved: { label: L('Approved', 'اتقبل'), tone: 'success' },
  rejected: { label: L('Rejected', 'اترفض'), tone: 'danger' },
  superseded: { label: L('Older version', 'نسخة أقدم'), tone: 'muted' },
};
const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.field() ?? e.message : fallback);

export function RentalContracts({ role, rentalId, bare }: { role: ContractRole; rentalId: number; bare?: boolean }) {
  const { t, num } = useI18n();
  const { toast } = useApp();
  const [list, setList] = useState<ApiContract[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<'' | 'upload' | number>('');
  const load = useCallback(() => { setErr(null); rentalContracts(role, rentalId).then(setList, (e) => setErr(errText(e, t('Contracts could not be loaded.', 'معرفناش نحمّل العقود.')))); }, [role, rentalId, t]);
  useEffect(() => { load(); }, [load]);

  const upload = (file?: File) => {
    if (!file || busy) return;
    setBusy('upload');
    uploadContract(role, rentalId, file).then(
      (c) => { setBusy(''); toast(t(`Contract uploaded (version ${c.version}) — waiting for MAKANZA review`, `العقد اترفع (نسخة ${c.version}) — مستني مراجعة مكانزا`)); load(); },
      (e) => { setBusy(''); toast(errText(e, t('Could not upload the contract', 'مقدرناش نرفع العقد')), 'alert'); },
    );
  };
  const open = (id: number) => {
    setBusy(id);
    openPrivateFile(contractDownloadPath(role, id)).catch((e: unknown) => toast(errText(e, t('Could not open the file', 'مقدرناش نفتح الملف')), 'alert')).finally(() => setBusy(''));
  };
  const size = (b: number) => (b >= 1048576 ? `${num(Math.round(b / 104857.6) / 10)} MB` : `${num(Math.max(1, Math.round(b / 1024)))} KB`);

  const body = (
    <>
      {err ? (
        <div className="notice" role="alert"><Icon name="alert" /><span style={{ flex: 1 }}>{err}</span><button type="button" className="btn btn-outline btn-sm" onClick={load}>{t('Try again', 'حاول تاني')}</button></div>
      ) : list === null ? (
        <p className="muted-s" role="status">{t('Loading…', 'جاري التحميل…')}</p>
      ) : !list.length ? (
        <p className="muted-s">{t('No contract uploaded yet.', 'لسه مفيش عقد مرفوع.')}</p>
      ) : (
        <ul className="stack" style={{ ['--gap' as string]: '10px', listStyle: 'none', padding: 0, margin: 0 }}>
          {list.map((c) => (
            <li key={c.id} className="row wrap" style={{ ['--gap' as string]: '8px' }}>
              <Icon name="doc" size="sm" />
              <button type="button" className="link" onClick={() => open(c.id)} disabled={busy === c.id} style={{ textAlign: 'start', overflowWrap: 'anywhere' }}>
                {busy === c.id ? t('Opening…', 'جاري الفتح…') : c.original_name}
              </button>
              <small className="muted-s">{t(`v${c.version}`, `نسخة ${c.version}`)} · {size(c.size_bytes)} · {c.created_at.slice(0, 10)}</small>
              <StatusPill map={STATUS} k={c.status} />
              {c.status === 'rejected' && c.review_note && <small style={{ flexBasis: '100%', color: 'var(--rust)' }}>{t('Review note: ', 'ملاحظة المراجعة: ')}{c.review_note}</small>}
            </li>
          ))}
        </ul>
      )}
      <label className={`btn btn-outline btn-sm ${busy === 'upload' ? 'is-loading' : ''}`} style={{ marginTop: 12 }}>
        <Icon name="upload" size="sm" />{list?.length ? t('Upload a new version', 'ارفع نسخة جديدة') : t('Upload the signed contract', 'ارفع العقد الممضي')}
        <input type="file" hidden disabled={!!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <p className="muted-s" style={{ marginTop: 6, fontSize: 12.5 }}>{t('Usually a PDF. A new upload replaces the previous version, and MAKANZA reviews it.', 'غالباً PDF. الرفع الجديد بيحل محل النسخة اللي قبله، ومكانزا بتراجعه.')}</p>
    </>
  );
  if (bare) return <div style={{ marginTop: 16 }}><h3 className="h4" style={{ margin: '0 0 10px' }}>{t('Rental contract', 'عقد الإيجار')}</h3>{body}</div>;
  return (
    <section className="c">
      <div className="c-h"><h2>{t('Rental contract', 'عقد الإيجار')}</h2></div>
      <div className="c-b">{body}</div>
    </section>
  );
}
