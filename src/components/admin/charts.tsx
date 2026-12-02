'use client';

/* ==========================================================
   ChartCard primitives — dependency-free SVG charts with hover/focus
   tooltips, legends and accessible labels. Port of admin/src/a-charts.js.
   Markup and class names are identical to the design so
   src/styles/admin-portal.css (.portal-a .ch / .hb / .dn / .spk / .ch-tip) applies unchanged.
   ========================================================== */

import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { portalFormat } from '@/lib/student/format';

/** Brand palette used by the admin charts (design `C`). */
export const C = { cedar: '#183A37', terra: '#C4532D', saff: '#E8A33D', clay: '#B8A48C', olive: '#5C6660', sand: '#EFE3D0', rust: '#A8441F', sage: '#7f9c8f' } as const;

/** One data series of a line / bar chart. */
export interface ChartSeries {
  /** Legend + tooltip name (already localised). */
  name: string;
  /** CSS colour of the line / bar. */
  color: string;
  /** One value per label. */
  values: number[];
  /** Line chart only: fill a soft gradient under the line. */
  area?: boolean;
  /** Line chart only: dashed stroke (also reflected in the legend swatch). */
  dash?: boolean;
}

/** Horizontal-bar item. */
export interface HBarItem { label: string; v: number; color?: string }
/** Donut slice. */
export interface DonutPart { label: string; v: number; color: string }

/* ---------- helpers ---------- */
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const niceMax = (v: number) => { if (v <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; };
/** Compact axis number: 12k / 1.5M (Arabic: ١٢ ألف / ١٫٥ م). */
export const shortNum = (v: number, ar: boolean) => {
  const a = Math.abs(v);
  const s = a >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + (ar ? ' م' : 'M') : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, '') + (ar ? ' ألف' : 'k') : String(Math.round(v));
  return ar ? s.replace(/\d/g, d => AR_DIGITS[+d]).replace('.', '٫') : s;
};
const sumOf = <T,>(arr: readonly T[], f: (x: T) => number) => arr.reduce((a, x) => a + (f(x) || 0), 0);
const safeId = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '');
/** Local YYYY-MM-DD (used in export filenames when no `today` is given). */
export const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Save text as a file in the browser (Blob + temporary <a download>). */
export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Quote one CSV cell. */
export const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
/** Build a CSV string with a UTF-8 BOM (so Arabic opens correctly in Excel). */
export const toCsv = (rows: unknown[][]) => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\n');

/* ---------- tooltip ---------- */
/** Tooltip payload: title + rows of [label, formatted value, swatch colour ('' = none)]. */
export interface TipData { t: string; r: [string, string, string][] }

/**
 * Shared tooltip behaviour (design: global `[data-tip]` mousemove handler).
 * Renders one `.ch-tip` into the closest `.portal-a` (so the scoped CSS applies), positioned
 * next to the pointer, or above the focused element for keyboard users.
 */
function useChartTip() {
  const rootRef = useRef<HTMLElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const pos = useRef({ x: 0, y: 0 });
  const [data, setData] = useState<TipData | null>(null);
  const [host, setHost] = useState<Element | null>(null);

  const place = useCallback(() => {
    const tip = tipRef.current; if (!tip) return;
    const tw = tip.offsetWidth, th = tip.offsetHeight, { x: cx, y: cy } = pos.current;
    let x = cx + 14, y = cy - th - 12;
    if (x + tw > window.innerWidth - 8) x = cx - tw - 14;
    if (x < 8) x = 8;
    if (y < 8) y = cy + 16;
    tip.style.transform = `translate(${x}px,${y}px)`;
  }, []);
  useLayoutEffect(() => { if (data) place(); }, [data, place]);

  const show = useCallback((d: TipData, x: number, y: number) => {
    pos.current = { x, y };
    if (!host) setHost(rootRef.current?.closest('.portal-a') ?? document.body);
    setData(prev => (prev && prev.t === d.t && JSON.stringify(prev.r) === JSON.stringify(d.r) ? prev : d));
    place();
  }, [host, place]);
  const hide = useCallback(() => setData(null), []);
  const showAt = useCallback((d: TipData, el: Element) => { const r = el.getBoundingClientRect(); show(d, r.left + r.width / 2, r.top + Math.min(r.height / 2, 24)); }, [show]);

  /** Pointer + focus handlers for one hoverable element. */
  const bind = useCallback((d: TipData) => ({
    onPointerEnter: (e: PointerEvent<Element>) => show(d, e.clientX, e.clientY),
    onPointerMove: (e: PointerEvent<Element>) => show(d, e.clientX, e.clientY),
    onPointerLeave: hide,
    onFocus: (e: FocusEvent<Element>) => showAt(d, e.currentTarget),
    onBlur: hide,
    onKeyDown: (e: KeyboardEvent<Element>) => { if (e.key === 'Escape') hide(); },
  }), [show, showAt, hide]);

  const node = data && host ? createPortal(
    <div ref={tipRef} className="ch-tip on" role="tooltip" aria-live="polite">
      <b>{data.t}</b>
      {data.r.map((r, i) => <div key={i}>{r[2] ? <i style={{ background: r[2] }} /> : <i />}<span>{r[0]}</span><strong>{r[1]}</strong></div>)}
    </div>, host) : null;

  return { rootRef, bind, show, showAt, hide, node };
}

/** Legend row (`.ch-leg`). */
function Legend({ series }: { series: ChartSeries[] }) {
  return (
    <div className="ch-leg">
      {series.map((s, i) => (
        <span key={i}><i style={{ background: s.dash ? `repeating-linear-gradient(90deg,${s.color} 0 4px,transparent 4px 7px)` : s.color }} />{s.name}</span>
      ))}
    </div>
  );
}

/** Keyboard navigation over the columns of a line / bar chart (← → Home End, Esc). */
function useIndexNav(n: number, tip: ReturnType<typeof useChartTip>, tipFor: (i: number) => TipData) {
  const [active, setActive] = useState<number | null>(null);
  const hitRefs = useRef<(SVGRectElement | null)[]>([]);
  const go = (i: number) => { const k = Math.max(0, Math.min(n - 1, i)); setActive(k); const el = hitRefs.current[k]; if (el) tip.showAt(tipFor(k), el); };
  const svgProps = {
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent<SVGSVGElement>) => {
      if (!n) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(active === null ? 0 : active + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(active === null ? n - 1 : active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(0); }
      else if (e.key === 'End') { e.preventDefault(); go(n - 1); }
      else if (e.key === 'Escape') { setActive(null); tip.hide(); }
    },
    onFocus: () => go(active ?? 0),
    onBlur: () => { setActive(null); tip.hide(); },
  };
  return { active, hitRefs, svgProps };
}

const HIT_ON: CSSProperties = { fill: 'rgba(24,58,55,.05)' };
const kbHint = (t: (en: string, ar: string) => string) => t('Use the arrow keys to read each value', 'استخدم الأسهم عشان تقرا كل قيمة');

/* ---------- line / area chart ---------- */
export interface LineChartProps {
  /** X-axis labels (already localised). */
  labels: string[];
  series: ChartSeries[];
  /** SVG height in px (default 260). */
  h?: number;
  /** Format values as money (tooltip) and compact money (axis). */
  money?: boolean;
  /** Accessible label; defaults to the series names. */
  label?: string;
  /** Reverse the x-axis in Arabic (design keeps charts LTR, so this is off by default). */
  mirrorRtl?: boolean;
}

/** Line / area chart (design `lineChart`). Multi-series charts show a legend. */
export function LineChart({ labels: rawLabels, series: rawSeries, h = 260, money: isM = false, label, mirrorRtl = false }: LineChartProps) {
  const i18n = useI18n();
  const uid = safeId(useId());
  const tip = useChartTip();
  const flip = mirrorRtl && i18n.isAr;
  const labels = flip ? [...rawLabels].reverse() : rawLabels;
  const series = flip ? rawSeries.map(s => ({ ...s, values: [...s.values].reverse() })) : rawSeries;
  const fmtV = (v: number) => (isM ? i18n.money(Math.round(v)) : i18n.num(Math.round(v)));
  const tipFor = (i: number): TipData => ({ t: labels[i], r: series.map(s => [s.name, fmtV(s.values[i] ?? 0), s.color]) });
  const nav = useIndexNav(labels.length, tip, tipFor);

  const W = 720, H = h, pl = 54, pr = 14, pt = 14, pb = 30, n = labels.length;
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
  const x = (i: number) => pl + (n === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1));
  const y = (v: number) => pt + (H - pt - pb) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f * max);
  const step = Math.ceil(n / 9);
  const hitW = (W - pl - pr) / Math.max(1, n - 1);
  const aria = label ?? series.map(s => s.name).join(', ');

  return (
    <div className="ch" ref={el => { tip.rootRef.current = el; }}>
      {series.length > 1 && <Legend series={series} />}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: H }} role="img" aria-label={`${aria}. ${kbHint(i18n.t)}`} {...nav.svgProps}>
        {ticks.map((t, k) => (
          <g key={k}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} className="ch-grid" />
            <text x={pl - 8} y={y(t) + 4} textAnchor="end" className="ch-ax">{shortNum(t, i18n.isAr)}</text>
          </g>
        ))}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => [x(i), y(v)] as const);
          const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
          const gid = `g${uid}${si}`;
          return (
            <g key={si}>
              <defs>
                <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity=".22" />
                  <stop offset="1" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              </defs>
              {s.area && <path d={`${d} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} fill={`url(#${gid})`} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? '5 5' : undefined} />
              {n <= 24 && pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={nav.active === i ? 4.5 : 3} fill="#fff" stroke={s.color} strokeWidth="2" />)}
            </g>
          );
        })}
        {labels.map((l, i) => ((i % step === 0 || i === n - 1) && !(i === n - 1 && (n - 1) % step !== 0 && (n - 1) % step < step / 2)
          ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="ch-ax">{l}</text> : null))}
        {labels.map((_, i) => (
          <rect key={i} ref={el => { nav.hitRefs.current[i] = el; }} className="ch-hit" x={x(i) - (W - pl - pr) / (2 * Math.max(1, n - 1))} y={pt} width={hitW} height={H - pt - pb}
            style={nav.active === i ? HIT_ON : undefined}
            onPointerEnter={e => tip.show(tipFor(i), e.clientX, e.clientY)} onPointerMove={e => tip.show(tipFor(i), e.clientX, e.clientY)} onPointerLeave={tip.hide} />
        ))}
      </svg>
      {tip.node}
    </div>
  );
}

/* ---------- grouped / stacked bars ---------- */
export interface BarChartProps {
  labels: string[];
  series: ChartSeries[];
  /** SVG height in px (default 260). */
  h?: number;
  money?: boolean;
  /** Stack series on top of each other (tooltip then adds a Total row). */
  stacked?: boolean;
  label?: string;
  /** Reverse the x-axis in Arabic (off by default, like the design). */
  mirrorRtl?: boolean;
}

/** Grouped or stacked vertical bar chart (design `barChart`). */
export function BarChart({ labels: rawLabels, series: rawSeries, h = 260, money: isM = false, stacked = false, label, mirrorRtl = false }: BarChartProps) {
  const i18n = useI18n();
  const tip = useChartTip();
  const flip = mirrorRtl && i18n.isAr;
  const labels = flip ? [...rawLabels].reverse() : rawLabels;
  const series = flip ? rawSeries.map(s => ({ ...s, values: [...s.values].reverse() })) : rawSeries;
  const fmtV = (v: number) => (isM ? i18n.money(Math.round(v)) : i18n.num(Math.round(v)));

  const W = 720, H = h, pl = 54, pr = 10, pt = 14, pb = 30, n = labels.length;
  const totals = labels.map((_, i) => (stacked ? sumOf(series, s => s.values[i]) : Math.max(...series.map(s => s.values[i] ?? 0))));
  const max = niceMax(Math.max(1, ...totals));
  const y = (v: number) => pt + (H - pt - pb) * (1 - v / max);
  const bw = (W - pl - pr) / Math.max(1, n), inner = bw * 0.64, gw = stacked ? inner : inner / Math.max(1, series.length);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f * max), step = Math.ceil(n / 12);
  const tipFor = (i: number): TipData => ({
    t: labels[i],
    r: series.map(s => [s.name, fmtV(s.values[i] ?? 0), s.color] as [string, string, string])
      .concat(stacked && series.length > 1 ? [[i18n.t('Total', 'الإجمالي'), fmtV(totals[i]), '']] : []),
  });
  const nav = useIndexNav(n, tip, tipFor);
  const aria = label ?? series.map(s => s.name).join(', ');

  return (
    <div className="ch" ref={el => { tip.rootRef.current = el; }}>
      {series.length > 1 && <Legend series={series} />}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: H }} role="img" aria-label={`${aria}. ${kbHint(i18n.t)}`} {...nav.svgProps}>
        {ticks.map((t, k) => (
          <g key={k}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} className="ch-grid" />
            <text x={pl - 8} y={y(t) + 4} textAnchor="end" className="ch-ax">{shortNum(t, i18n.isAr)}</text>
          </g>
        ))}
        {labels.map((_, i) => {
          let acc = 0;
          const x0 = pl + i * bw + (bw - inner) / 2;
          return (
            <g key={i}>
              {series.map((s, si) => {
                const v = s.values[i]; if (!v) return null;
                const top = stacked ? y(acc + v) : y(v), bot = stacked ? y(acc) : y(0);
                acc += v;
                return <rect key={si} x={+(x0 + (stacked ? 0 : si * gw)).toFixed(1)} y={+top.toFixed(1)} width={+Math.max(2, gw - (stacked ? 0 : 2)).toFixed(1)} height={+Math.max(0, bot - top).toFixed(1)} rx={stacked ? 2 : 4} fill={s.color} />;
              })}
              <rect ref={el => { nav.hitRefs.current[i] = el; }} className="ch-hit" x={pl + i * bw} y={pt} width={bw} height={H - pt - pb} style={nav.active === i ? HIT_ON : undefined}
                onPointerEnter={e => tip.show(tipFor(i), e.clientX, e.clientY)} onPointerMove={e => tip.show(tipFor(i), e.clientX, e.clientY)} onPointerLeave={tip.hide} />
            </g>
          );
        })}
        {labels.map((l, i) => (i % step === 0 ? <text key={i} x={pl + i * bw + bw / 2} y={H - 8} textAnchor="middle" className="ch-ax">{l}</text> : null))}
      </svg>
      {tip.node}
    </div>
  );
}

/* ---------- horizontal bars ---------- */
export interface HBarsProps {
  items: HBarItem[];
  /** Format values as money (compact in the row, full in the tooltip). */
  money?: boolean;
  /** Default bar colour (items may override). */
  color?: string;
  /** Denominator for the Share row; defaults to the sum of the items. */
  total?: number;
}

/** Horizontal bar list (design `hbars`). Rows are focusable and show the tooltip on focus. */
export function HBars({ items, money: isM = false, color = C.cedar, total }: HBarsProps) {
  const i18n = useI18n();
  const { pct } = useMemo(() => portalFormat(i18n), [i18n]);
  const tip = useChartTip();
  const max = Math.max(1, ...items.map(i => i.v)), all = total ?? sumOf(items, i => i.v);
  if (!items.length || !all) return <p className="muted-s" style={{ padding: '12px 0' }}>{i18n.t('No records in this period.', 'مفيش سجلات في الفترة دي.')}</p>;
  const fmtV = (v: number) => (isM ? i18n.money(Math.round(v)) : i18n.num(Math.round(v)));
  return (
    <div className="hb" ref={el => { tip.rootRef.current = el; }}>
      {items.map((it, k) => {
        const c = it.color || color;
        const valueText = isM ? shortNum(it.v, i18n.isAr) : i18n.num(it.v);
        return (
          <div key={k} className="hb-r" tabIndex={0} aria-label={`${it.label}: ${fmtV(it.v)} (${pct(it.v / all)})`}
            {...tip.bind({ t: it.label, r: [[i18n.t('Value', 'القيمة'), fmtV(it.v), c], [i18n.t('Share', 'النسبة'), pct(it.v / all), '']] })}>
            <span className="hb-l">{it.label}</span>
            <span className="hb-t"><i style={{ width: `${(it.v / max * 100).toFixed(1)}%`, background: c }} /></span>
            <b className="num">{valueText}</b>
          </div>
        );
      })}
      {tip.node}
    </div>
  );
}

/* ---------- donut ---------- */
export interface DonutProps {
  parts: DonutPart[];
  /** Diameter in px (default 168). */
  size?: number;
  /** Big centre value; defaults to the formatted total. */
  center?: ReactNode;
  /** Small caption under the centre value (e.g. "properties"). */
  sub?: ReactNode;
}

/** Donut chart with legend (design `donutChart`). */
export function Donut({ parts, size = 168, center, sub }: DonutProps) {
  const i18n = useI18n();
  const { pct } = useMemo(() => portalFormat(i18n), [i18n]);
  const tip = useChartTip();
  const tot = sumOf(parts, p => p.v) || 1, R = size / 2 - 14, Cc = 2 * Math.PI * R, m = size / 2;
  let off = 0;
  return (
    <div className="dn" ref={el => { tip.rootRef.current = el; }}>
      <div className="dn-g" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={m} cy={m} r={R} fill="none" stroke="#f1e9dc" strokeWidth="18" />
          {parts.map((p, k) => {
            const L = Cc * p.v / tot, o = off; off += L;
            if (!p.v) return null;
            return (
              <circle key={k} cx={m} cy={m} r={R} fill="none" stroke={p.color} strokeWidth="18" strokeDasharray={`${Math.max(0, L - 2)} ${Cc}`} strokeDashoffset={-o}
                transform={`rotate(-90 ${m} ${m})`} className="dn-s" tabIndex={0} role="img" aria-label={`${p.label}: ${i18n.num(p.v)} (${pct(p.v / tot)})`}
                {...tip.bind({ t: p.label, r: [[i18n.t('Count', 'العدد'), i18n.num(p.v), p.color], [i18n.t('Share', 'النسبة'), pct(p.v / tot), '']] })} />
            );
          })}
        </svg>
        <div className="dn-c"><b className="num">{center ?? i18n.num(sumOf(parts, p => p.v))}</b><small>{sub ?? ''}</small></div>
      </div>
      <div className="dn-l">
        {parts.map((p, k) => <div key={k}><i style={{ background: p.color }} /><span>{p.label}</span><b className="num">{i18n.num(p.v)}</b><small>{pct(p.v / tot)}</small></div>)}
      </div>
      {tip.node}
    </div>
  );
}

/* ---------- sparkline ---------- */
export interface SparklineProps { values: number[]; color?: string; w?: number; h?: number }

/** Decorative sparkline (`svg.spk`, aria-hidden) — design `spark(values, color, w, h)`. */
export function Sparkline({ values, color = C.cedar, w = 96, h = 30 }: SparklineProps) {
  if (!values.length) return null;
  const max = Math.max(...values), min = Math.min(...values), rg = max - min || 1;
  const pts = values.map((v, i) => [(i * (w - 4) / Math.max(1, values.length - 1) + 2).toFixed(1), (h - 3 - (v - min) / rg * (h - 6)).toFixed(1)].join(' '));
  const line = `M${pts.join(' L')}`;
  return (
    <svg className="spk" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${line} L${w - 2} ${h} L2 ${h}Z`} fill={color} opacity=".1" />
      <path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- card wrapper ---------- */
/** Build the chart CSV (design `exportSeries`): Period column + one column per series. */
export function seriesCsv(labels: string[], series: ChartSeries[], periodHeader: string) {
  return toCsv([[periodHeader, ...series.map(s => s.name)], ...labels.map((l, i) => [l, ...series.map(s => s.values[i] ?? 0)])]);
}

export interface ChartCardProps {
  title: ReactNode;
  sub?: ReactNode;
  /** Extra header actions (rendered before the CSV button). */
  actions?: ReactNode;
  /** Extra classes on the `section.c` (e.g. 'span-2' inside `.ogrid`). */
  className?: string;
  children: ReactNode;
  /** When set together with `exportData`, shows a "CSV" button downloading `makanza-{exportName}-{today}.csv`. */
  exportName?: string;
  /** Chart data to export (labels + series). */
  exportData?: { labels: string[]; series: ChartSeries[] };
  /** Date stamp for the filename (YYYY-MM-DD); defaults to the local date. */
  today?: string;
  /** Called after the file was generated (log the admin action / show a toast here). */
  onExport?: (name: string) => void;
}

/**
 * Card shell used around charts (design `section()` + `chartCard()`):
 * `<section class="c"><div class="c-h">title/sub · actions</div><div class="c-b">children</div></section>`.
 */
export function ChartCard({ title, sub, actions, className = '', children, exportName, exportData, today, onExport }: ChartCardProps) {
  const { t } = useI18n();
  const canExport = !!(exportName && exportData);
  const doExport = () => {
    if (!exportName || !exportData) return;
    downloadText(`makanza-${exportName}-${today ?? isoToday()}.csv`, seriesCsv(exportData.labels, exportData.series, t('Period', 'الفترة')));
    onExport?.(exportName);
  };
  return (
    <section className={`c ${className}`.trim()}>
      <div className="c-h">
        <div><h2>{title}</h2>{sub ? <p>{sub}</p> : null}</div>
        {(actions || canExport) && (
          <div className="row wrap" style={{ '--gap': '8px' } as CSSProperties}>
            {actions}
            {canExport && <button type="button" className="btn btn-ghost btn-sm" onClick={doExport} title={t('Export as CSV', 'صدّر CSV')}><Icon name="download" size="sm" />CSV</button>}
          </div>
        )}
      </div>
      <div className="c-b">{children}</div>
    </section>
  );
}
