'use client';

/* Shared bits for the owner property screens (design p-properties.js): type icons, owner property cell,
   the property actions menu items (status workflow) and the occupancy donut/legend (design p-overview.js). */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AREA } from '@/lib/portal/labels';
import type { OwnerProperty } from '@/lib/owner/types';
import { Icon, type IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { useOwner } from '@/components/owner/OwnerPortal';
import type { PropActions } from './usePropActions';

export const PTYPE_ICON: Record<string, IconName> = { full_apartment: 'building', shared_apartment: 'home', private_rooms: 'bed', shared_rooms: 'users', shared_beds: 'bunk' };

/** Owner-property version of the design propCell(). */
export function OwnerPropCell({ p, sub }: { p: OwnerProperty | null | undefined; sub?: ReactNode }) {
  const { lt } = useI18n();
  const { api } = useOwner();
  if (!p) return <>—</>;
  return (
    <div className="cell-prop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={api.cover(p)} alt="" />
      <div><b>{lt(p.name)}</b><small>{sub ?? lt(AREA[p.area])}</small></div>
    </div>
  );
}

/** Enter / Space activates a non-button clickable element. */
export const onEnter = (fn: () => void) => (e: React.KeyboardEvent) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); fn(); }
};

/** design propMenuItems(); `statusOnly` = the detail header's menu (items after the first three, no divider). */
export function PropMenuItems({ p, close, acts, statusOnly }: { p: OwnerProperty; close: () => void; acts: PropActions; statusOnly?: boolean }) {
  const { t } = useI18n();
  const { p: path } = useOwner();
  const run = (fn: () => void) => () => { close(); fn(); };
  return (
    <>
      {!statusOnly && <>
        <Link href={path('properties/' + p.id)} role="menuitem" onClick={close}><Icon name="eye" />{t('View details', 'عرض التفاصيل')}</Link>
        <button type="button" role="menuitem" onClick={run(() => acts.edit(p.id))}><Icon name="edit" />{t('Edit information', 'تعديل البيانات')}</button>
        <button type="button" role="menuitem" onClick={run(() => acts.preview(p.id))}><Icon name="external" />{t('Preview as student', 'معاينة زي الطالب')}</button>
        <hr />
      </>}
      {p.status === 'published' && <button type="button" role="menuitem" onClick={run(() => acts.action(p.id, 'unpublish'))}><Icon name="eyeOff" />{t('Unpublish', 'إيقاف النشر')}</button>}
      {p.status === 'unpublished' && <button type="button" role="menuitem" onClick={run(() => acts.action(p.id, 'publish'))}><Icon name="eye" />{t('Publish again', 'انشر تاني')}</button>}
      {(p.status === 'draft' || p.status === 'rejected') && <button type="button" role="menuitem" onClick={run(() => acts.action(p.id, 'submit'))}><Icon name="send" />{t('Submit for approval', 'ابعت للمراجعة')}</button>}
      {p.status === 'pending_approval' && <button type="button" role="menuitem" disabled><Icon name="clock" />{t('Awaiting MAKANZA review', 'مستني مراجعة مكانزا')}</button>}
      {p.status !== 'archived' && <button type="button" role="menuitem" onClick={run(() => acts.action(p.id, 'archive'))}><Icon name="archive" />{t('Archive', 'أرشفة')}</button>}
      <button type="button" role="menuitem" className="danger" disabled={!!p.deletionRequested} onClick={run(() => acts.action(p.id, 'delete'))}>
        <Icon name="trash" />{p.deletionRequested ? t('Deletion requested', 'الحذف مطلوب') : t('Request deletion', 'طلب حذف')}
      </button>
    </>
  );
}

type Occ = { total: number; occupied: number; reserved: number; available: number; maintenance: number; rate: number };
/** design donut() */
export function Donut({ o, size = 150 }: { o: Occ; size?: number }) {
  const { t } = useI18n();
  const { fmt } = useOwner();
  const R = 60, C = 2 * Math.PI * R;
  let off = 0;
  const segs = ([['var(--cedar)', o.occupied], ['var(--saffron)', o.reserved], ['#9cc5ae', o.available], ['var(--terracotta)', o.maintenance]] as const).filter((s) => s[1]);
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 150 150">
        <circle cx="75" cy="75" r={R} fill="none" stroke="var(--sand)" strokeWidth="18" />
        {segs.map(([c, v], i) => {
          const len = (C * v) / (o.total || 1);
          const el = <circle key={i} cx="75" cy="75" r={R} fill="none" stroke={c} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} />;
          off += len;
          return el;
        })}
      </svg>
      <div className="donut-c"><div><b className="num">{fmt.pct(o.rate)}</b><small className="micro">{t('occupied + reserved', 'مشغول + محجوز')}</small></div></div>
    </div>
  );
}
/** design legend() */
export function Legend({ o }: { o: Occ }) {
  const { t, num } = useI18n();
  return (
    <div className="legend">
      <div><i className="c-occ" />{t('Occupied', 'مشغول')}<b className="num">{num(o.occupied)}</b></div>
      <div><i className="c-res" />{t('Reserved', 'محجوز')}<b className="num">{num(o.reserved)}</b></div>
      <div><i className="c-av" />{t('Available', 'متاح')}<b className="num">{num(o.available)}</b></div>
      {o.maintenance > 0 && <div><i className="c-mt" />{t('Maintenance', 'صيانة')}<b className="num">{num(o.maintenance)}</b></div>}
      <div style={{ borderTop: '1px solid rgba(184,164,140,.4)', paddingTop: 10 }}>{t('Total beds', 'إجمالي السراير')}<b className="num">{num(o.total)}</b></div>
    </div>
  );
}
