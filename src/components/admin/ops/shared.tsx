'use client';

/* Shared bits for the Ops screens (maintenance · reviews · complaints · notifications). */
import { useSearchParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { AREA } from '@/lib/portal/labels';
import { pimg } from '@/lib/admin/data';
import type { Property } from '@/lib/admin/types';
import { useI18n } from '@/components/providers/AppProvider';

/** Design `propCell()` for the console's Property type. */
export function AdminPropCell({ p, sub }: { p?: Property | null; sub?: ReactNode }) {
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

/** URL state (`?tab=`, `?open=`, `?compose=1`). Must render inside <Suspense>. */
export function useOpsQuery() {
  const sp = useSearchParams();
  return { tab: sp.get('tab') ?? undefined, open: sp.get('open'), compose: sp.get('compose') === '1' };
}

/** Run `fn(id)` once per `?open=<id>` value (design UI.openers[route]). */
export function useOpenParam(open: string | null, fn: (id: string) => void) {
  useEffect(() => { if (open) fn(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const PRIO_ORDER = ['low', 'medium', 'high', 'urgent'];
