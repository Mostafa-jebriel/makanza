/**
 * Official MAKANZA logo artwork, served unmodified from /public/brand/logo (Logo Pack v1.0).
 * Guideline usage:
 *  - horizontal full-colour → website header on Linen/white (min 120 px wide)
 *  - horizontal reversed    → Cedar / dark surfaces (footer)
 *  - symbol                 → small spaces, avatars (min 24 px; favicon below that)
 * Product UI uses the Latin logo in both languages (Arabic lockups are marked "proposal" in the guidelines).
 */
const FILES = {
  'horizontal-full-colour': '1-Horizontal/makanza-horizontal-full-colour.svg',
  'horizontal-reversed': '1-Horizontal/makanza-horizontal-reversed.svg',
  'horizontal-white': '1-Horizontal/makanza-horizontal-white.svg',
  'symbol-full-colour': '3-Symbol/makanza-symbol-full-colour.svg',
  'symbol-reversed': '3-Symbol/makanza-symbol-reversed.svg',
  'stacked-full-colour': '2-Stacked/makanza-stacked-full-colour.svg',
} as const;

/** Intrinsic aspect ratios of the master SVGs (viewBox). */
const RATIO = { horizontal: 922.88 / 200, symbol: 208.74 / 200, stacked: 490.6 / 320 } as const;

export type LogoVariant = keyof typeof FILES;

export function Logo({ variant = 'horizontal-full-colour', height = 34, className }: { variant?: LogoVariant; height?: number; className?: string }) {
  const kind = variant.split('-')[0] as keyof typeof RATIO;
  const width = Math.round(height * RATIO[kind]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- vector master file, no optimisation needed
    <img src={`/brand/logo/${FILES[variant]}`} alt="MAKANZA" width={width} height={height} className={className} style={{ height, width: 'auto' }} />
  );
}
