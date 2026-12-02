import { AREAS, LISTINGS, UNIS, type AmenityId, type AreaId, type Listing, type TypeId, type UniId } from './data';

/** Search filters. Serialised to the URL query so results are shareable and survive refresh. */
export interface Filters {
  q: string;
  areas: AreaId[];
  uni: UniId | '';
  maxWalk: number;
  types: TypeId[];
  min: number;
  max: number;
  furnished: Listing['furnished'][];
  bills: boolean;
  privacy: 'any' | 'private' | 'shared';
  date: string;
  beds: number;
  gender: 'any' | 'female' | 'male';
  amen: AmenityId[];
  verified: boolean;
}
export type SortKey = 'rec' | 'low' | 'high' | 'near' | 'recent' | 'pop';
export const SORT_KEYS: SortKey[] = ['rec', 'low', 'high', 'near', 'recent', 'pop'];

export const PRICE_MIN = 1000;
export const PRICE_MAX = 15000;

export const defaultFilters = (): Filters => ({
  q: '', areas: [], uni: '', maxWalk: 0, types: [], min: PRICE_MIN, max: PRICE_MAX, furnished: [],
  bills: false, privacy: 'any', date: '', beds: 1, gender: 'any', amen: [], verified: false,
});

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Read filters + sort from URL search params (unknown values are ignored). */
export function parseFilters(sp: URLSearchParams): { f: Filters; sort: SortKey } {
  const f = defaultFilters();
  f.q = sp.get('q') ?? '';
  f.areas = list(sp.get('area')).filter((a): a is AreaId => a in AREAS);
  const uni = sp.get('uni');
  if (uni && uni in UNIS) f.uni = uni as UniId;
  f.maxWalk = [10, 15, 20].includes(Number(sp.get('walk'))) ? Number(sp.get('walk')) : 0;
  f.types = list(sp.get('type')).filter((t): t is TypeId => ['private', 'shared', 'bed', 'apartment'].includes(t));
  if (sp.get('min')) f.min = clamp(Number(sp.get('min')) || PRICE_MIN, PRICE_MIN, PRICE_MAX);
  if (sp.get('max')) f.max = clamp(Number(sp.get('max')) || PRICE_MAX, PRICE_MIN, PRICE_MAX);
  if (f.min > f.max) [f.min, f.max] = [f.max, f.min];
  f.furnished = list(sp.get('furn')).filter((x): x is Filters['furnished'][number] => ['full', 'partial', 'none'].includes(x));
  f.bills = sp.get('bills') === '1';
  const pv = sp.get('privacy');
  if (pv === 'private' || pv === 'shared') f.privacy = pv;
  const d = sp.get('date');
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) f.date = d;
  if (sp.get('beds')) f.beds = clamp(Number(sp.get('beds')) || 1, 1, 4);
  const g = sp.get('gender');
  if (g === 'female' || g === 'male') f.gender = g;
  f.amen = list(sp.get('amen')) as AmenityId[];
  f.verified = sp.get('verified') === '1';
  const s = sp.get('sort') as SortKey | null;
  return { f, sort: s && SORT_KEYS.includes(s) ? s : 'rec' };
}

/** Inverse of parseFilters — only non-default values are written. */
export function filtersToQuery(f: Partial<Filters>, sort?: SortKey): string {
  const d = defaultFilters();
  const sp = new URLSearchParams();
  if (f.q) sp.set('q', f.q);
  if (f.areas?.length) sp.set('area', f.areas.join(','));
  if (f.uni) sp.set('uni', f.uni);
  if (f.maxWalk) sp.set('walk', String(f.maxWalk));
  if (f.types?.length) sp.set('type', f.types.join(','));
  if (f.min != null && f.min !== d.min) sp.set('min', String(f.min));
  if (f.max != null && f.max !== d.max) sp.set('max', String(f.max));
  if (f.furnished?.length) sp.set('furn', f.furnished.join(','));
  if (f.bills) sp.set('bills', '1');
  if (f.privacy && f.privacy !== 'any') sp.set('privacy', f.privacy);
  if (f.date) sp.set('date', f.date);
  if (f.beds && f.beds > 1) sp.set('beds', String(f.beds));
  if (f.gender && f.gender !== 'any') sp.set('gender', f.gender);
  if (f.amen?.length) sp.set('amen', f.amen.join(','));
  if (f.verified) sp.set('verified', '1');
  if (sort && sort !== 'rec') sp.set('sort', sort);
  const s = sp.toString();
  return s ? `?${s}` : '';
}

const SORTERS: Record<SortKey, (a: Listing, b: Listing) => number> = {
  rec: (a, b) => +b.verified - +a.verified || +b.isNew - +a.isNew || a.walk - b.walk,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  near: (a, b) => a.walk - b.walk,
  recent: (a, b) => b.added.localeCompare(a.added),
  pop: (a, b) => b.req - a.req,
};

export function filterListings(F: Filters, sort: SortKey = 'rec', source: Listing[] = LISTINGS): Listing[] {
  const r = source.filter((p) => {
    if (F.q) {
      const q = F.q.toLowerCase();
      const hay = [p.title.en, p.title.ar, AREAS[p.area].name.en, AREAS[p.area].name.ar, UNIS[p.uni].en, UNIS[p.uni].ar].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (F.areas.length && !F.areas.includes(p.area)) return false;
    if (F.uni && p.uni !== F.uni) return false;
    if (F.maxWalk && p.walk > F.maxWalk) return false;
    if (F.types.length && !F.types.includes(p.type)) return false;
    if (p.price < F.min || p.price > F.max) return false;
    if (F.furnished.length && !F.furnished.includes(p.furnished)) return false;
    if (F.bills && !p.bills) return false;
    if (F.privacy === 'private' && !(p.type === 'private' || p.type === 'apartment')) return false;
    if (F.privacy === 'shared' && !(p.type === 'shared' || p.type === 'bed')) return false;
    if (F.date && p.avail !== 'now' && p.avail > F.date) return false;
    if (F.beds > 1 && p.type !== 'apartment' && p.spaces < F.beds) return false;
    if (F.gender !== 'any' && p.gender !== 'any' && p.gender !== F.gender) return false;
    if (F.amen.length && !F.amen.every((a) => p.amen.includes(a))) return false;
    if (F.verified && !p.verified) return false;
    return true;
  });
  return r.sort(SORTERS[sort]);
}
