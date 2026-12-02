import type { CSSProperties } from 'react';

/** Inline style with the design system's `--gap` custom property (used by .stack / .row / .grid). */
export const gap = (g: number | string, extra?: CSSProperties): CSSProperties =>
  ({ ['--gap' as string]: typeof g === 'number' ? `${g}px` : g, ...extra }) as CSSProperties;
