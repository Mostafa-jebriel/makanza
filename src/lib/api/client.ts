/* ==========================================================
   Laravel API client (Makanza backend, `/api/v1`).
   Browser: Sanctum SPA cookie session (GET /sanctum/csrf-cookie, then X-XSRF-TOKEN).
   Tokens are never stored in localStorage. Every API call goes through this file.
   ========================================================== */

/** Public base URL of the Laravel app (no trailing slash). */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');
/** Server-side base URL (for Server Components inside Docker etc.); falls back to the public one. */
const SERVER_API_URL = (process.env.API_INTERNAL_URL ?? API_URL).replace(/\/$/, '');

const isBrowser = typeof window !== 'undefined';
const base = () => `${isBrowser ? API_URL : SERVER_API_URL}/api/v1`;

export interface Money { amount: string; currency: string }
export interface PageMeta { current_page: number; per_page: number; total: number; last_page: number; [k: string]: unknown }
export interface Paginated<T> { data: T[]; meta: PageMeta }

/** Error envelope from the shared Laravel handler: `{ message, code, errors, request_id }`. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public errors: Record<string, string[]> = {},
  ) {
    super(message);
  }
  /** First validation message for a field (or any field). */
  field(name?: string) {
    if (name) return this.errors[name]?.[0];
    return Object.values(this.errors)[0]?.[0];
  }
}

let currentLang: 'en' | 'ar' = 'en';
/** Language sent as Accept-Language (the backend localizes reference data with it). */
export const setApiLang = (l: 'en' | 'ar') => { currentLang = l; };

function readCookie(name: string): string | null {
  if (!isBrowser) return null;
  const m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[-.]/g, '\\$&') + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

let csrfPromise: Promise<void> | null = null;
async function ensureCsrf(force = false) {
  if (!isBrowser) return;
  if (!force && readCookie('XSRF-TOKEN')) return;
  csrfPromise ??= fetch(`${API_URL}/sanctum/csrf-cookie`, { credentials: 'include', headers: { Accept: 'application/json' } })
    .then(() => undefined)
    .finally(() => { csrfPromise = null; });
  await csrfPromise;
}

type Query = Record<string, string | number | boolean | null | undefined | (string | number)[]>;

/** Build `?a=1&filter[x]=y&ids[]=1` style query strings. Null/empty values are dropped. */
export function qs(q?: Query) {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) v.forEach((x) => p.append(`${k}[]`, String(x)));
    else p.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  lang?: 'en' | 'ar';
  /** Next.js fetch cache hint for Server Components. */
  revalidate?: number;
}

async function raw(path: string, opts: ApiOptions = {}, retried = false): Promise<Response> {
  const method = opts.method ?? 'GET';
  const unsafe = method !== 'GET';
  if (unsafe) await ensureCsrf();
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': opts.lang ?? currentLang, 'X-Requested-With': 'XMLHttpRequest' };
  const xsrf = readCookie('XSRF-TOKEN');
  if (xsrf) headers['X-XSRF-TOKEN'] = xsrf;
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) { body = JSON.stringify(opts.body); headers['Content-Type'] = 'application/json'; }

  const init: RequestInit & { next?: { revalidate: number } } = { method, headers, body, credentials: 'include' };
  if (!isBrowser) init.next = { revalidate: opts.revalidate ?? 60 };
  const res = await fetch(base() + path + qs(opts.query), init);
  // Expired CSRF token (419): refresh it once and retry.
  if (res.status === 419 && unsafe && !retried) { await ensureCsrf(true); return raw(path, opts, true); }
  return res;
}

async function toError(res: Response): Promise<ApiError> {
  let j: { message?: string; code?: string; errors?: Record<string, string[]> } = {};
  try { j = await res.json(); } catch { /* non-JSON error */ }
  return new ApiError(res.status, j.code ?? `http_${res.status}`, j.message ?? res.statusText, j.errors ?? {});
}

/** Call the API and return the parsed JSON body (`undefined` for 204). Throws ApiError. */
export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await raw(path, opts);
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach the server.');
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** `{ data }` responses. */
export const apiData = async <T>(path: string, opts?: ApiOptions) => (await api<{ data: T }>(path, opts)).data;

/** Paginated list (`{ data, meta }`). */
export const apiPage = <T>(path: string, query?: Query, opts?: ApiOptions) => api<Paginated<T>>(path, { ...opts, query: { per_page: 50, ...query } });

/** Every page of a list, up to `maxPages` (lists in the dashboards are small). */
export async function apiAll<T>(path: string, query?: Query, maxPages = 10, opts?: ApiOptions): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await apiPage<T>(path, { ...query, page }, opts);
    out.push(...r.data);
    if (!r.meta || r.meta.current_page >= r.meta.last_page) break;
  }
  return out;
}

/** A section of a dashboard load that failed. Shown to the user; never silently replaced by empty data. */
export interface LoadFailure { section: string; status: number; code: string }

/**
 * Load one dashboard section. On failure the error is recorded in `failures` and `fallback` is returned,
 * so the other sections still load and the screen can say which part is missing.
 */
export function tracked<T>(failures: LoadFailure[], section: string, call: Promise<T>, fallback: T): Promise<T> {
  return call.catch((e: unknown) => {
    failures.push({ section, status: e instanceof ApiError ? e.status : 0, code: e instanceof ApiError ? e.code : 'unknown_error' });
    return fallback;
  });
}

/** Number from a decimal string (display only; never sum across currencies). */
export const num = (m?: Money | string | null) => (m == null ? 0 : Number(typeof m === 'string' ? m : m.amount) || 0);

/** Download a private file (streamed by an authorized endpoint) and open it. */
export async function openPrivateFile(path: string) {
  const res = await raw(path);
  if (!res.ok) throw await toError(res);
  const url = URL.createObjectURL(await res.blob());
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Download a private file (streamed by an authorized endpoint) under the given file name. */
export async function downloadPrivateFile(path: string, filename: string) {
  const res = await raw(path);
  if (!res.ok) throw await toError(res);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
