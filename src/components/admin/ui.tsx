'use client';

/* Shared founder-console pieces (design a-shell.js helpers): section card, segmented tabs, key/value list,
   back link, period bar, delta chip, mock/proposed tags, person cells and user links. Markup = design. */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { LText } from '@/lib/i18n';
import type { AnyUser, Period } from '@/lib/admin/types';
import { START, TODAY } from '@/lib/admin/dates';
import { Icon } from '@/components/Icon';
import { Avatar, avIndex } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { portalFormat } from '@/lib/student/format';
import { useAdmin } from './AdminPortal';

/** Card with header (`section()`). */
export function Section({ title, sub, actions, children, className = '' }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`c ${className}`}>
      <div className="c-h">
        <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
        {actions && <div className="row wrap" style={{ ['--gap' as string]: '8px' }}>{actions}</div>}
      </div>
      <div className="c-b">{children}</div>
    </section>
  );
}

/** Segmented tabs (`seg()`). */
export function Seg<V extends string>({ value, items, onChange, label }: { value: V; items: [V, ReactNode][]; onChange: (v: V) => void; label?: string }) {
  return (
    <div className="seg2" role="tablist" aria-label={label}>
      {items.map(([v, l]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'is-on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

/** Key / value list (`kv()`). Falsy rows are skipped. */
export function KV({ rows }: { rows: ([ReactNode, ReactNode] | false | null | undefined)[] }) {
  return (
    <dl className="akv">
      {rows.filter((r): r is [ReactNode, ReactNode] => !!r).map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

export function Back({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="link back-l"><Icon name="arrowL" size="xs" />{children}</Link>;
}

export function MockTag({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  return <span className="demo-tag"><Icon name="info" size="xs" />{children ?? t('Mock data', 'بيانات تجريبية')}</span>;
}
export function PropTag() {
  const { t } = useI18n();
  return <span className="prop-tag"><Icon name="sparkle" size="xs" />{t('Proposed — not in roadmap yet', 'مقترح — مش في الرود ماب لسه')}</span>;
}

/** Change vs previous period (`delta()`); `invert` when lower is better. */
export function Delta({ cur, prev, invert }: { cur: number; prev: number | null | undefined; invert?: boolean }) {
  const i = useI18n();
  const { t } = i;
  if (prev === null || prev === undefined) return <span className="dl dl-n">{t('No comparison', 'مفيش مقارنة')}</span>;
  if (!prev) return cur ? <span className="dl dl-up"><Icon name="trendUp" size="xs" />{t('new', 'جديد')}</span> : <span className="dl dl-n">—</span>;
  const r = (cur - prev) / prev, up = r >= 0, good = invert ? !up : up;
  return (
    <span className={`dl ${Math.abs(r) < 0.005 ? 'dl-n' : good ? 'dl-up' : 'dl-down'}`}>
      <Icon name={up ? 'trendUp' : 'trendDown'} size="xs" />{up ? '+' : '−'}{portalFormat(i).pct(Math.abs(r))}
    </span>
  );
}

type Who = Pick<AnyUser, 'id' | 'initials'> & { name: LText };
/** Avatar + name + sub line (`person()`). */
export function Person({ u, sub }: { u?: Who | null; sub?: ReactNode }) {
  const { lt } = useI18n();
  if (!u) return <>—</>;
  return (
    <div className="cell-person">
      <Avatar initials={u.initials} size={36} i={avIndex(u.id)} />
      <div><b>{lt(u.name)}</b><small>{sub ?? u.id}</small></div>
    </div>
  );
}
/** Person cell linking to the user's detail page (`userLink()`). */
export function UserLink({ u, sub }: { u?: Who | null; sub?: ReactNode }) {
  const { p } = useAdmin();
  if (!u) return <>—</>;
  const base = u.id.startsWith('stu') ? 'students' : u.id.startsWith('own') ? 'owners' : 'admins';
  return <Link className="ulink" href={p(`${base}/${u.id}`)}><Person u={u} sub={sub} /></Link>;
}

/** Date-range selector (`periodBar()`), bound to the console period state. */
export function PeriodBar() {
  const { t } = useI18n();
  const { ui, actions, toastMsg } = useAdmin();
  const items: [Period, string][] = [
    ['today', t('Today', 'النهارده')], ['7d', t('Last 7 days', 'آخر ٧ أيام')], ['30d', t('Last 30 days', 'آخر ٣٠ يوم')], ['month', t('This month', 'الشهر ده')],
    ['lastmonth', t('Last month', 'الشهر اللي فات')], ['year', t('This year', 'السنة دي')], ['all', t('All time', 'كل الوقت')], ['custom', t('Custom', 'مخصص')],
  ];
  const setCustom = (k: 'from' | 'to', v: string) => {
    const next = { ...ui.custom, [k]: v };
    if (next.from && next.to && next.from > next.to) { toastMsg(t('Start date must be before end date', 'تاريخ البداية لازم قبل النهاية'), 'alert'); return; }
    actions.setUI({ custom: next });
  };
  return (
    <div className="pbar" role="group" aria-label={t('Date range', 'الفترة')}>
      {items.map(([v, l]) => (
        <button key={v} type="button" className={ui.period === v ? 'is-on' : ''} aria-pressed={ui.period === v} onClick={() => actions.setUI({ period: v })}>{l}</button>
      ))}
      {ui.period === 'custom' && (
        <span className="pbar-c">
          <input type="date" className="input" value={ui.custom.from} min={START} max={TODAY} aria-label={t('From', 'من')} onChange={(e) => setCustom('from', e.target.value)} />
          <span>→</span>
          <input type="date" className="input" value={ui.custom.to} min={START} max={TODAY} aria-label={t('To', 'إلى')} onChange={(e) => setCustom('to', e.target.value)} />
        </span>
      )}
    </div>
  );
}

/** Text of a date range (`rangeText()`). */
export function useRangeText() {
  const i = useI18n();
  const f = portalFormat(i);
  return (rg: { from: string; to: string }) => (rg.from === rg.to ? f.fdate(rg.from) : `${f.fdate(rg.from, { day: 'numeric', month: 'short' })} – ${f.fdate(rg.to)}`);
}
