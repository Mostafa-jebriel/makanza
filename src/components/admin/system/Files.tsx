'use client';

/* Files — live (roadmap 7.6, new page approved in D81). API: GET /admin/files (`files.view`; filter[kind]) and
   DELETE /admin/files/{kind}/{id} (`files.delete`). The backend never returns paths or URLs, so files are listed,
   not opened here. Only property images and finished exports can be deleted by hand; contracts, verification
   documents and maintenance/support evidence follow their retention rules. */
import { useCallback, useMemo, useState } from 'react';
import { adminFiles, deleteFile, type ApiFile, type FileKind } from '@/lib/api/admin';
import { Icon } from '@/components/Icon';
import { EmptyState, PageHead, Pill, StatCard } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { LiveState, apiErrText, day, useLive, useStaff } from '../ops/live';

type Row = ApiFile & { fileId: number };
const KINDS: FileKind[] = ['property_image', 'contract', 'verification', 'maintenance', 'support', 'export'];

export function FilesScreen() {
  const { t, num } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const canView = has('files.view'), canDelete = has('files.delete');
  const kindName: Record<FileKind, string> = {
    property_image: t('Property photos', 'صور العقارات'), contract: t('Contracts', 'العقود'), verification: t('Verification documents', 'مستندات التوثيق'),
    maintenance: t('Maintenance attachments', 'مرفقات الصيانة'), support: t('Support attachments', 'مرفقات الدعم'), export: t('Report exports', 'تصديرات التقارير'),
  };
  const parentName: Record<string, string> = {
    property: t('Property', 'عقار'), rental: t('Rental', 'إيجار'), verification_request: t('Verification', 'توثيق'),
    maintenance_request: t('Maintenance', 'صيانة'), support_case: t('Support case', 'قضية دعم'), report_export: t('Export', 'تصدير'),
  };
  const load = useCallback(async (): Promise<Row[]> => (canView ? (await adminFiles()).map((f, i) => ({ ...f, fileId: f.id, id: i + 1 })) : []), [canView]);
  const live = useLive<Row>(load);
  const [busy, setBusy] = useState<number | null>(null);
  const size = (b: number | null) => (b == null ? '—' : b < 1024 ? `${num(b)} B` : b < 1048576 ? `${num(Math.round(b / 1024))} KB` : `${num(Math.round(b / 104857.6) / 10)} MB`);
  const totals = useMemo(() => KINDS.map((k) => {
    const rows = live.rows.filter((f) => f.kind === k);
    return { k, n: rows.length, bytes: rows.reduce((s, f) => s + (f.size_bytes ?? 0), 0) };
  }), [live.rows]);

  const remove = (f: Row) => confirm({
    title: t('Delete this file?', 'تمسح الملف ده؟'),
    body: t(`“${f.name}” is removed from storage. This cannot be undone and is recorded in the audit log.`, `«${f.name}» هيتمسح من التخزين. ده مينفعش يترجع وبيتسجّل في سجل النشاط.`),
    label: t('Delete', 'امسح'), danger: true,
    onOk: async () => {
      setBusy(f.id);
      try { await deleteFile(f.kind, f.fileId); toastMsg(t('File deleted', 'الملف اتمسح')); void live.reload(); }
      catch (e) { toastMsg(apiErrText(e, t('Could not delete the file', 'معرفناش نمسح الملف')), 'alert'); }
      finally { setBusy(null); }
    },
  });

  if (!canView) {
    return <><PageHead title={t('Files', 'الملفات')} /><div className="c" style={{ padding: 8 }}><EmptyState title={t('No access', 'مفيش صلاحية')} body={t('Ask a platform owner for the files permission.', 'اطلب صلاحية الملفات من مالك المنصة.')} /></div></>;
  }
  return <>
    <PageHead title={t('Files', 'الملفات')} sub={t('Every stored file across the platform. Private documents are never opened from here; contracts and verification documents are removed only by their retention rules.', 'كل الملفات المتخزّنة على المنصة. المستندات الخاصة مبتتفتحش من هنا؛ والعقود ومستندات التوثيق بتتمسح بس حسب قواعد الاحتفاظ.')} />
    <LiveState live={live}>
      <div className="stats">
        {totals.map(({ k, n, bytes }) => <StatCard key={k} icon={k === 'property_image' ? 'image' : k === 'export' ? 'download' : 'doc'} tone="t-cedar" value={num(n)} label={`${kindName[k]} · ${size(bytes)}`} />)}
      </div>
      <DataTable<Row>
        id="files" rows={live.rows} rowKey={(f) => `${f.kind}-${f.fileId}`} pageSize={20} exportName="files"
        placeholder={t('Search files…', 'دوّر في الملفات…')} search={(f) => `${f.name} ${f.uploaded_by?.name ?? ''} ${f.uploaded_by?.email ?? ''} ${f.parent.type} ${f.parent.id}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...KINDS.map((k) => ({ value: k, label: kindName[k], test: (f: Row) => f.kind === k }))]}
        columns={[
          { key: 'n', header: t('File', 'الملف'), render: (f) => <span><b>{f.name}</b><small className="muted-s" style={{ display: 'block' }}>{kindName[f.kind]}{f.mime_type ? ` · ${f.mime_type}` : ''}</small></span>, sortValue: (f) => f.name, csv: (f) => f.name },
          { key: 'p', header: t('Belongs to', 'تبع'), render: (f) => <span className="muted-s">{parentName[f.parent.type] ?? f.parent.type} #{f.parent.id}</span>, sortValue: (f) => `${f.parent.type}${f.parent.id}`, csv: (f) => `${f.parent.type}:${f.parent.id}` },
          { key: 'u', header: t('Uploaded by', 'رفعه'), render: (f) => f.uploaded_by?.name ?? '—', sortValue: (f) => f.uploaded_by?.name ?? '', csv: (f) => f.uploaded_by?.email ?? '' },
          { key: 's', header: t('Size', 'الحجم'), render: (f) => <span className="num">{size(f.size_bytes)}</span>, sortValue: (f) => f.size_bytes ?? 0, csv: (f) => f.size_bytes ?? '' },
          { key: 'd', header: t('Added', 'اتضاف'), render: (f) => <span className="muted-s">{f.created_at ? fmt.fdate(day(f.created_at)) : '—'}{f.expires_at && <small style={{ display: 'block' }}>{t('until', 'لحد')} {fmt.fdate(day(f.expires_at))}</small>}</span>, sortValue: (f) => f.created_at ?? '', csv: (f) => f.created_at ?? '' },
          { key: 'a', header: '', render: (f) => (f.deletable
            ? (canDelete ? <button type="button" className={`btn btn-ghost btn-sm ${busy === f.id ? 'is-loading' : ''}`} style={{ color: 'var(--danger)' }} disabled={busy !== null} onClick={(e) => { e.stopPropagation(); remove(f); }}><Icon name="trash" size="sm" />{t('Delete', 'امسح')}</button> : null)
            : <Pill tone="muted">{t('Kept by retention', 'محفوظ بالاحتفاظ')}</Pill>) },
        ]} />
    </LiveState>
  </>;
}
