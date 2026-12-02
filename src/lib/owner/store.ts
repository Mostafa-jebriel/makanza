'use client';

/* ==========================================================
   Owner dashboard store — one OwnerDB per signed-in owner, persisted in localStorage
   (demo only; becomes API calls later). Screens change data through `mutate`, which gives
   them a draft copy plus the design's logAct()/notify() helpers.
   ========================================================== */
import { useMemo, useSyncExternalStore } from 'react';
import type { LText } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import * as SEED from './seed';
import { OWNER_TODAY, createOwnerApi, emptyOwnerDB } from './api';
import type { OwnerDB } from './types';

export interface OwnerState { db: OwnerDB; prefs: Record<string, boolean>; collapsed: boolean }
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
const KEY = (uid: string) => `mkz_owner_${uid}`;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const NOW_ISO = `${OWNER_TODAY}T14:00:00`;

function seedFor(ownerId: string): OwnerDB {
  const mine = <T extends { ownerId: string }>(xs: T[]) => clone(xs.filter((x) => x.ownerId === ownerId));
  const properties = mine(SEED.properties);
  const ids = new Set(properties.map((p) => p.id));
  return {
    owner: clone(SEED.owners.find((o) => o.id === ownerId)!),
    students: clone(SEED.students),
    properties,
    rooms: clone(SEED.rooms.filter((r) => ids.has(r.propertyId))),
    beds: clone(SEED.beds.filter((b) => ids.has(b.propertyId))),
    requests: mine(SEED.requests), rentals: mine(SEED.rentals), payments: mine(SEED.payments), maintenance: mine(SEED.maintenance),
    reviews: mine(SEED.reviews), notifications: mine(SEED.notifications), activities: mine(SEED.activities),
  };
}

/** The owner test account (u-owner) gets the design's demo workspace (own-1); new owners start empty. */
function initialState(u: SessionUser): OwnerState {
  const db = u.id === 'u-owner' ? { ...seedFor('own-1') } : emptyOwnerDB(u.id, u.first, u.last, u.email, u.phone, OWNER_TODAY);
  if (u.id === 'u-owner') db.owner = { ...db.owner, email: u.email };
  return { db, prefs: { ...DEFAULT_PREFS }, collapsed: false };
}

const cache = new Map<string, OwnerState>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

function read(u: SessionUser): OwnerState {
  const hit = cache.get(u.id);
  if (hit) return hit;
  let st: OwnerState | null = null;
  try { const raw = localStorage.getItem(KEY(u.id)); if (raw) st = JSON.parse(raw) as OwnerState; } catch { /* ignore */ }
  st = st ?? initialState(u);
  cache.set(u.id, st);
  return st;
}
function write(u: SessionUser, next: OwnerState) {
  cache.set(u.id, next);
  try { localStorage.setItem(KEY(u.id), JSON.stringify(next)); } catch { /* quota (e.g. many uploaded photos) — keep in memory */ }
  emit();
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
        logAct: (kind, en, ar) => db.activities.unshift({ id: uid('act'), ownerId: db.owner.id, kind, text: { en, ar }, at: NOW_ISO }),
        notify: (category, title, body, href) => db.notifications.unshift({ id: uid('ntf'), ownerId: db.owner.id, category, read: false, at: NOW_ISO, href, title, body }),
      };
      const out = fn(db, ctx);
      write(u, { ...s, db });
      return out;
    },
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
