'use client';

/* Helpers for the People screens (design a-people.js top-level helpers + the a-main.js modal helpers
   reasonBox / needReason / foot that the owner / account actions use). */
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { AdminDB, AnyUser, Owner, Property, Student } from '@/lib/admin/types';
import type { AdminApi } from '@/lib/admin/api';
import { pimg } from '@/lib/admin/data';
import { TODAY } from '@/lib/admin/dates';
import { AREA } from '@/lib/portal/labels';
import { L } from '@/lib/i18n';
import { Icon } from '@/components/Icon';
import { EmptyState, Overlay } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { Back } from '../ui';

/** Ids of users with an open report, plus owners flagged as reported (design `reportedIds()`). */
export const reportedIds = (db: AdminDB) =>
  new Set([...db.reports.filter((r) => r.status === 'open').map((r) => r.target), ...db.owners.filter((o) => o.reported).map((o) => o.id)]);

/** Listings, rentals, commissions, rent and rating of an owner (design `ownerStats()`). */
export function ownerStats(db: AdminDB, api: AdminApi, o: Owner) {
  const ps = db.properties.filter((p) => p.ownerId === o.id), rs = db.rentals.filter((r) => r.ownerId === o.id), cs = db.commissions.filter((c) => c.ownerId === o.id);
  const rv = db.reviews.filter((r) => r.ownerId === o.id && r.status === 'published');
  return {
    ps, rs, cs,
    live: ps.filter((p) => p.status === 'published').length,
    active: rs.filter((r) => api.isRentalActiveOn(r, TODAY)).length,
    rent: api.sum(db.rentPayments.filter((p) => p.ownerId === o.id), (p) => p.amountPaid),
    comCol: api.sum(cs.filter((c) => c.status === 'collected'), (c) => c.amount),
    comOpen: api.sum(cs.filter((c) => c.status === 'pending' || c.status === 'overdue'), (c) => c.amount),
    rating: rv.length ? api.sum(rv, (r) => r.rating) / rv.length : null,
  };
}
export type OwnerStats = ReturnType<typeof ownerStats>;

/** Current (active) or upcoming rental of a student (design `stuRental()`). */
export const stuRental = (db: AdminDB, api: AdminApi, s: Student) =>
  db.rentals.find((r) => r.studentId === s.id && api.isRentalActiveOn(r, TODAY)) || db.rentals.find((r) => r.studentId === s.id && r.status === 'upcoming');

/** Rating with one decimal (design `num(x.toFixed(1))`). */
export function useDec1() {
  const { isAr } = useI18n();
  const nf = new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (n: number) => nf.format(n);
}

/** Masked phone + "Reveal" with confirmation and activity log (design `protectedPhone()` + ACT.reveal). */
export function ProtectedPhone({ u }: { u: AnyUser & { phone: string } }) {
  const { t } = useI18n();
  const { confirm, actions, toastMsg } = useAdmin();
  const reveal = () => confirm({
    title: t('Reveal phone number?', 'تظهر رقم التليفون؟'),
    body: t('Viewing personal contact data is recorded in the activity log with your name.', 'عرض بيانات التواصل الشخصية بيتسجّل في سجل النشاط باسمك.'),
    label: t('Reveal', 'إظهار'),
    onOk: () => {
      actions.mutate((_db, { log }) => log('reveal_pii', L('Viewed phone number', 'شاف رقم تليفون'), u.id));
      const demo = u.phone.replace(/•/g, '0');
      toastMsg(t(`Demo number: ${demo} — logged`, `رقم تجريبي: ${demo} — اتسجّل`), 'lock');
    },
  });
  return (
    <span className="prot">
      <Icon name="lock" size="xs" /><span className="num">{u.phone}</span>
      <button type="button" className="link" onClick={reveal}>{t('Reveal', 'إظهار')}</button>
    </span>
  );
}

/** Property cell with the console's photo helper (design `propCell()`). */
export function APropCell({ p, sub }: { p?: Property | null; sub?: ReactNode }) {
  const { lt } = useI18n();
  if (!p) return <>—</>;
  return (
    <div className="cell-prop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pimg(p)} alt="" />
      <div><b>{lt(p.name)}</b><small>{sub ?? lt(AREA[p.area])}</small></div>
    </div>
  );
}

/** Confirmation modal with an optional required reason (design openOverlay + reasonBox/needReason/foot). */
export function ActionModal({ title, intro, reason, okLabel, danger, onOk, onClose }: {
  title: string; intro?: ReactNode; reason?: { label: string; placeholder?: string }; okLabel: string; danger?: boolean;
  onOk: (reason: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const [v, setV] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const ok = () => {
    const r = v.trim();
    if (reason && r.length < 5) { setErr(t('Write a short reason (5+ characters).', 'اكتب سبب قصير (٥ حروف أو أكتر).')); return; }
    onOk(r);
  };
  return (
    <Overlay
      title={title} size="sm" onClose={onClose}
      body={<>
        {intro && <p className="muted">{intro}</p>}
        {reason && (
          <div className={`field ${err ? 'has-err' : ''}`}>
            <label className="label" htmlFor="ppl-rsn">{reason.label} <span style={{ color: 'var(--terracotta)' }}>*</span></label>
            <textarea className="textarea" id="ppl-rsn" placeholder={reason.placeholder ?? ''} value={v} aria-invalid={!!err}
              onChange={(e) => { setV(e.target.value); if (err) setErr(null); }} />
            {err && <span className="err-m" role="alert">{err}</span>}
          </div>
        )}
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={ok}>{okLabel}</button>
      </>}
    />
  );
}

/** Unknown id on a detail page (design `emptyState(title, '')`) with a way back. */
export function NotFound({ title, back, backLabel }: { title: string; back: string; backLabel: string }) {
  const { t } = useI18n();
  return (
    <>
      <Back href={back}>{backLabel}</Back>
      <div className="c" style={{ padding: '48px 24px', textAlign: 'center' }}>
        <EmptyState title={title} body={t('It may have been removed, or the link is wrong.', 'ممكن يكون اتشال، أو اللينك غلط.')}
          action={<Link className="btn btn-outline btn-sm" href={back}><Icon name="arrowL" size="sm" />{backLabel}</Link>} />
      </div>
    </>
  );
}

/** DataTable `onExport`: log + toast like the design's dtExport(). */
export function useExportLog() {
  const { t, num } = useI18n();
  const { actions, toastMsg } = useAdmin();
  return (count: number, name: string) => {
    actions.mutate((_db, { log }) => log('export_report', L('Exported report', 'صدّر تقرير'), name));
    toastMsg(t(`Exported ${num(count)} rows (mock data)`, `اتصدّر ${num(count)} صف (بيانات تجريبية)`), 'download');
  };
}
