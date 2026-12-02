'use client';

/* ==========================================================
   Shared pieces for the owner operations screens (design B2 p-ops.js):
   Requests · Tenants · Rentals · Payments.
   Business rules:
   - Accepting a request never creates a rental.
   - Rentals are recorded separately, after the agreement is signed.
   - Payments are student ↔ owner records, not MAKANZA revenue.
   ========================================================== */
import { useCallback, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { AREA, REQUEST_KIND, REQUEST_STATUS, RENTAL_STATUS, UNIVERSITY } from '@/lib/portal/labels';
import { OWNER_TODAY, spaceLabel } from '@/lib/owner/api';
import type { OwnerDB, OwnerProperty, OwnerRental, OwnerRequest } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { Avatar, Pill, StatusPill, avIndex } from '@/components/portal/ui';
import { useOwner } from '../OwnerPortal';

/** Current demo month, e.g. "2026-11". */
export const THIS_MONTH = OWNER_TODAY.slice(0, 7);
export const OPEN_REQ = ['new', 'under_review'];

/** README rule: a student's phone shows only after acceptance or when they have a rental. */
export const canSeePhone = (db: OwnerDB, r: OwnerRequest) =>
  r.status === 'accepted' || db.rentals.some((x) => x.studentId === r.studentId && ['active', 'upcoming'].includes(x.status));

/** Module-level filter object (design RF/TF/…) mirrored into React state, so filters survive navigation. */
export function useModuleFilter<T extends object>(store: T) {
  const [f, setF] = useState<T>(() => ({ ...store }));
  const set = useCallback((patch: Partial<T>) => { Object.assign(store, patch); setF({ ...store }); }, [store]);
  return [f, set] as const;
}

/** Enter / Space activates a clickable card or row (design keydown handler). */
export const activateOnKey = (fn: () => void) => (e: KeyboardEvent) => {
  if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('button,a,select,input')) { e.preventDefault(); fn(); }
};

/** Owner property cell (design propCell) — uses the owner's cover photo. */
export function OwnerPropCell({ p, sub }: { p?: OwnerProperty | null; sub?: ReactNode }) {
  const { api } = useOwner();
  const { lt } = useI18n();
  if (!p) return <>—</>;
  return (
    <div className="cell-prop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={api.cover(p)} alt="" />
      <div><b>{lt(p.name)}</b><small>{sub ?? lt(AREA[p.area])}</small></div>
    </div>
  );
}

/** Rental key/value list (design rentalKV). */
export function RentalKV({ r }: { r: OwnerRental }) {
  const i = useI18n();
  const { t, lt, money } = i;
  const { api, fmt } = useOwner();
  const rows: [string, ReactNode][] = [
    [t('Property', 'العقار'), lt(api.prop(r.propertyId)?.name)],
    [t('Room · bed', 'الأوضة · السرير'), spaceLabel(i, api, r)],
    [t('Start', 'البداية'), fmt.fdate(r.startDate)],
    [t('End', 'النهاية'), fmt.fdate(r.endDate)],
    [t('Monthly rent', 'الإيجار الشهري'), money(r.monthlyRent)],
    [t('Deposit', 'التأمين'), money(r.deposit)],
    [t('Agreement signed', 'العقد ممضي'), r.agreementSigned ? t('Yes', 'أيوه') : t('No', 'لأ')],
    [t('Status', 'الحالة'), <StatusPill key="s" map={RENTAL_STATUS} k={r.status} />],
    ...(r.sourceRequestId ? [[t('From request', 'من طلب'), r.sourceRequestId] as [string, ReactNode]] : []),
    ...(r.notes ? [[t('Notes', 'ملاحظات'), r.notes] as [string, ReactNode]] : []),
  ];
  return <dl className="kv">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

/** Inline accept / reject / view buttons (design requestActions). */
export function RequestActions({ r, compact, onView, onStatus }: { r: OwnerRequest; compact?: boolean; onView: () => void; onStatus: (v: 'accepted' | 'rejected') => void }) {
  const { t } = useI18n();
  const stop = (fn: () => void) => (e: MouseEvent) => { e.stopPropagation(); fn(); };
  if (!OPEN_REQ.includes(r.status))
    return <button type="button" className="btn btn-ghost btn-sm" onClick={stop(onView)} aria-label={t('View', 'عرض')}><Icon name="eye" size="sm" />{compact ? '' : t('View', 'عرض')}</button>;
  return (
    <div className="rq-acts">
      <button type="button" className="btn btn-sm btn-cedar" onClick={stop(() => onStatus('accepted'))} title={t('Accept', 'قبول')}><Icon name="check" size="sm" />{compact ? '' : t('Accept', 'قبول')}</button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={stop(() => onStatus('rejected'))} title={t('Reject', 'رفض')} style={{ color: 'var(--rust)' }}><Icon name="close" size="sm" />{compact ? '' : t('Reject', 'رفض')}</button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={stop(onView)} title={t('View', 'عرض')} aria-label={t('View', 'عرض')}><Icon name="eye" size="sm" /></button>
    </div>
  );
}

/** Request card (design reqCard). */
export function RequestCard({ r, onView, onStatus }: { r: OwnerRequest; onView: () => void; onStatus: (v: 'accepted' | 'rejected') => void }) {
  const i = useI18n();
  const { t, lt, num } = i;
  const { api, fmt } = useOwner();
  const s = api.stu(r.studentId), p = api.prop(r.propertyId);
  const msg = lt(r.message);
  return (
    <article className={`c rq ${r.status === 'new' ? 'is-new' : ''}`} tabIndex={0} onClick={onView} onKeyDown={activateOnKey(onView)}
      aria-label={`${lt(REQUEST_KIND[r.kind])} · ${lt(s?.name)}`}>
      <Avatar initials={s?.initials ?? '?'} size={44} i={avIndex(s?.id ?? '')} />
      <div style={{ minWidth: 0 }}>
        <b style={{ color: 'var(--ink)' }}>{lt(s?.name)}</b> <span className="muted-s">· {s ? lt(UNIVERSITY[s.university]) : ''}</span>
        <div className="row wrap" style={{ ['--gap' as string]: '6px', marginTop: 6 }}>
          <Pill tone={r.kind === 'viewing' ? 'info' : 'warning'} dot={false}>{lt(REQUEST_KIND[r.kind])}</Pill>
          <StatusPill map={REQUEST_STATUS} k={r.status} />
        </div>
      </div>
      <div className="rq-hide-sm" style={{ minWidth: 0 }}>
        <b style={{ color: 'var(--cedar)', fontWeight: 600, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{lt(p?.name)}</b>
        <small className="muted-s">{spaceLabel(i, api, r)}</small>
        {msg && <p className="rq-msg" style={{ marginTop: 4 }}>“{msg}”</p>}
      </div>
      <div className="rq-hide-md muted-s" style={{ lineHeight: 1.6 }}>
        <Icon name="calendar" size="xs" /> {fmt.fdate(r.preferredDate, { day: 'numeric', month: 'short' })}{r.preferredTime ? ' · ' + r.preferredTime : ''}<br />
        <Icon name="users" size="xs" /> {t(`${r.occupants} occupant${r.occupants > 1 ? 's' : ''}`, `${num(r.occupants)} فرد`)}<br />
        <Icon name="clock" size="xs" /> {t('Sent', 'اتبعت')} {fmt.fdate(r.submittedAt, { day: 'numeric', month: 'short' })}
      </div>
      <RequestActions r={r} onView={onView} onStatus={onStatus} />
    </article>
  );
}
