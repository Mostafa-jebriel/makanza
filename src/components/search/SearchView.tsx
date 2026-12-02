'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AMENITIES, AREAS, TYPES, UNIS, type TypeId } from '@/lib/data';
import { PRICE_MAX, PRICE_MIN, defaultFilters, filterListings, filtersToQuery, parseFilters, type Filters, type SortKey } from '@/lib/filters';
import { furnLabel } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { PropertyCard, PropertyCardSkeleton } from '@/components/ui';
import { useApp } from '@/components/providers/AppProvider';
import { FilterPanel } from './FilterPanel';
import { SearchMap } from './SearchMap';

type Chip = { key: string; label: string; remove: Partial<Filters> };
const GAP = (g: string) => ({ '--gap': g }) as React.CSSProperties;

/** Search results (/search and /student-housing). All filters + sort live in the URL query. */
export function SearchView({ preset }: { preset?: 'student' }) {
  const { i18n, toast } = useApp();
  const i = i18n;
  const { t, lt, money, num, fdate, href } = i;
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const qstr = sp.toString();
  const { f, sort } = useMemo(() => parseFilters(new URLSearchParams(qstr)), [qstr]);
  const list = useMemo(() => filterListings(f, sort), [f, sort]);

  const [view, setView] = useState<'grid' | 'map'>('grid');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [loading, setLoading] = useState(false);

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

  // Skeleton flash while "loading" results after each change (as in the prototype).
  const firstQ = useRef(qstr);
  useEffect(() => {
    if (qstr === firstQ.current) return;
    firstQ.current = qstr;
    setLoading(true);
    const id = setTimeout(() => setLoading(false), 420);
    return () => clearTimeout(id);
  }, [qstr]);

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

  /* ---- debounced price range ---- */
  const [range, setRange] = useState<[number, number]>([f.min, f.max]);
  const [priceDraft, setPriceDraft] = useState<[string, string]>([String(f.min), String(f.max)]);
  const rTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef(false);
  useEffect(() => {
    if (pending.current) return;
    setRange([f.min, f.max]);
    setPriceDraft([String(f.min), String(f.max)]);
  }, [f.min, f.max]);
  const onRange = (k: 'min' | 'max', raw: number) => {
    let [mn, mx] = range;
    if (k === 'min') mn = Math.min(raw, mx - 500);
    else mx = Math.max(raw, mn + 500);
    setRange([mn, mx]);
    setPriceDraft([String(mn), String(mx)]);
    pending.current = true;
    clearTimeout(rTimer.current);
    rTimer.current = setTimeout(() => { pending.current = false; update({ min: mn, max: mx }); }, 250);
  };
  const onPriceDraft = (k: 'min' | 'max', v: string) => setPriceDraft((d) => (k === 'min' ? [v, d[1]] : [d[0], v]));
  const onPriceCommit = (k: 'min' | 'max') => {
    const idx = k === 'min' ? 0 : 1;
    const v = Math.max(PRICE_MIN, Math.min(PRICE_MAX, Number(priceDraft[idx]) || 0));
    let [mn, mx] = range;
    if (k === 'min') mn = v; else mx = v;
    if (mn > mx) [mn, mx] = [mx, mn];
    clearTimeout(rTimer.current);
    pending.current = false;
    setRange([mn, mx]);
    setPriceDraft([String(mn), String(mx)]);
    if (mn !== f.min || mx !== f.max) update({ min: mn, max: mx });
  };

  useEffect(() => () => { clearTimeout(qTimer.current); clearTimeout(rTimer.current); }, []);

  const resetFilters = () => {
    clearTimeout(qTimer.current); clearTimeout(rTimer.current); pending.current = false;
    setQ('');
    commit(defaultFilters());
    toast(t('Filters cleared', 'الفلاتر اتمسحت'), 'refresh');
  };

  /* ---- active filter chips ---- */
  const chips: Chip[] = [];
  if (f.uni) chips.push({ key: 'uni', label: lt(UNIS[f.uni]), remove: { uni: '' } });
  f.areas.forEach((a) => chips.push({ key: 'area:' + a, label: lt(AREAS[a].short), remove: { areas: f.areas.filter((x) => x !== a) } }));
  f.types.forEach((ty) => chips.push({ key: 'type:' + ty, label: lt(TYPES[ty].name), remove: { types: f.types.filter((x) => x !== ty) } }));
  if (f.min > PRICE_MIN || f.max < PRICE_MAX) chips.push({ key: 'price', label: `${money(f.min)} – ${money(f.max)}`, remove: { min: PRICE_MIN, max: PRICE_MAX } });
  if (f.maxWalk) chips.push({ key: 'walk', label: t(`≤ ${f.maxWalk} min`, `≤ ${num(f.maxWalk)} دقيقة`), remove: { maxWalk: 0 } });
  f.furnished.forEach((x) => chips.push({ key: 'furn:' + x, label: furnLabel(i, x), remove: { furnished: f.furnished.filter((y) => y !== x) } }));
  if (f.bills) chips.push({ key: 'bills', label: t('Bills included', 'شامل الفواتير'), remove: { bills: false } });
  if (f.privacy !== 'any') chips.push({ key: 'privacy', label: f.privacy === 'private' ? t('Private', 'خاص') : t('Shared', 'مشترك'), remove: { privacy: 'any' } });
  if (f.date) chips.push({ key: 'date', label: t('Move-in ', 'السكن ') + fdate(f.date), remove: { date: '' } });
  if (f.beds > 1) chips.push({ key: 'beds', label: t(`${f.beds}+ beds`, `${num(f.beds)}+ سراير`), remove: { beds: 1 } });
  if (f.gender !== 'any') chips.push({ key: 'gender', label: f.gender === 'female' ? t('Female students', 'طالبات') : t('Male students', 'طلبة'), remove: { gender: 'any' } });
  f.amen.forEach((a) => chips.push({ key: 'amen:' + a, label: lt(AMENITIES[a]), remove: { amen: f.amen.filter((x) => x !== a) } }));
  if (f.verified) chips.push({ key: 'verified', label: t('Verified only', 'المتوثق بس'), remove: { verified: false } });
  if (f.q) chips.push({ key: 'q', label: `“${f.q}”`, remove: { q: '' } });

  const title = f.uni
    ? t(`Accommodation near ${lt(UNIS[f.uni])}`, `سكن جنب ${lt(UNIS[f.uni])}`)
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

  const panelProps = { f, range, priceDraft, onRange, onPriceDraft, onPriceCommit, update };

  const results = loading ? (
    <div className="rgrid">{Array.from({ length: 6 }, (_, k) => <PropertyCardSkeleton key={k} />)}</div>
  ) : !list.length ? (
    <div className="empty">
      <svg className="empty-art" viewBox="0 0 120 96" aria-hidden="true"><path d="M10 44 60 8l50 36" fill="none" stroke="#C4532D" strokeWidth="5" /><path d="M26 90V50l34 30 34-30v40" fill="none" stroke="#183A37" strokeWidth="5" /><rect x="54" y="30" width="12" height="12" fill="#E8A33D" /></svg>
      <h3 className="h3">{t('No places match these filters', 'مفيش أماكن مطابقة للفلاتر دي')}</h3>
      <p className="muted" style={{ maxWidth: 440, margin: '0 auto 20px' }}>{t('Try widening your budget, choosing another area, or removing a few filters.', 'جرب تزود الميزانية، أو تختار منطقة تانية، أو تشيل كام فلتر.')}</p>
      <div className="row wrap" style={{ justifyContent: 'center', ...GAP('8px') }}>
        {f.max < PRICE_MAX && <button type="button" className="chip chip-sm" onClick={() => update({ max: PRICE_MAX })}><Icon name="wallet" size="xs" />{t('Raise budget', 'زوّد الميزانية')}</button>}
        {f.types.length > 0 && <button type="button" className="chip chip-sm" onClick={() => update({ types: [] })}><Icon name="grid" size="xs" />{t('Any type', 'أي نوع')}</button>}
        {f.verified && <button type="button" className="chip chip-sm" onClick={() => update({ verified: false })}>{t('Include unverified', 'ضيف الغير متوثق')}</button>}
        <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}><Icon name="refresh" size="sm" />{t('Clear all filters', 'امسح كل الفلاتر')}</button>
      </div>
    </div>
  ) : (
    <div className="rgrid">{list.map((p) => <PropertyCard key={p.id} p={p} />)}</div>
  );

  const toggleType = (k: TypeId) => update({ types: f.types.includes(k) ? f.types.filter((x) => x !== k) : [...f.types, k] });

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
            <button key={k} type="button" className={`chip chip-sm ${f.types.includes(k) ? 'is-on' : ''}`} aria-pressed={f.types.includes(k)} onClick={() => toggleType(k)}>
              <Icon name={TYPES[k].icon} size="xs" />{lt(TYPES[k].name)}
            </button>
          ))}
          <button type="button" className={`chip chip-sm ${f.verified ? 'is-on' : ''}`} aria-pressed={f.verified} onClick={() => update({ verified: !f.verified })}>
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
              <b className="num" style={{ color: 'var(--cedar)', fontSize: 16 }}>{num(list.length)}</b> {t(list.length === 1 ? 'place found' : 'places found', 'مكان متاح')}
            </p>
            <div className="row" style={GAP('8px')}>
              <label className="sr-only" htmlFor="sortSel">{t('Sort by', 'ترتيب حسب')}</label>
              <select className="select" id="sortSel" value={sort} onChange={(e) => commit(f, e.target.value as SortKey)} style={{ minHeight: 44, width: 'auto', paddingTop: 8, paddingBottom: 8 }}>
                {([['rec', t('Recommended', 'المقترح')], ['pop', t('Most requested', 'الأكثر طلباً')], ['low', t('Lowest price', 'الأقل سعراً')], ['high', t('Highest price', 'الأعلى سعراً')], ['near', t('Nearest to university', 'الأقرب للجامعة')], ['recent', t('Recently added', 'المضاف حديثاً')]] as const).map(([v, l]) => (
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
            <div aria-busy={loading}>{results}</div>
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
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setSheetOpen(false)}>{t(`Show ${list.length} places`, `اعرض ${num(list.length)} مكان`)}</button>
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
