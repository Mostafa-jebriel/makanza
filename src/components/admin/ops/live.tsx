'use client';

/* Live (API-backed) helpers for the admin Ops screens connected in task 3.1 (D71):
   list loading with honest error/forbidden states, a staff-permission check, a required-text prompt,
   and API error text. Laravel permissions are authoritative; `has()` only hides buttons the
   signed-in staff member cannot use. */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';
import { EmptyState, Overlay } from '@/components/portal/ui';
import { LoadState } from '@/components/dashboard/LoadState';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';

export function useLive<T extends { id: number }>(load: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const reload = useCallback(() => {
    setLoading(true);
    load()
      .then((r) => { setRows(r); setLoaded(true); setError(null); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e : new ApiError(0, 'unknown_error', String(e))))
      .finally(() => setLoading(false));
  }, [load]);
  useEffect(() => { reload(); }, [reload]);
  /** Put a fresh copy of one row (from an action response) into the list. */
  const replace = useCallback((row: T) => setRows((rs) => rs.map((x) => (x.id === row.id ? row : x))), []);
  const remove = useCallback((id: number) => setRows((rs) => rs.filter((x) => x.id !== id)), []);
  return { rows, loading, loaded, error, reload, replace, remove };
}

/** Loading / error / 403 wrapper for a live admin list. */
export type Live<T extends { id: number }> = ReturnType<typeof useLive<T>>;

export function LiveState({ live, children }: { live: { loading: boolean; loaded: boolean; error: ApiError | null; reload: () => void }; children: ReactNode }) {
  const { t } = useI18n();
  if (live.error?.status === 403) {
    return <EmptyState title={t('No access', 'مفيش صلاحية')} body={t('Your staff account does not have permission for this section.', 'حساب الموظف بتاعك مالوش صلاحية على القسم ده.')} />;
  }
  return (
    <LoadState loading={live.loading} loaded={live.loaded} error={!!live.error} errorCode={live.error?.code ?? null} failures={[]} onRetry={live.reload}>
      {children}
    </LoadState>
  );
}

/** The signed-in staff member: permission names from `/me` and the API user id. */
export function useStaff() {
  const { user } = useAdmin();
  const perms = user.permissions ?? [];
  return { has: (...p: string[]) => p.some((x) => perms.includes(x)), meId: user.apiId };
}

/** Message for a failed action: first validation error, else `message (code)`. */
export function apiErrText(e: unknown, fallback: string): string {
  if (e instanceof ApiError) return e.field() ?? `${e.message} (${e.code})`;
  return fallback;
}

/** "YYYY-MM-DD" part of an ISO timestamp. */
export const day = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');

/** Modal asking for a reason/note before an action. `onSubmit` returns an error text, or null when done. */
export function TextPrompt({ title, body, label, required, max, okLabel, danger, onSubmit, onClose }: {
  title: string; body?: ReactNode; label: string; required: boolean; max: number; okLabel: string; danger?: boolean;
  onSubmit: (text: string) => Promise<string | null>; onClose: () => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const v = text.trim();
  const go = async () => {
    if (required && !v) { setErr(t('This field is required.', 'الخانة دي مطلوبة.')); return; }
    setBusy(true); setErr(null);
    const e = await onSubmit(v);
    setBusy(false);
    if (e) setErr(e); else onClose();
  };
  return (
    <Overlay size="sm" title={title} onClose={onClose}
      body={<>
        {body && <p className="muted" style={{ fontSize: 15 }}>{body}</p>}
        <div className="field">
          <label className="label" htmlFor="admPrompt">{label}{required ? ' *' : ''}</label>
          <textarea className="textarea" id="admPrompt" value={text} maxLength={max} onChange={(e) => setText(e.target.value)} />
          {err && <small role="alert" style={{ color: 'var(--danger)' }}>{err}</small>}
        </div>
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={go} disabled={busy}>{busy ? t('Saving…', 'جاري الحفظ…') : okLabel}</button>
      </>}
    />
  );
}
