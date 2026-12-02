'use client';

/* ==========================================================
   Student portal store — one PortalDB per signed-in student, persisted in localStorage
   (demo only; becomes API calls later). Usable from anywhere (e.g. the public booking flow
   adds requests here) through useSyncExternalStore.
   ========================================================== */
import { useMemo, useSyncExternalStore } from 'react';
import { L } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import { STUDENT_SEED } from './seed';
import { PORTAL_TODAY, createApi, emptyPortal } from './api';
import type { DemoState, Maintenance, PortalDB, PortalRequest, Prefs, Student } from './types';

export interface PortalState { db: PortalDB; demo: DemoState; prefs: Prefs; collapsed: boolean }

const DEFAULT_PREFS: Prefs = { rent: true, payments: true, maintenance: true, rental: true, owner: true, system: false, email: true, sms: true, showFaculty: true, shareEmail: false, sharePhone: false, twofa: true };
const KEY = (uid: string) => `mkz_portal_${uid}`;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** The student test account gets the full demo dataset (active rental); new students start empty. */
function initialState(u: SessionUser): PortalState {
  if (u.id === 'u-student') return { db: { ...clone(STUDENT_SEED), student: { ...clone(STUDENT_SEED.student), email: u.email } }, demo: 'active', prefs: { ...DEFAULT_PREFS }, collapsed: false };
  return { db: emptyPortal(u.id, u.first, u.last, u.email, u.phone, PORTAL_TODAY), demo: 'none', prefs: { ...DEFAULT_PREFS }, collapsed: false };
}

const cache = new Map<string, PortalState>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(u: SessionUser): PortalState {
  const hit = cache.get(u.id);
  if (hit) return hit;
  let st: PortalState | null = null;
  try {
    const raw = localStorage.getItem(KEY(u.id));
    if (raw) st = JSON.parse(raw) as PortalState;
  } catch { /* ignore */ }
  st = st ?? initialState(u);
  cache.set(u.id, st);
  return st;
}
function write(u: SessionUser, next: PortalState) {
  cache.set(u.id, next);
  try { localStorage.setItem(KEY(u.id), JSON.stringify(next)); } catch { /* storage full/blocked: keep in memory */ }
  emit();
}
function update(u: SessionUser, fn: (s: PortalState) => PortalState) { write(u, fn(read(u))); }

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

/* ---------- mutations (each mirrors a design action) ---------- */
export function portalActions(u: SessionUser) {
  const setDb = (fn: (db: PortalDB) => PortalDB) => update(u, (s) => ({ ...s, db: fn(clone(s.db)) }));
  return {
    setDemo: (demo: DemoState) => update(u, (s) => ({ ...s, demo })),
    setCollapsed: (collapsed: boolean) => update(u, (s) => ({ ...s, collapsed })),
    setPref: (k: string, v: boolean) => update(u, (s) => ({ ...s, prefs: { ...s.prefs, [k]: v } })),
    cancelRequest: (id: string) => setDb((db) => {
      const r = db.requests.find((x) => x.id === id);
      if (!r || !(r.status === 'new' || r.status === 'under_review')) throw new Error('Not allowed');
      r.status = 'cancelled'; r.history.push(['cancelled', PORTAL_TODAY]);
      return db;
    }),
    /** Maintenance can only be reported for the property of the active rental. Returns the new id. */
    createMaintenance(input: Pick<Maintenance, 'title' | 'description' | 'category' | 'priority' | 'space' | 'images' | 'notes'>): string {
      const st = read(u);
      const active = createApi(st.db, st.demo).activeRental();
      if (!active) throw new Error('No active rental');
      const id = 'mnt-' + (60 + st.db.maintenance.length);
      setDb((db) => {
        db.maintenance.unshift({ id, rentalId: active.id, ...input, status: 'new', submittedAt: PORTAL_TODAY, ownerResponse: null, history: [{ s: 'new', at: PORTAL_TODAY + ' 14:00' }] });
        db.notifications.unshift({ id: 'n' + Date.now(), cat: 'maintenance', read: false, at: `${PORTAL_TODAY}T14:00:00`, link: 'maintenance/' + id,
          title: L('Maintenance request received', 'طلب الصيانة وصل'), body: L(`“${input.title.en}” was sent to your landlord.`, `«${input.title.ar}» اتبعت للمالك.`) });
        return db;
      });
      return id;
    },
    addFollowUp: (id: string, text: string) => setDb((db) => {
      db.maintenance.find((m) => m.id === id)?.history.push({ s: 'follow', at: PORTAL_TODAY + ' 14:30', note: L(text, text) });
      return db;
    }),
    setNotifRead: (id: string, read: boolean) => setDb((db) => { const n = db.notifications.find((x) => x.id === id); if (n) n.read = read; return db; }),
    readAll: (ids: string[]) => setDb((db) => { db.notifications.forEach((n) => { if (ids.includes(n.id)) n.read = true; }); return db; }),
    updateProfile: (patch: Partial<Student>) => setDb((db) => ({ ...db, student: { ...db.student, ...patch } })),
    /** Viewing/booking request sent from a public listing (booking flow). Returns the request id. */
    addRequest(r: Omit<PortalRequest, 'id' | 'status' | 'ownerResponse' | 'history' | 'submittedAt'>): string {
      const st = read(u);
      const id = `req-${1200 + st.db.requests.length}`;
      setDb((db) => {
        db.requests.unshift({ ...r, id, status: 'new', submittedAt: PORTAL_TODAY, ownerResponse: null, history: [['new', PORTAL_TODAY]] });
        return db;
      });
      return id;
    },
  };
}
export type PortalActions = ReturnType<typeof portalActions>;

const EMPTY: PortalState | null = null;

/** Subscribe to the signed-in student's portal. Returns null until a student is known. */
export function useStudentPortal(u: SessionUser | null) {
  const state = useSyncExternalStore(
    subscribe,
    () => (u && u.role === 'student' ? read(u) : EMPTY),
    () => EMPTY,
  );
  return useMemo(() => {
    if (!u || !state) return null;
    return { ...state, api: createApi(state.db, state.demo), actions: portalActions(u) };
  }, [u, state]);
}
export type StudentPortal = NonNullable<ReturnType<typeof useStudentPortal>>;
