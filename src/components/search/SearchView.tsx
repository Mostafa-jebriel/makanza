'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TYPES, type TypeId } from '@/lib/data';
import { RTYPE_OF, defaultFilters, filtersToApi, filtersToQuery, parseFilters, uniApplied, type Filters, type SortKey } from '@/lib/filters';
import { Icon } from '@/components/Icon';
import { PropertyCard, PropertyCardSkeleton } from '@/components/ui';
import { useApp } from '@/components/providers/AppProvider';
import { useListingSearch, useSearchRefs } from '@/lib/api/useListings';
import { FilterPanel } from './FilterPanel';
import { SearchMap } from './SearchMap';

type Chip = { key: string; label: string; remove: Partial<Filters> };
const GAP = (g: string) => ({ '--gap': g }) as React.CSSProperties;

/** Search results (/search and /student-housing). Filters + sort live in the URL query and are applied by the API (INT-07). */
export function SearchView({ preset }: { preset?: 'student' }) {
  const { i18n, toast } = useApp();
  const i = i18n;
  const { t, lt, money, num, fdate, href } = i;
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const qstr = sp.toString();
  const { f, sort } = useMemo(() => parseFilters(new URLSearchParams(qstr)), [qstr]);
  const apiQuery = useMemo(() => filtersToApi(f, sort), [f, sort]);
  const search = useListingSearch(apiQuery, JSON.stringify(apiQuery), i.lang);
  const refs = useSearchRefs(i.lang);
  const list = search.items;

  const [view, setView] = useState<'grid' | 'map'>('grid');
  const [sheetOpen, setSheetOpen] = useState(false);

  /* ---- URL commit (reads the latest filters via a ref so debounced commits never drop newer changes) ---- */
  const latest = useRef({ f, sort });
  useEffect(() => { latest.current = { f, sort }; }, [f, sort]);
  const commit = useCallback(
    (next: Filters, nextSort?: SortKey) => {
      latest.current = { f: next, sort: nextSort ?? latest.current.sort };
      router.replace(pathname + filtersToQuery(next, latest.current.sort), { scroll: false });
    },
    [router, pathname],
  );
  const update = useCallback((patch: Partial<Filters>) => commit({ ...latest.current.f, ...patch }), [commit]);

  /* ---- debounced quick search ---- */
  const [q, setQ] = useState(f.q);
  const qTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    // external change (chip removed, reset, back/forward) → reflect in the input
    setQ((cur) => (cur.trim() === f.q ? cur : f.q));
  }, [f.q]);
  const onQ = (v: string) => {
    setQ(v);
    clearTimeout(qTimer.current);
    qTimer.current = setTimeout(() => update({ q: v.trim() }), 350);
  };
  const runQ = () => { clearTimeout(qTimer.current); update({ q: q.trim() }); };

  /* ---- price inputs (empty = no limit; committed on blur / Enter) ---- */
  const str = (v: number | null) => (v == null ? '' : String(v));
  const [priceDraft, setPriceDraft] = useState<[string, string]>([str(f.min), str(f.max)]);
  useEffect(() => { setPriceDraft([str(f.min), str(f.max)]); }, [f.min, f.max]);
  const onPriceDraft = (k: 'min' | 'max', v: string) => setPriceDraft((d) => (k === 'min' ? [v, d[1]] : [d[0], v]));
  const onPriceCommit = () => {
    const val = (x: string) => { if (x.trim() === '') return null; const n = Number(x); return Number.isFinite(n) && n >= 0 ? n : undefined; };
    let mn = val(priceDraft[0]); let mx = val(priceDraft[1]);
    if (mn === undefined) mn = f.min;
    if (mx === undefined) mx = f.max;
    if (mn != null && mx != null && mn > mx) [mn, mx] = [mx, mn];
    setPriceDraft([str(mn), str(mx)]);
    if (mn !== f.min || mx !== f.max) update({ min: mn, max: mx });
  };

  useEffect(() => () => clearTimeout(qTimer.current), []);

  const resetFilters = () => {
    clearTimeout(qTimer.current);
    setQ('');
    commit(defaultFilters());
    toast(t('Filters cleared', 'الفلاتر اتمسحت'), 'refresh');
  };

  /* ---- active filter chips ---- */
  const uniName = (id: number) => refs.unis.find((u) => u.id === id)?.name ?? t(`University #${id}`, `جامعة #${id}`);
  const locName = (id: number) => refs.locs.find((l) => l.id === id)?.name ?? t(`Location #${id}`, `منطقة #${id}`);
  const amenName = (id: number) => refs.amens.find((a) => a.id === id)?.name ?? `#${id}`;
  const typeName = (rt: Filters['rtype']) => rt === 'unit' ? lt(TYPES.apartment.name) : rt === 'bed' ? lt(TYPES.bed.name) : t('Rooms (private & shared)', 'أوض (فردي ومشترك)');
  const chips: Chip[] = [];
  if (f.uni) chips.push({ key: 'uni', label: uniApplied(f) ? `${uniName(f.uni)} · ${t(`≤ ${f.km} km`, `≤ ${num(f.km)} كم`)}` : `${uniName(f.uni)} · ${t('choose a distance', 'اختار مسافة')}`, remove: { uni: null, km: 0 } });
  else if (f.km) chips.push({ key: 'km', label: `${t(`≤ ${f.km} km`, `≤ ${num(f.km)} كم`)} · ${t('choose a university', 'اختار جامعة')}`, remove: { km: 0 } });
  if (f.loc) chips.push({ key: 'loc', label: locName(f.loc), remove: { loc: null } });
  if (f.rtype) chips.push({ key: 'type', label: typeName(f.rtype), remove: { rtype: '' } });
  if (f.min != null || f.max != null) chips.push({ key: 'price', label: f.max == null ? `${t('From', 'من')} ${money(f.min!)}` : f.min == null ? `${t('Up to', 'لحد')} ${money(f.max)}` : `${money(f.min)} – ${money(f.max)}`, remove: { min: null, max: null } });
  if (f.date) chips.push({ key: 'date', label: t('Available ', 'متاح ') + fdate(f.date), remove: { date: '' } });
  f.amen.forEach((a) => chips.push({ key: 'amen:' + a, label: amenName(a), remove: { amen: f.amen.filter((x) => x !== a) } }));
  if (f.q) chips.push({ key: 'q', label: `“${f.q}”`, remove: { q: '' } });

  const title = uniApplied(f)
    ? t(`Accommodation near ${uniName(f.uni!)}`, `سكن جنب ${uniName(f.uni!)}`)
    : preset === 'student' ? t('Student housing in Beni Suef', 'سكن الطلبة في بني سويف') : t('Places to stay in Beni Suef', 'أماكن للسكن في بني سويف');

  /* ---- mobile filter sheet: Escape, scroll lock, focus ---- */
  const sheetClose = useRef<HTMLButtonElement>(null);
  const sheetTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!sheetOpen) return;
    document.body.style.overflow = 'hidden';
    sheetClose.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheetOpen(false); };
    addEventListener('keydown', onKey);
    const trigger = sheetTrigger.current;
    return () => { document.body.style.overflow = ''; removeEventListener('keydown', onKey); trigger?.focus(); };
  }, [sheetOpen]);

  const panelProps = { f, refs, priceDraft, onPriceDraft, onPriceCommit, update };

  const results = search.loading ? (
    <div className="rgrid">{Array.from({ length: 6 }, (_, k) => <PropertyCardSkeleton key={k} />)}</div>
  ) : search.error ? (
    <div className="empty" role="alert">
      {search.error.status === 422 ? (<>
        <h3 className="h3">{t('These filters can’t be searched', 'الفلاتر دي مينفعش يتبحث بيها')}</h3>
        <p className="muted">{search.error.field() ?? search.error.message}</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}><Icon name="refresh" size="sm" />{t('Clear all filters', 'امسح كل الفلاتر')}</button>
      </>) : (<>
        <h3 className="h3">{t('We could not load places right now', 'مقدرناش نحمّل الأماكن دلوقتي')}</h3>
        <p className="muted">{t('Check your connection and try again.', 'اتأكد من النت وجرّب تاني.')}</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={search.retry}><Icon name="refresh" size="sm" />{t('Retry', 'حاول تاني')}</button>
      </>)}
    </div>
  ) : !list.length ? (
    <div className="empty">
      <svg className="empty-art" viewBox="0 0 120 96" aria-hidden="true"><path d="M10 44 60 8l50 36" fill="none" stroke="#C4532D" strokeWidth="5" /><path d="M26 90V50l34 30 34-30v40" fill="none" stroke="#183A37" strokeWidth="5" /><rect x="54" y="30" width="12" height="12" fill="#E8A33D" /></svg>
      <h3 className="h3">{t('No places match these filters', 'مفيش أماكن مطابقة للفلاتر دي')}</h3>
      <p className="muted" style={{ maxWidth: 440, margin: '0 auto 20px' }}>{t('Try widening your budget, choosing another area, or removing a few filters.', 'جرب تزود الميزانية، أو تختار منطقة تانية، أو تشيل كام فلتر.')}</p>
      <div className="row wrap" style={{ justifyContent: 'center', ...GAP('8px') }}>
        {(f.min != null || f.max != null) && <button type="button" className="chip chip-sm" onClick={() => update({ min: null, max: null })}><Icon name="wallet" size="xs" />{t('Any price', 'أي سعر')}</button>}
        {!!f.rtype && <button type="button" className="chip chip-sm" onClick={() => update({ rtype: '' })}><Icon name="grid" size="xs" />{t('Any type', 'أي نوع')}</button>}
        <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}><Icon name="refresh" size="sm" />{t('Clear all filters', 'امسح كل الفلاتر')}</button>
      </div>
    </div>
  ) : (
    <>
      <div className="rgrid">{list.map((p) => <PropertyCard key={p.id} p={p} />)}</div>
      {search.page < search.lastPage && (
        <div style={{ textAlign: 'center', marginTop: 24 }}>
          {search.moreError && <p role="alert" className="hint" style={{ color: 'var(--danger)' }}>{t('More places could not be loaded.', 'باقي الأماكن متحمّلتش.')}</p>}
          <button type="button" className="btn btn-outline" onClick={search.loadMore} disabled={search.loadingMore}>
            {search.loadingMore ? t('Loading…', 'جاري التحميل…') : search.moreError ? t('Try again', 'حاول تاني') : t(`Show more (${list.length} of ${search.total})`, `اعرض أكتر (${num(list.length)} من ${num(search.total)})`)}
          </button>
        </div>
      )}
    </>
  );

  const toggleType = (k: TypeId) => update({ rtype: f.rtype === RTYPE_OF[k] ? '' : RTYPE_OF[k] });

  return (
    <>
      <div className="sr-head"><div className="container">
        <nav className="crumbs" style={{ paddingTop: 0 }} aria-label={t('Breadcrumb', 'مسار الصفحة')}>
          <Link href={href('/')}>{t('Home', 'الرئيسية')}</Link><Icon name="chevR" />
          <span aria-current="page">{preset === 'student' ? t('Student Housing', 'سكن الطلبة') : t('Explore Properties', 'اكتشف العقارات')}</span>
        </nav>
        <div className="row between wrap" style={{ ...GAP('16px'), marginBottom: 18 }}><h1 className="h1" style={{ fontSize: 'clamp(26px,3vw,36px)' }}>{title}</h1></div>
        <div className="sr-bar">
          <label className="sr-search">
            <Icon name="search" />
            <input
              type="search" value={q} aria-label={t('Search', 'بحث')}
              placeholder={t('Search by area, university or keyword', 'ابحث بالمنطقة أو الجامعة أو كلمة')}
              onChange={(e) => onQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); runQ(); } }}
            />
            <button type="button" className="btn btn-primary btn-sm" style={{ '--bh': '40px' } as React.CSSProperties} onClick={runQ}>{t('Search', 'بحث')}</button>
          </label>
          <button ref={sheetTrigger} type="button" className="btn btn-outline mobile-filter-btn" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={() => setSheetOpen(true)}>
            <Icon name="sliders" size="sm" />{t('Filters', 'الفلاتر')}
            <span className="badge badge-cedar" style={{ height: 22, padding: '0 7px' }}>{num(chips.length)}</span>
          </button>
        </div>
        <div className="row wrap" style={{ ...GAP('8px'), marginTop: 14 }}>
          {(Object.keys(TYPES) as TypeId[]).map((k) => (
            <button key={k} type="button" className={`chip chip-sm ${f.rtype === RTYPE_OF[k] ? 'is-on' : ''}`} aria-pressed={f.rtype === RTYPE_OF[k]} onClick={() => toggleType(k)}>
              <Icon name={TYPES[k].icon} size="xs" />{lt(TYPES[k].name)}
            </button>
          ))}
          <button type="button" className="chip chip-sm" disabled title={t('Not available in search yet', 'لسه مش متاح في البحث')}>
            <Icon name="verified" size="xs" />{t('Verified only', 'المتوثق بس')}
          </button>
        </div>
      </div></div>

      <div className="container sr-layout">
        <aside className="filters" aria-label={t('Filters', 'الفلاتر')}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <h2 className="h4">{t('Filters', 'الفلاتر')}</h2>
            <button type="button" className="link" onClick={resetFilters} style={{ fontSize: 14 }}>{t('Clear all', 'امسح الكل')}</button>
          </div>
          <div><FilterPanel {...panelProps} idp="fd-" /></div>
        </aside>
        <div>
          <div className="sr-tools">
            <p className="caption" aria-live="polite">
              {search.loading ? t('Searching…', 'بندوّر…') : search.error ? '' : <><b className="num" style={{ color: 'var(--cedar)', fontSize: 16 }}>{num(search.total)}</b> {t(search.total === 1 ? 'place found' : 'places found', 'مكان متاح')}</>}
            </p>
            <div className="row" style={GAP('8px')}>
              <label className="sr-only" htmlFor="sortSel">{t('Sort by', 'ترتيب حسب')}</label>
              <select className="select" id="sortSel" value={sort} onChange={(e) => commit(f, e.target.value as SortKey)} style={{ minHeight: 44, width: 'auto', paddingTop: 8, paddingBottom: 8 }}>
                {([['rec', t('Featured first', 'المميز الأول')], ['low', t('Lowest price', 'الأقل سعراً')], ['high', t('Highest price', 'الأعلى سعراً')], ['recent', t('Recently added', 'المضاف حديثاً')]] as const).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
              <div className="seg">
                <button type="button" className={view === 'grid' ? 'is-on' : ''} aria-pressed={view === 'grid'} onClick={() => setView('grid')} aria-label={t('Grid view', 'عرض شبكة')}>
                  <Icon name="grid" size="sm" /><span className="hide-sm">{t('Grid', 'شبكة')}</span>
                </button>
                <button type="button" className={view === 'map' ? 'is-on' : ''} aria-pressed={view === 'map'} onClick={() => setView('map')} aria-label={t('Map view', 'عرض خريطة')}>
                  <Icon name="map" size="sm" /><span className="hide-sm">{t('Map', 'خريطة')}</span>
                </button>
              </div>
            </div>
          </div>
          <div className="active-filters">
            {chips.map((c) => (
              <span key={c.key} className="af">{c.label}
                <button type="button" aria-label={`${t('Remove', 'شيل')} ${c.label}`} onClick={() => { if (c.key === 'q') setQ(''); update(c.remove); }}><Icon name="close" size="xs" /></button>
              </span>
            ))}
            {chips.length > 1 && <button type="button" className="link" onClick={resetFilters} style={{ fontSize: 13.5, minHeight: 34 }}>{t('Clear all', 'امسح الكل')}</button>}
          </div>
          <div className={view === 'map' ? 'map-split' : ''}>
            <div aria-busy={search.loading}>{results}</div>
            {view === 'map' && <SearchMap list={list} />}
          </div>
        </div>
      </div>

      <div className={`sheet ${sheetOpen ? 'is-open' : ''}`} aria-hidden={!sheetOpen} inert={!sheetOpen}>
        <div className="sheet-bg" onClick={() => setSheetOpen(false)} />
        <div className="sheet-panel" role="dialog" aria-modal="true" aria-label={t('Filters', 'الفلاتر')}>
          <div className="sheet-grab" />
          <div className="sheet-head">
            <h2 className="h4">{t('Filters', 'الفلاتر')}</h2>
            <button ref={sheetClose} type="button" className="icon-btn" onClick={() => setSheetOpen(false)} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
          </div>
          <div className="sheet-body"><FilterPanel {...panelProps} idp="fm-" /></div>
          <div className="sheet-foot">
            <button type="button" className="btn btn-ghost" onClick={resetFilters}>{t('Clear all', 'امسح الكل')}</button>
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setSheetOpen(false)}>{search.loading ? t('Searching…', 'بندوّر…') : t(`Show ${search.total} places`, `اعرض ${num(search.total)} مكان`)}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Suspense fallback while search params resolve on the client. */
export function SearchFallback() {
  return (
    <div className="container sr-layout" aria-busy="true">
      <div />
      <div className="rgrid">{Array.from({ length: 6 }, (_, k) => <PropertyCardSkeleton key={k} />)}</div>
    </div>
  );
}
