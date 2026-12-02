'use client';

/* Local helpers for the money screens (design B2 shell.js/p-home.js bits not in portal/ui.tsx):
   noRentalState, rentalProgress, landlordCard (+ message modal), kv list, payment filters. */
import Link from 'next/link';
import { useCallback, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { daysLeft, rentalProgress } from '@/lib/student/api';
import type { Landlord, Rental } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { EmptyArt, Overlay, useFakeLoad, type OverlayProps } from '@/components/portal/ui';

/** Payment-history filters (design PF) — module scoped so they survive navigation like the design,
 *  and so "All N payments" on a rental can pre-filter the payments page. */
export const PF = { status: '', rental: '', q: '' };

/** `<dl class="kv">` from [label, value] rows. */
export function Kv({ rows, style }: { rows: [ReactNode, ReactNode][]; style?: React.CSSProperties }) {
  return (
    <dl className="kv" style={style}>
      {rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

/** Modal owned by a screen (needs live state in body + foot). Rendered into the portal root so the
 *  scoped `.portal .ov` styles apply and no card's stacking context can trap it. */
export function LocalOverlay(props: OverlayProps & { onClose: () => void }) {
  const root = typeof document !== 'undefined' ? document.querySelector('.app.portal') : null;
  return root ? createPortal(<Overlay {...props} />, root) : <Overlay {...props} />;
}


/* One implementation shared by every portal screen. */
export { NoRentalState, RentalProgress } from '../home/shared';
export { LandlordCard } from '../home/landlord';
