'use client';

/* Maintenance attachments (INT-05): the request's private files, opened through the authorized download endpoint. */
import { useState } from 'react';
import { ApiError, openPrivateFile } from '@/lib/api/client';
import { maintAttachmentPath } from '@/lib/api/portal';
import type { MaintAttachment } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';

export function MaintAttachments({ items, role }: { items: MaintAttachment[]; role: 'tenant' | 'landlord' }) {
  const { i18n: { t, num }, toast } = useApp();
  const [busy, setBusy] = useState<number | null>(null);
  if (!items.length) return null;
  const open = (a: MaintAttachment) => {
    setBusy(a.id);
    openPrivateFile(maintAttachmentPath(role, a.id))
      .catch((e: unknown) => toast(e instanceof ApiError ? e.message : t('Could not open the file', 'مقدرناش نفتح الملف'), 'alert'))
      .finally(() => setBusy(null));
  };
  const size = (b: number) => (b >= 1048576 ? `${num(Math.round(b / 104857.6) / 10)} MB` : `${num(Math.max(1, Math.round(b / 1024)))} KB`);
  return (
    <ul className="stack" style={{ ['--gap' as string]: '6px', listStyle: 'none', padding: 0, margin: 0 }}>
      {items.map((a) => (
        <li key={a.id} className="row" style={{ ['--gap' as string]: '8px' }}>
          <Icon name={a.mime === 'application/pdf' ? 'doc' : 'camera'} size="sm" />
          <button type="button" className="link" onClick={() => open(a)} disabled={busy === a.id} style={{ textAlign: 'start', overflowWrap: 'anywhere' }}>
            {busy === a.id ? t('Opening…', 'جاري الفتح…') : a.name}
          </button>
          <small className="muted-s">{size(a.size)}</small>
        </li>
      ))}
    </ul>
  );
}
