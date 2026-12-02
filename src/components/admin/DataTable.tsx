'use client';

/* ==========================================================
   DataTable — search, filters, status tabs, date range, sorting,
   pagination, CSV export and empty states. Port of admin/src/a-table.js.
   Markup/classes match the design (.dt, .status-tabs, .fbar, .search-in,
   .dt-dates, .tbl-wrap/.tbl, .th-s, .dt-foot, .dt-size, .pgs/.pg, .dt-empty).
   State is kept per `id` in a module-level store, so a table keeps its
   search/filters/sort/page while the admin navigates away and back (like the design's TS[id]).
   ========================================================== */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { downloadText, isoToday, toCsv } from './charts';

/** Sortable / exportable primitive. */
export type CellValue = string | number | null | undefined;

/** Column definition. */
export interface DataTableColumn<T> {
  /** Unique column key (also the sort key). */
  key: string;
  /** Header content. Use a plain string when possible — it is also the CSV header. */
  header: ReactNode;
  /** CSV header when `header` is not a plain string. */
  csvHeader?: string;
  /** Cell renderer. */
  render: (row: T) => ReactNode;
  /** Value used for sorting (numbers sort numerically, strings with localeCompare numeric). Falls back to `csv`, then to `render` when it returns a string/number. */
  sortValue?: (row: T) => CellValue;
  /** `false` disables sorting for this column (default: sortable). */
  sortable?: boolean;
  /** CSV cell value; `false` excludes the column from the export. Falls back to `sortValue`, then to `render` when it returns a string/number. */
  csv?: ((row: T) => CellValue) | false;
  /** Extra class on the th/td. */
  className?: string;
  /** Text alignment of th/td. */
  align?: 'start' | 'center' | 'end';
  /** Column width (th style). */
  width?: number | string;
  /** Hide the column on phones (≤560px, uses the global `.hide-sm`). */
  hideOnMobile?: boolean;
}

/** Status tab: value, label and row predicate. Include an `'all'` tab first (the design always does). */
export interface DataTableTab<T> { value: string; label: ReactNode; test: (row: T) => boolean }

/** Select filter. The first option is "any" (`label`, empty value). */
export interface DataTableFilter<T> {
  key: string;
  /** Placeholder / "any" option text, also the select's aria-label (e.g. "Any status"). */
  label: string;
  options: [value: string, label: string][];
  test: (row: T, value: string) => boolean;
}

/** Date-range filter on one date field (inclusive, compares YYYY-MM-DD). */
export interface DataTableDateFilter<T> { label: string; get: (row: T) => string | null | undefined; max?: string }

/** Persisted table state. */
export interface DataTableState {
  q: string;
  sort: string | null;
  /** 1 ascending, -1 descending. */
  dir: 1 | -1;
  page: number;
  f: Record<string, string>;
  tab: string;
  size: number;
  from: string;
  to: string;
}

export interface DataTableProps<T> {
  /** Stable table id — keys the persisted state (design `dataTable(id, …)`). */
  id: string;
  rows: T[];
  columns: DataTableColumn<T>[];
  /** React key for a row. */
  rowKey: (row: T) => string;
  /** Text searched by the search box (case-insensitive substring). Without it the search box is hidden. */
  search?: (row: T) => string;
  /** Search placeholder (default "Search…" / "دوّر…"). */
  placeholder?: string;
  tabs?: DataTableTab<T>[];
  filters?: DataTableFilter<T>[];
  dateFilter?: DataTableDateFilter<T>;
  /** Initial page size (10 / 25 / 50; default 10). */
  pageSize?: number;
  /** When set, the tab is forced to this value whenever it changes (e.g. from `?tab=` in the URL). */
  tab?: string;
  /** Row click / Enter / Space handler; makes rows `.clickable` and focusable. Clicks on links/buttons inside a row are ignored. */
  onRowClick?: (row: T) => void;
  /** Enables the CSV button; file is `makanza-{exportName}-{today}.csv` with the filtered + sorted rows. */
  exportName?: string;
  /** Date stamp used in the export filename (YYYY-MM-DD); defaults to the local date. */
  today?: string;
  /** Called after an export with the number of rows (log the admin action / toast here). */
  onExport?: (count: number, name: string) => void;
  /** Extra toolbar content after the CSV button. */
  actions?: ReactNode;
  /** Empty state when there are no rows at all (not filtered): [title, body]. */
  empty?: [title: ReactNode, body?: ReactNode];
  /** Extra class on the `<table class="tbl">`. */
  tableClassName?: string;
  /** Called whenever the persisted state changes. */
  onStateChange?: (s: DataTableState) => void;
}

const STORE = new Map<string, DataTableState>();
const fresh = (size: number): DataTableState => ({ q: '', sort: null, dir: 1, page: 1, f: {}, tab: 'all', size, from: '', to: '' });
const SIZES = [10, 25, 50];

const prim = (v: ReactNode): CellValue => (typeof v === 'string' || typeof v === 'number' ? v : '');
const sortOf = <T,>(c: DataTableColumn<T>, r: T): CellValue => (c.sortValue ? c.sortValue(r) : typeof c.csv === 'function' ? c.csv(r) : prim(c.render(r)));
const csvOf = <T,>(c: DataTableColumn<T>, r: T): CellValue => (typeof c.csv === 'function' ? c.csv(r) : c.sortValue ? c.sortValue(r) : prim(c.render(r)));
const alignStyle = (a?: 'start' | 'center' | 'end'): CSSProperties | undefined => (a ? { textAlign: a } : undefined);

/**
 * Generic admin data table.
 *
 * @example
 * <DataTable id="owners" rows={owners} rowKey={o => o.id} exportName="owners"
 *   search={o => `${o.name.en} ${o.name.ar} ${o.id}`} placeholder={t('Search owner name or ID…','دوّر باسم المالك أو الكود…')}
 *   tabs={[{ value:'all', label:t('All','الكل'), test:() => true }, …]}
 *   filters={[{ key:'type', label:t('Any owner type','أي نوع'), options:[…], test:(o, v) => o.type === v }]}
 *   dateFilter={{ label:t('Registered','اتسجّل'), get:o => o.registeredAt }}
 *   columns={[{ key:'name', header:t('Owner','المالك'), render:o => <PersonCell p={o}/>, sortValue:o => lt(o.name), csv:o => lt(o.name) }, …]}
 *   onRowClick={o => router.push(href(`/admin/owners/${o.id}`))} />
 */
export function DataTable<T>(props: DataTableProps<T>) {
  const { id, rows: all, columns, rowKey, search, placeholder, tabs, filters, dateFilter, pageSize = 10, tab, onRowClick, exportName, today, onExport, actions, empty, tableClassName = '', onStateChange } = props;
  const i18n = useI18n();
  const { t, num, isAr } = i18n;
  const rootRef = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<DataTableState>(() => STORE.get(id) ?? fresh(pageSize));

  const update = (patch: Partial<DataTableState>) => setS(prev => ({ ...prev, ...patch }));
  useEffect(() => { STORE.set(id, s); onStateChange?.(s); }, [id, s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== undefined) setS(prev => (prev.tab === tab ? prev : { ...prev, tab, page: 1 })); }, [tab]);

  const rows = useMemo(() => {
    let r = all;
    if (tabs && s.tab !== 'all') { const tb = tabs.find(x => x.value === s.tab); if (tb) r = r.filter(tb.test); }
    (filters ?? []).forEach(f => { const v = s.f[f.key]; if (v) r = r.filter(row => f.test(row, v)); });
    if (dateFilter && (s.from || s.to)) r = r.filter(row => { const d = (dateFilter.get(row) || '').slice(0, 10); return (!s.from || d >= s.from) && (!s.to || d <= s.to); });
    if (s.q && search) { const q = s.q.toLowerCase().trim(); r = r.filter(row => search(row).toLowerCase().includes(q)); }
    const col = s.sort ? columns.find(c => c.key === s.sort) : undefined;
    if (col) {
      const loc = isAr ? 'ar' : 'en';
      r = [...r].sort((a, b) => { const x = sortOf(col, a), y = sortOf(col, b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), loc, { numeric: true })) * s.dir; });
    }
    return r;
  }, [all, tabs, filters, dateFilter, search, columns, s, isAr]);

  const pages = Math.max(1, Math.ceil(rows.length / s.size));
  const page = Math.min(s.page, pages);
  const slice = rows.slice((page - 1) * s.size, page * s.size);
  const start = rows.length ? (page - 1) * s.size + 1 : 0;
  const filtered = !!(s.q || s.tab !== 'all' || Object.values(s.f).some(Boolean) || s.from || s.to);
  const maxDate = dateFilter?.max ?? today ?? isoToday();

  const sortBy = (k: string) => setS(prev => (prev.sort === k ? { ...prev, dir: prev.dir === 1 ? -1 : 1 } : { ...prev, sort: k, dir: 1 }));
  const goPage = (p: number) => { update({ page: Math.max(1, Math.min(pages, p)) }); rootRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const reset = () => update({ q: '', f: {}, tab: 'all', page: 1, from: '', to: '' });

  const doExport = () => {
    if (!exportName) return;
    const cols = columns.filter(c => c.csv !== false);
    const head = cols.map(c => c.csvHeader ?? (typeof c.header === 'string' || typeof c.header === 'number' ? String(c.header) : c.key));
    downloadText(`makanza-${exportName}-${today ?? isoToday()}.csv`, toCsv([head, ...rows.map(r => cols.map(c => csvOf(c, r)))]));
    onExport?.(rows.length, exportName);
  };

  const rowActivate = (r: T, e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as Element).closest('a,button,input,select,textarea,label')) return;
    onRowClick?.(r);
  };
  const rowKeyDown = (r: T, e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick?.(r); }
  };

  const cls = (c: DataTableColumn<T>) => [c.className, c.hideOnMobile ? 'hide-sm' : ''].filter(Boolean).join(' ') || undefined;

  // pager numbers: first, last, current ±1, gaps as '…'
  const nums: (number | '…')[] = [];
  for (let p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p); else if (nums[nums.length - 1] !== '…') nums.push('…'); }
  const pg = (key: string, p: number, children: ReactNode, disabled = false, cur = false) => (
    <button key={key} type="button" className={`pg ${cur ? 'is-on' : ''}`} onClick={() => goPage(p)} disabled={disabled} aria-current={cur ? 'page' : undefined} aria-label={`${t('Page', 'صفحة')} ${num(p)}`}>{children}</button>
  );

  return (
    <div className="dt" data-dt={id} ref={rootRef}>
      {tabs && (
        <div className="status-tabs" role="tablist">
          {tabs.map(tb => (
            <button key={tb.value} type="button" role="tab" aria-selected={s.tab === tb.value} className={s.tab === tb.value ? 'is-on' : ''} onClick={() => update({ tab: tb.value, page: 1 })}>
              {tb.label}<span className="n num">{num(tb.value === 'all' ? all.length : all.filter(tb.test).length)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="fbar">
        {search && (
          <label className="search-in">
            <Icon name="search" />
            <input type="search" value={s.q} placeholder={placeholder ?? t('Search…', 'دوّر…')} aria-label={t('Search table', 'دوّر في الجدول')} onChange={e => update({ q: e.target.value, page: 1 })} />
          </label>
        )}
        {(filters ?? []).map(f => (
          <select key={f.key} className="select" aria-label={f.label} value={s.f[f.key] ?? ''} onChange={e => update({ f: { ...s.f, [f.key]: e.target.value }, page: 1 })}>
            <option value="">{f.label}</option>
            {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        {dateFilter && (
          <div className="dt-dates" title={dateFilter.label}>
            <span><Icon name="calendar" size="xs" />{dateFilter.label}</span>
            <input type="date" className="input" value={s.from} max={maxDate} aria-label={`${dateFilter.label} — ${t('From', 'من')}`} onChange={e => update({ from: e.target.value, page: 1 })} />
            <span>–</span>
            <input type="date" className="input" value={s.to} max={maxDate} aria-label={`${dateFilter.label} — ${t('To', 'إلى')}`} onChange={e => update({ to: e.target.value, page: 1 })} />
          </div>
        )}
        {exportName && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={doExport} title={t('Export the filtered rows as CSV', 'صدّر الصفوف المفلترة CSV')}>
            <Icon name="download" size="sm" />CSV
          </button>
        )}
        {actions}
      </div>
      <div className="dt-body">
        {rows.length ? (
          <div className="tbl-wrap">
            <table className={`tbl ${tableClassName}`.trim()}>
              <thead>
                <tr>
                  {columns.map(c => {
                    const style: CSSProperties = { ...alignStyle(c.align), ...(c.width !== undefined ? { width: c.width } : {}) };
                    if (c.sortable === false) return <th key={c.key} className={cls(c)} style={style} scope="col">{c.header}</th>;
                    const on = s.sort === c.key;
                    return (
                      <th key={c.key} className={cls(c)} style={style} scope="col" aria-sort={on ? (s.dir > 0 ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" className="th-s" onClick={() => sortBy(c.key)}>
                          {c.header}<Icon name={on ? 'chevD' : 'sort'} size="xs" className={on && s.dir < 0 ? 'rot' : ''} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {slice.map(r => (
                  <tr key={rowKey(r)} className={onRowClick ? 'clickable' : undefined} tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? e => rowActivate(r, e) : undefined} onKeyDown={onRowClick ? e => rowKeyDown(r, e) : undefined}>
                    {columns.map(c => <td key={c.key} className={cls(c)} style={alignStyle(c.align)}>{c.render(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="dt-empty">
            <EmptyState
              title={filtered ? t('No matching records', 'مفيش نتايج مطابقة') : (empty?.[0] ?? t('Nothing here yet', 'مفيش حاجة لسه'))}
              body={filtered ? t('Try a different search or clear the filters.', 'جرّب بحث تاني أو امسح الفلاتر.') : (empty?.[1] ?? '')}
              action={filtered ? <button type="button" className="btn btn-outline btn-sm" onClick={reset}><Icon name="refresh" size="sm" />{t('Clear filters', 'امسح الفلاتر')}</button> : undefined}
            />
          </div>
        )}
        <div className="dt-foot">
          <span className="muted-s" aria-live="polite">
            {rows.length ? t(`Showing ${num(start)}–${num(start + slice.length - 1)} of ${num(rows.length)}`, `عرض ${num(start)}–${num(start + slice.length - 1)} من ${num(rows.length)}`) : ''}
          </span>
          <label className="dt-size">
            <span className="muted-s">{t('Rows', 'صفوف')}</span>
            <select className="select" value={s.size} onChange={e => update({ size: +e.target.value, page: 1 })}>
              {SIZES.map(n => <option key={n} value={n}>{num(n)}</option>)}
            </select>
          </label>
          <div className="pgs">
            {pg('prev', page - 1, <Icon name="chevL" size="sm" />, page <= 1)}
            {nums.map((p, k) => (p === '…' ? <span key={`g${k}`} className="pg-gap">…</span> : pg(`p${p}`, p, num(p), false, p === page)))}
            {pg('next', page + 1, <Icon name="chevR" size="sm" />, page >= pages)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Reset a table's persisted state (e.g. after a bulk change). */
export const resetDataTableState = (id: string) => { STORE.delete(id); };
