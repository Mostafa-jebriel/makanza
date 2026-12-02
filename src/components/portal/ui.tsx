'use client';

/* Shared portal building blocks (design B2 helpers.js) — class names map to styles/portal.css. */
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { LText } from '@/lib/i18n';
import type { StatusDef } from '@/lib/portal/labels';
import { UNIVERSITY, AREA } from '@/lib/portal/labels';
import { imgSrc } from '@/lib/listing';
import type { Property } from '@/lib/student/types';
import { Icon, type IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

export const Pill = ({ tone, children, dot = true }: { tone: string; children: ReactNode; dot?: boolean }) => (
  <span className={`pill tone-${tone}${dot ? ' dot' : ''}`}>{children}</span>
);

/** Status pill from a labels.ts status map. */
export function StatusPill({ map, k }: { map: Record<string, StatusDef>; k?: string | null }) {
  const { lt } = useI18n();
  const d = k ? map[k] : undefined;
  return d ? <Pill tone={d.tone}>{lt(d.label)}</Pill> : null;
}

export function DemoTag({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  return <span className="demo-tag"><Icon name="info" size="xs" />{children ?? t('Demo data', 'بيانات تجريبية')}</span>;
}

const AVC = [
  { background: 'var(--saffron)', color: 'var(--ink)' },
  { background: 'var(--sand)', color: 'var(--cedar)' },
  { background: 'var(--cedar-10)', color: 'var(--cedar)' },
  { background: 'var(--terracotta-10)', color: 'var(--rust)' },
];
export function Avatar({ initials, size = 38, i = 0, photo }: { initials: string; size?: number; i?: number; photo?: string | null }) {
  if (photo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" className="av-img" style={{ width: size, height: size }} />;
  return <span className="av" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ...AVC[i % 4] }}>{initials}</span>;
}
/** Stable colour index from an id like "rm-7". */
export const avIndex = (id: string) => parseInt(String(id).replace(/\D/g, ''), 10) || 0;

export function PersonCell({ p, sub }: { p: { id: string; initials: string; name: LText; university?: string }; sub?: ReactNode }) {
  const { lt } = useI18n();
  return (
    <div className="cell-person">
      <Avatar initials={p.initials} i={avIndex(p.id)} />
      <div><b>{lt(p.name)}</b><small>{sub ?? (p.university ? lt(UNIVERSITY[p.university]) : '')}</small></div>
    </div>
  );
}

export const propImg = (p?: Property | null) => imgSrc(p?.photos?.[0] ?? 'hero');
export function PropCell({ p, sub }: { p: Property | null; sub?: ReactNode }) {
  const { lt } = useI18n();
  if (!p) return <>—</>;
  return (
    <div className="cell-prop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={propImg(p)} alt="" />
      <div><b>{lt(p.name)}</b><small>{sub ?? lt(AREA[p.area])}</small></div>
    </div>
  );
}

export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${n}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" className={i <= n ? '' : 'off'} style={{ width: size, height: size }} />)}
    </span>
  );
}

/** Page header (`.ph`). */
export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ph">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {actions && <div className="ph-actions">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon, tone, value, label, hint, href }: { icon: IconName; tone: string; value: ReactNode; label: ReactNode; hint?: ReactNode; href?: string }) {
  const inner = (
    <>
      <span className={`stat-ic ${tone}`}><Icon name={icon} /></span>
      <div className="stat-v num">{value}</div>
      <div className="stat-l">{label}</div>
      {hint && <div className="stat-h">{hint}</div>}
    </>
  );
  return href ? <Link href={href} className="c stat-c">{inner}</Link> : <div className="c stat-c">{inner}</div>;
}

/** The roofline + M illustration used by empty states (palette colours). */
export const EmptyArt = () => (
  <svg className="empty-art" viewBox="0 0 120 96" aria-hidden="true">
    <path d="M10 44 60 8l50 36" fill="none" stroke="#C4532D" strokeWidth="5" />
    <path d="M26 90V50l34 30 34-30v40" fill="none" stroke="#183A37" strokeWidth="5" />
    <rect x="54" y="30" width="12" height="12" fill="#E8A33D" />
  </svg>
);
export function EmptyState({ title, body, action }: { title: ReactNode; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <EmptyArt />
      <h3 className="h3">{title}</h3>
      <p className="muted" style={{ maxWidth: 440, margin: '6px auto 18px' }}>{body}</p>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="link" style={{ fontSize: 14, marginBottom: 14 }}><Icon name="arrowL" size="xs" />{children}</Link>;
}

/** Labelled form field with inline error (`.field` + `.err-m`, error class `has-err`). */
export function Field({ label, htmlFor, req, hint, error, className = '', children }: { label?: ReactNode; htmlFor?: string; req?: boolean; hint?: ReactNode; error?: string | null; className?: string; children: ReactNode }) {
  return (
    <div className={`field ${error ? 'has-err' : ''} ${className}`}>
      {label && <label className="label" htmlFor={htmlFor}>{label}{req && <> <span style={{ color: 'var(--terracotta)' }}>*</span></>}</label>}
      {children}
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="err-m" role="alert">{error}</span>}
    </div>
  );
}

/** Kebab / avatar dropdown (`.mn`). Closes on outside click and Escape. */
export function Menu({ label, trigger, children, triggerClass = 'icon-btn' }: { label: string; trigger?: ReactNode; children: (close: () => void) => ReactNode; triggerClass?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="mn" ref={ref}>
      <button type="button" className={triggerClass} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}>
        {trigger ?? <Icon name="more" />}
      </button>
      {open && <div className="mn-pop" role="menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}

/** Button that shows the design's loading state for a short fake request, then runs `onDone`. */
export function useFakeLoad() {
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const run = useCallback((cb: () => void, ms = 650) => {
    setLoading(true);
    timer.current = setTimeout(() => { setLoading(false); cb(); }, ms);
  }, []);
  return [loading, run] as const;
}

/* ---------- Overlay (modal/drawer) ---------- */
export interface OverlayProps { title: ReactNode; sub?: ReactNode; body: ReactNode; foot?: ReactNode; size?: 'sm' | 'lg' | ''; kind?: 'modal' | 'drawer' }

export function Overlay({ title, sub, body, foot, size = '', kind = 'modal', onClose }: OverlayProps & { onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  // Keep the latest onClose in a ref so callers may pass inline functions: the mount effect below
  // (focus the first field, lock scroll, Escape, restore focus) must run once per opening, not per render.
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const f = setTimeout(() => (box.current?.querySelector('.ov-b input:not([type=hidden]), .ov-b textarea, .ov-b select') as HTMLElement | null)?.focus(), 40);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    addEventListener('keydown', onKey);
    return () => { clearTimeout(f); removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return (
    <div className="ov">
      <div className="ov-bg" onClick={() => closeRef.current()} />
      <div ref={box} className={kind === 'drawer' ? 'dw' : `md ${size}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="ov-h">
          <div><h2 id={id}>{title}</h2>{sub && <p>{sub}</p>}</div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
        </div>
        <div className="ov-b">{body}</div>
        {foot && <div className="ov-f">{foot}</div>}
      </div>
    </div>
  );
}
