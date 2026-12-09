import type { TypeId } from './data';
import type { ListingQuery } from './api/listings';

/**
 * Search filters (INT-07). Only filters the public `GET /listings` API supports are kept; they are
 * serialised to the URL (shareable, survive refresh) and sent to the API by `filtersToApi`.
 * Furnishing, bills, verified, private/shared, free beds and gender have no backend filter yet.
 */
export type RentableType = 'unit' | 'room' | 'bed';
export interface Filters {
  q: string;
  /** backend location id (`filter[location_id]`, exact property location) */
  loc: number | null;
  /** backend university id; only applied together with `km` */
  uni: number | null;
  /** `filter[max_distance_km]` (straight-line distance from the university); 0 = none */
  km: number;
  /** `filter[rentable_type]` */
  rtype: RentableType | '';
  /** `filter[min_price]` / `filter[max_price]`; null = no limit */
  min: number | null;
  max: number | null;
  /** `filter[available_on]` (Y-m-d) */
  date: string;
  /** `filter[amenity_ids][]` (backend amenity ids) */
  amen: number[];
}
/** Sorts the API supports: featured, newest, price_asc, price_desc. */
export type SortKey = 'rec' | 'low' | 'high' | 'recent';
export const SORT_KEYS: SortKey[] = ['rec', 'low', 'high', 'recent'];
const API_SORT: Record<SortKey, string> = { rec: 'featured', low: 'price_asc', high: 'price_desc', recent: 'newest' };

/** Distance choices for the university filter (UI presets, in km). */
export const KM_PRESETS = [1, 2, 5] as const;

/** Site card types → backend rentable type (private and shared rooms are both `room`). */
export const RTYPE_OF: Record<TypeId, RentableType> = { apartment: 'unit', private: 'room', shared: 'room', bed: 'bed' };

export const defaultFilters = (): Filters => ({ q: '', loc: null, uni: null, km: 0, rtype: '', min: null, max: null, date: '', amen: [] });

const id = (v: string | null) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const money = (v: string | null) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };

/** Read filters + sort from URL search params (unknown values are ignored). */
export function parseFilters(sp: URLSearchParams): { f: Filters; sort: SortKey } {
  const f = defaultFilters();
  f.q = (sp.get('q') ?? '').slice(0, 100);
  f.loc = id(sp.get('loc'));
  f.uni = id(sp.get('uni'));
  const km = Number(sp.get('km'));
  f.km = (KM_PRESETS as readonly number[]).includes(km) ? km : 0;
  const rt = sp.get('type');
  if (rt === 'unit' || rt === 'room' || rt === 'bed') f.rtype = rt;
  f.min = money(sp.get('min'));
  f.max = money(sp.get('max'));
  if (f.min != null && f.max != null && f.min > f.max) [f.min, f.max] = [f.max, f.min];
  const d = sp.get('date');
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) f.date = d;
  f.amen = (sp.get('amen') ?? '').split(',').map(id).filter((x): x is number => x != null).slice(0, 20);
  const s = sp.get('sort') as SortKey | null;
  return { f, sort: s && SORT_KEYS.includes(s) ? s : 'rec' };
}

/** Inverse of parseFilters — only non-default values are written. */
export function filtersToQuery(f: Partial<Filters>, sort?: SortKey): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set('q', f.q);
  if (f.loc) sp.set('loc', String(f.loc));
  if (f.uni) sp.set('uni', String(f.uni));
  if (f.km) sp.set('km', String(f.km));
  if (f.rtype) sp.set('type', f.rtype);
  if (f.min != null) sp.set('min', String(f.min));
  if (f.max != null) sp.set('max', String(f.max));
  if (f.date) sp.set('date', f.date);
  if (f.amen?.length) sp.set('amen', f.amen.join(','));
  if (sort && sort !== 'rec') sp.set('sort', sort);
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** True when the university filter is actually sent (the API needs the university and a distance together). */
export const uniApplied = (f: Filters) => !!f.uni && !!f.km;

/** The `GET /listings` query for these filters. */
export function filtersToApi(f: Filters, sort: SortKey): ListingQuery {
  return {
    'filter[q]': f.q || undefined,
    'filter[location_id]': f.loc ?? undefined,
    'filter[university_id]': uniApplied(f) ? f.uni! : undefined,
    'filter[max_distance_km]': uniApplied(f) ? f.km : undefined,
    'filter[rentable_type]': f.rtype || undefined,
    'filter[min_price]': f.min ?? undefined,
    'filter[max_price]': f.max ?? undefined,
    'filter[available_on]': f.date || undefined,
    'filter[amenity_ids]': f.amen.length ? f.amen : undefined,
    sort: API_SORT[sort],
  };
}
