'use client';

/* ==========================================================
   Owner dashboard store — one OwnerDB per signed-in owner, persisted in localStorage
   (demo only; becomes API calls later). Screens change data through `mutate`, which gives
   them a draft copy plus the design's logAct()/notify() helpers.
   ========================================================== */
import { useMemo, useSyncExternalStore } from 'react';
import type { LText } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import { OWNER_TODAY, createOwnerApi, emptyOwnerDB } from './api';
import { loadOwnerDB } from './sync';
import { ApiError, type LoadFailure } from '@/lib/api/client';
import type { OwnerDB } from './types';

/* ==========================================================
   Owner dashboard store — the signed-in owner's OwnerDB loaded from the Laravel API (`./sync.ts`).
   Screens apply optimistic changes through `mutate`, then send the API call with `remote()`,
   which reloads the data from the API afterwards (also on failure). Only UI prefs are persisted locally.
   ========================================================== */

export interface OwnerState {
  db: OwnerDB; prefs: Record<string, boolean>; collapsed: boolean;
  /** a load is running */
  loading: boolean;
  /** at least one load succeeded (until then `db` is an empty placeholder, not real data) */
  loaded: boolean;
  /** the last load failed completely (`/me` failed); `errorCode` is the API error code */
  error: boolean; errorCode: string | null;
  /** sections of the last successful load that could not be read */
  failures: LoadFailure[];
}
export interface MutateCtx {
  /** add an entry to the activity feed (design logAct) */
  logAct: (kind: string, en: string, ar: string) => void;
  /** add a notification (design notify) */
  notify: (category: string, title: LText, body: LText, href?: string) => void;
  /** sequential id with a prefix (design uid) */
  uid: (prefix: string) => string;
}

/** design p-more.js PREFS */
const DEFAULT_PREFS = { booking: true, viewing: true, approval: true, payment: true, maintenance: true, sms: false, email: true, digest: false };
const KEY = (uid: string) => `mkz_owner_prefs_${uid}`;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const NOW_ISO = () => new Date().toISOString().slice(0, 19);

function initialState(u: SessionUser): OwnerState {
  let saved: { prefs?: Record<string, boolean>; collapsed?: boolean } = {};
  try { saved = JSON.parse(localStorage.getItem(KEY(u.id)) ?? '{}'); } catch { /* ignore */ }
  return { db: emptyOwnerDB(u.id, u.first, u.last, u.email, u.phone, OWNER_TODAY), prefs: { ...DEFAULT_PREFS, ...saved.prefs }, collapsed: !!saved.collapsed, loading: true, loaded: false, error: false, errorCode: null, failures: [] };
}

const cache = new Map<string, OwnerState>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

function read(u: SessionUser): OwnerState {
  const hit = cache.get(u.id);
  if (hit) return hit;
  const st = initialState(u);
  cache.set(u.id, st);
  void refreshOwner(u);
  return st;
}
function write(u: SessionUser, next: OwnerState) {
  cache.set(u.id, next);
  try { localStorage.setItem(KEY(u.id), JSON.stringify({ prefs: next.prefs, collapsed: next.collapsed })); } catch { /* ignore */ }
  emit();
}

/** (Re)load the owner's workspace from the API. */
export function refreshOwner(u: SessionUser): Promise<void> {
  const running = loading.get(u.id);
  if (running) return running;
  const p = loadOwnerDB(u)
    .then(({ db, failures }) => write(u, { ...read(u), db, loading: false, loaded: true, error: false, errorCode: null, failures }))
    .catch((e: unknown) => write(u, { ...read(u), loading: false, error: true, errorCode: e instanceof ApiError ? e.code : 'unknown_error' }))
    .finally(() => loading.delete(u.id));
  loading.set(u.id, p);
  return p;
}

let seq = 500;
export function ownerActions(u: SessionUser) {
  const update = (fn: (s: OwnerState) => OwnerState) => write(u, fn(read(u)));
  return {
    /** Apply changes to a draft copy of the owner's data; returns whatever `fn` returns. */
    mutate<R>(fn: (db: OwnerDB, ctx: MutateCtx) => R): R {
      const s = read(u);
      const db = clone(s.db);
      const uid = (p: string) => `${p}-${(++seq).toString(36)}${Date.now().toString(36).slice(-3)}`;
      const ctx: MutateCtx = {
        uid,
        logAct: (kind, en, ar) => db.activities.unshift({ id: uid('act'), ownerId: db.owner.id, kind, text: { en, ar }, at: NOW_ISO() }),
        // Notifications are created by the backend; local ones are not added.
        notify: () => undefined,
      };
      const out = fn(db, ctx);
      write(u, { ...s, db });
      return out;
    },
    /** Send an API call, then reload from the API (on success and on failure). Rejects with the API error. */
    async remote<T>(call: Promise<T>): Promise<T> {
      try { return await call; } finally { await refreshOwner(u); }
    },
    reload: () => refreshOwner(u),
    setPref: (k: string, v: boolean) => update((s) => ({ ...s, prefs: { ...s.prefs, [k]: v } })),
    setCollapsed: (collapsed: boolean) => update((s) => ({ ...s, collapsed })),
  };
}
export type OwnerActions = ReturnType<typeof ownerActions>;

export function useOwnerStore(u: SessionUser | null) {
  const state = useSyncExternalStore(subscribe, () => (u && u.role === 'owner' ? read(u) : null), () => null);
  return useMemo(() => (u && state ? { ...state, api: createOwnerApi(state.db), actions: ownerActions(u) } : null), [u, state]);
}
export type OwnerStore = NonNullable<ReturnType<typeof useOwnerStore>>;
