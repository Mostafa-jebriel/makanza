'use client';

import { useOwner } from '../OwnerPortal';

/** Circular occupancy gauge (design b-overview.js ringGauge). */
export function RingGauge({ rate, size = 64, stroke = 7, color = 'var(--cedar)' }: { rate: number; size?: number; stroke?: number; color?: string }) {
  const { fmt } = useOwner();
  const R = (size - stroke) / 2, C = 2 * Math.PI * R, h = size / 2;
  return (
    <span className="xring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={h} cy={h} r={R} fill="none" stroke="var(--sand)" strokeWidth={stroke} />
        <circle cx={h} cy={h} r={R} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${C * rate} ${C}`} transform={`rotate(-90 ${h} ${h})`} />
      </svg>
      <b className="num">{fmt.pct(rate)}</b>
    </span>
  );
}
