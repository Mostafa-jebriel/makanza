/* Public listings (`GET /listings`, `/listings/{slug}`, `/listings/{slug}/reviews`) and student favorites,
   mapped onto the website's `Listing` card/detail model. */
import { L, type LText } from '@/lib/i18n';
import { AMENITIES, registerListings, type AmenityId, type AreaId, type Listing, type TypeId, type Unit } from '@/lib/data';
import { ApiError, api, apiAll, apiData, apiPage, num, type ApiOptions, type Money } from './client';

export interface ApiPublicListing {
  id: number; slug: string; title: string; description: string | null;
  rentable: { type: 'unit' | 'room' | 'bed'; id: number; name: string | null; capacity: number | null };
  price: Money; rental_period: string; deposit: Money | null;
  available_from: string | null; available_until: string | null; published_at: string | null;
  property: {
    title: string; description: string | null; property_type: string | null;
    location: { id: number; name: string; slug: string; type: string } | null;
    address_line: string | null; hide_exact_address: boolean; is_featured: boolean;
    cover_image: { url: string; alt_text: string | null; width: number; height: number } | null;
    nearby_places: { id: number; name: string; category: string; distance_m?: number | null; walking_minutes?: number | null }[];
  } | null;
  unit: { bedrooms: number; bathrooms: string; area_sqm: string | null; furnishing: string | null } | null;
  rentables_summary: { type: string; total: number; available: number } | null;
  amenities: { id: number; key: string; name: string; icon: string | null; category: string | null }[];
  owner: { display_name: string; verified: boolean } | null;
  review_summary?: { average: number | null; count: number };
  is_favorite?: boolean;
  created_at: string;
}

const same = (s: string | null | undefined): LText => L(s ?? '', s ?? '');
const today = () => new Date().toISOString().slice(0, 10);

/** Best-effort match of a backend location to one of the site's map areas (labels always use the real name). */
function guessArea(slug = '', name = ''): AreaId {
  const h = `${slug} ${name}`.toLowerCase();
  if (/nahda|new|جديد|النهضة/.test(h)) return 'nahda';
  if (/nile|corniche|كورنيش|النيل/.test(h)) return 'corniche';
  if (/univ|bsu|campus|جامعة/.test(h)) return 'bsu';
  return 'downtown';
}

function typeOf(x: ApiPublicListing): TypeId {
  if (x.rentable.type === 'unit') return 'apartment';
  if (x.rentable.type === 'bed') return 'bed';
  return (x.rentable.capacity ?? 1) > 1 ? 'shared' : 'private';
}

const FURN: Record<string, Listing['furnished']> = { furnished: 'full', partially_furnished: 'partial', unfurnished: 'none' };

export function toListing(x: ApiPublicListing): Listing {
  const type = typeOf(x);
  const price = num(x.price);
  const loc = x.property?.location;
  const free = x.rentables_summary?.available ?? 1;
  const published = (x.published_at ?? x.created_at ?? '').slice(0, 10);
  const unitName = x.rentable.name ?? (type === 'apartment' ? 'Entire unit' : type === 'bed' ? 'Bed' : 'Room');
  const unit: Unit = {
    id: String(x.rentable.id), kind: type === 'apartment' ? 'apartment' : 'room', type, price, status: 'available',
    name: same(unitName),
    note: x.unit ? L(`${x.unit.bedrooms} bedroom(s) · ${Number(x.unit.bathrooms)} bathroom(s)`, `${x.unit.bedrooms} أوضة · ${Number(x.unit.bathrooms)} حمام`) : L('', ''),
  };
  const amenKeys = x.amenities.map((a) => a.key).filter((k): k is AmenityId => k in AMENITIES);
  const avail = !x.available_from || x.available_from <= today() ? 'now' : x.available_from;
  return {
    id: x.slug, apiId: x.id, type, area: guessArea(loc?.slug, loc?.name), uni: 'bsu', walk: 0, mode: 'walk', price,
    furnished: FURN[x.unit?.furnishing ?? ''] ?? 'none', bills: false, verified: !!x.owner?.verified,
    isNew: !!published && (Date.now() - +new Date(published)) / 864e5 <= 14, gender: 'any', owner: 'api',
    added: published, avail, imgs: x.property?.cover_image ? [x.property.cover_image.url] : ['hero'],
    title: same(x.title), desc: same(x.description || x.property?.description || ''), amen: amenKeys, units: [unit],
    spaces: free, req: 0,
    areaLabel: loc ? same(loc.name) : undefined, locationId: loc?.id,
    ownerData: { name: same(x.owner?.display_name ?? ''), verified: !!x.owner?.verified, since: 0, reply: L('', ''), listings: 0 },
    amenNames: x.amenities.map((a) => same(a.name)),
    rating: x.review_summary ? { average: x.review_summary.average, count: x.review_summary.count } : undefined,
    featured: !!x.property?.is_featured, currency: x.price.currency, deposit: x.deposit ? num(x.deposit) : undefined,
    nearby: (x.property?.nearby_places ?? []).map((n) => ({ name: n.name, category: n.category, minutes: n.walking_minutes ?? null, meters: n.distance_m ?? null })),
  };
}

/** Published listings for the home page and "similar places" (up to 5 pages). Search uses `searchListings`. */
export async function fetchListings(lang: 'en' | 'ar' = 'en', query?: Record<string, string | number>): Promise<Listing[]> {
  const rows = await apiAll<ApiPublicListing>('/listings', { sort: 'newest', ...query }, 5, { lang });
  const xs = rows.map(toListing);
  registerListings(xs);
  return xs;
}

/** Query for `GET /listings`: `filter[...]` keys, `sort`, `page`, `per_page` (see `filtersToApi`). */
export type ListingQuery = Record<string, string | number | (string | number)[] | undefined>;
export interface ListingPage { items: Listing[]; page: number; lastPage: number; total: number }

/** One page of the server-side search (filters, sort and pagination are applied by the API). */
export async function searchListings(query: ListingQuery, page: number, lang: 'en' | 'ar' = 'en'): Promise<ListingPage> {
  const r = await apiPage<ApiPublicListing>('/listings', { per_page: 20, ...query, page }, { lang });
  const items = r.data.map(toListing);
  registerListings(items);
  return { items, page: r.meta.current_page, lastPage: r.meta.last_page, total: r.meta.total };
}

/** One published listing. `null` only when the API says it does not exist (404); any other failure throws. */
export async function fetchListing(slug: string, lang: 'en' | 'ar' = 'en'): Promise<Listing | null> {
  try {
    const x = toListing(await apiData<ApiPublicListing>(`/listings/${encodeURIComponent(slug)}`, { lang }));
    registerListings([x]);
    return x;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export interface ApiReview { id: number; author: { id: number; name: string } | null; rating: number; comment: string | null; created_at: string }
/** Reviews of a published listing. `all` reads every page (up to 10 × 50), otherwise the first 10.
    Callers compare `data.length` with `count` to show that more exist (Stage B G7 — no silent cap). */
export async function fetchListingReviews(slug: string, all = false) {
  const path = `/listings/${encodeURIComponent(slug)}/reviews`;
  const first = await apiPage<ApiReview>(path, { per_page: all ? 50 : 10 });
  const data = [...first.data];
  for (let page = 2; all && first.meta && page <= Math.min(first.meta.last_page, 10); page++) data.push(...(await apiPage<ApiReview>(path, { per_page: 50, page })).data);
  return { data, average: (first.meta.average as number | null) ?? null, count: (first.meta.count as number) ?? 0 };
}

/* ---- favorites (`/tenant/favorites`, students only) ---- */
interface ApiFavorite { id: number; listing_id: number; available: boolean; listing: ApiPublicListing | null }

export async function fetchFavorites(): Promise<Listing[]> {
  const rows = await apiAll<ApiFavorite>('/tenant/favorites');
  const xs = rows.filter((f) => f.listing).map((f) => toListing(f.listing!));
  registerListings(xs);
  return xs;
}
export const addFavorite = (listingId: number) => api('/tenant/favorites', { method: 'POST', body: { listing_id: listingId } });
export const removeFavorite = (listingId: number) => api(`/tenant/favorites/${listingId}`, { method: 'DELETE' });

/* ---- reference data ---- */
export interface RefItem { id: number; name: string; key?: string; slug?: string }
export interface UniversityRef extends RefItem { latitude: number | null; longitude: number | null }
export const fetchUniversities = (opts?: ApiOptions) => apiAll<UniversityRef>('/universities', undefined, 10, opts);
export const fetchFaculties = (universityId: number) => apiAll<RefItem>('/faculties', { 'filter[university_id]': universityId });
export const fetchLocations = (opts?: ApiOptions) => apiAll<RefItem & { type: string; parent_id: number | null }>('/locations', { per_page: 200 }, 3, opts);
export const fetchPropertyTypes = () => apiAll<RefItem>('/property-types');
export const fetchAmenities = (opts?: ApiOptions) => apiAll<RefItem & { icon: string | null; category: string | null }>('/amenities', undefined, 10, opts);
