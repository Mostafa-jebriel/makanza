'use client';

/* ==========================================================
   Founder console store — the generated mock AdminDB plus console UI state, persisted per admin
   account in localStorage (demo only; becomes API calls later). Every change goes through
   `mutate`, which also hands the design's logAdmin() so each admin action is logged.
   ========================================================== */
import { useMemo, useSyncExternalStore } from 'react';
import type { LText } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import { createAdminDB } from './data';
import { createAdminApi, logAdmin } from './api';
import type { AdminDB, AdminRole, LogResult, Period } from './types';

export type { AdminRole, Period };

export interface AdminUIState {
  /** "Preview console as role" (demo) — the signed-in admin is always the Founder */
  role: AdminRole;
  period: Period;
  custom: { from: string; to: string };
  collapsed: boolean;
}
export interface AdminState { db: AdminDB; ui: AdminUIState }
export interface AdminMutateCtx {
  /** append to the activity log as the signed-in admin (design logAdmin) */
  log: (action: string, label: LText, target: string, result?: LogResult) => void;
}

const KEY = (uid: string) => `mkz_admin_${uid}`;
const VERSION = 1;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function initialState(): AdminState {
  return { db: createAdminDB(), ui: { role: 'founder', period: '30d', custom: { from: '2026-11-01', to: '2026-11-28' }, collapsed: false } };
}

const cache = new Map<string, AdminState>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

function read(u: SessionUser): AdminState {
  const hit = cache.get(u.id);
  if (hit) return hit;
  let st: AdminState | null = null;
  try {
    const raw = localStorage.getItem(KEY(u.id));
    if (raw) { const parsed = JSON.parse(raw) as AdminState & { v?: number }; if (parsed.v === VERSION) st = parsed; }
  } catch { /* ignore */ }
  st = st ?? initialState();
  cache.set(u.id, st);
  return st;
}
function write(u: SessionUser, next: AdminState) {
  cache.set(u.id, next);
  try { localStorage.setItem(KEY(u.id), JSON.stringify({ ...next, v: VERSION })); } catch { /* quota — keep in memory */ }
  emit();
}

export function adminActions(u: SessionUser) {
  return {
    /** Apply changes to a draft of the console data; returns what `fn` returns. */
    mutate<R>(fn: (db: AdminDB, ctx: AdminMutateCtx) => R): R {
      const s = read(u);
      const db = clone(s.db);
      const me = db.admins[0]?.id ?? 'adm-1';
      const out = fn(db, { log: (action, label, target, result) => logAdmin(db, me, action, label, target, result) });
      write(u, { ...s, db });
      return out;
    },
    setUI: (patch: Partial<AdminUIState>) => { const s = read(u); write(u, { ...s, ui: { ...s.ui, ...patch } }); },
    /** Start over with freshly generated demo data. */
    reset: () => write(u, initialState()),
  };
}
export type AdminActions = ReturnType<typeof adminActions>;

export function useAdminStore(u: SessionUser | null) {
  const state = useSyncExternalStore(subscribe, () => (u && u.role === 'admin' ? read(u) : null), () => null);
  return useMemo(() => (u && state ? { ...state, api: createAdminApi(state.db), actions: adminActions(u) } : null), [u, state]);
}
export type AdminStore = NonNullable<ReturnType<typeof useAdminStore>>;
