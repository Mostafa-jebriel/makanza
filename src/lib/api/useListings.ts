'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Listing } from '@/lib/data';
import { ApiError } from './client';
import { fetchAmenities, fetchListing, fetchListings, fetchLocations, fetchUniversities, searchListings, type ListingQuery, type RefItem, type UniversityRef } from './listings';

/* Small client cache so search, home and property pages share one request per language. */
const cache = new Map<string, Promise<Listing[]>>();

export function loadListings(lang: 'en' | 'ar') {
  let p = cache.get(lang);
  if (!p) {
    p = fetchListings(lang).catch((e) => { cache.delete(lang); throw e; });
    cache.set(lang, p);
  }
  return p;
}

/** Published listings from the API: `{ listings, loading, error }`. */
export function usePublicListings(lang: 'en' | 'ar') {
  const [state, setState] = useState<{ listings: Listing[]; loading: boolean; error: boolean }>({ listings: [], loading: true, error: false });
  useEffect(() => {
    let live = true;
    loadListings(lang).then(
      (listings) => live && setState({ listings, loading: false, error: false }),
      () => live && setState({ listings: [], loading: false, error: true }),
    );
    return () => { live = false; };
  }, [lang]);
  return state;
}

/** One listing by slug (uses the shared list when already loaded). */
export function useListing(slug: string | null, lang: 'en' | 'ar') {
  const [state, setState] = useState<{ listing: Listing | null; loading: boolean; error: boolean }>({ listing: null, loading: !!slug, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!slug) { setState({ listing: null, loading: false, error: false }); return; }
    let live = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    // `listing: null` = not found (404); other failures set `error`.
    fetchListing(slug, lang).then(
      (listing) => live && setState({ listing, loading: false, error: false }),
      () => live && setState({ listing: null, loading: false, error: true }),
    );
    return () => { live = false; };
  }, [slug, lang, attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}


/* ---- server-side search (INT-07) ---- */
export interface SearchState {
  items: Listing[]; total: number; page: number; lastPage: number;
  loading: boolean; loadingMore: boolean;
  /** first page failed (results are not shown as "no matches") */
  error: ApiError | null;
  /** a "load more" page failed; the loaded results stay */
  moreError: boolean;
}
const toApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, 'unknown_error', String(e)));

/** `GET /listings` with filters, sort and pagination applied by the API. `key` changes when the query does. */
export function useListingSearch(query: ListingQuery, key: string, lang: 'en' | 'ar') {
  const [s, setS] = useState<SearchState>({ items: [], total: 0, page: 0, lastPage: 0, loading: true, loadingMore: false, error: null, moreError: false });
  const [attempt, setAttempt] = useState(0);
  const q = useRef(query);
  q.current = query;
  const run = useRef(0);

  useEffect(() => {
    const me = ++run.current;
    setS((x) => ({ ...x, loading: true, error: null, moreError: false }));
    searchListings(q.current, 1, lang).then(
      (r) => me === run.current && setS({ items: r.items, total: r.total, page: r.page, lastPage: r.lastPage, loading: false, loadingMore: false, error: null, moreError: false }),
      (e) => me === run.current && setS({ items: [], total: 0, page: 0, lastPage: 0, loading: false, loadingMore: false, error: toApiError(e), moreError: false }),
    );
  }, [key, lang, attempt]);

  const cur = useRef(s);
  const busy = useRef(false);
  cur.current = s;
  const loadMore = useCallback(() => {
    const me = run.current;
    const x = cur.current;
    if (busy.current || x.loading || x.loadingMore || x.page >= x.lastPage) return;
    busy.current = true;
    setS((y) => ({ ...y, loadingMore: true, moreError: false }));
    searchListings(q.current, x.page + 1, lang).finally(() => { busy.current = false; }).then(
      (r) => me === run.current && setS((y) => ({ ...y, items: [...y.items, ...r.items.filter((n) => !y.items.some((o) => o.id === n.id))], total: r.total, page: r.page, lastPage: r.lastPage, loadingMore: false })),
      () => me === run.current && setS((y) => ({ ...y, loadingMore: false, moreError: true })),
    );
  }, [lang]);

  return { ...s, loadMore, retry: () => setAttempt((n) => n + 1) };
}

/* ---- search reference data: universities (with coordinates), locations, amenities ---- */
export interface SearchRefs {
  unis: UniversityRef[]; locs: (RefItem & { type: string; parent_id: number | null })[]; amens: (RefItem & { icon: string | null })[];
  loading: boolean; error: boolean;
}
const refCache = new Map<string, Promise<Omit<SearchRefs, 'loading' | 'error'>>>();
function loadRefs(lang: 'en' | 'ar') {
  let p = refCache.get(lang);
  if (!p) {
    p = Promise.all([fetchUniversities({ lang }), fetchLocations({ lang }), fetchAmenities({ lang })])
      .then(([unis, locs, amens]) => ({ unis, locs, amens }))
      .catch((e) => { refCache.delete(lang); throw e; });
    refCache.set(lang, p);
  }
  return p;
}

/** Options for the search filters, from the API (never the site's fixed sample lists). */
export function useSearchRefs(lang: 'en' | 'ar') {
  const [s, setS] = useState<SearchRefs>({ unis: [], locs: [], amens: [], loading: true, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setS((x) => ({ ...x, loading: true, error: false }));
    loadRefs(lang).then(
      (r) => live && setS({ ...r, loading: false, error: false }),
      () => live && setS((x) => ({ ...x, loading: false, error: true })),
    );
    return () => { live = false; };
  }, [lang, attempt]);
  return { ...s, retry: () => setAttempt((n) => n + 1) };
}
