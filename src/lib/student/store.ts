'use client';

/* ==========================================================
   Student portal store — one PortalDB per signed-in student, persisted in localStorage
   (demo only; becomes API calls later). Usable from anywhere (e.g. the public booking flow
   adds requests here) through useSyncExternalStore.
   ========================================================== */
import { useMemo, useSyncExternalStore } from 'react';
import type { SessionUser } from '@/lib/auth';
import { saveStudentProfile, updateMe } from '@/lib/api/auth';
import { ApiError, type LoadFailure } from '@/lib/api/client';
import { cancelTenantAppointment, cancelTenantBooking, confirmTenantAppointment } from '@/lib/api/bookings';
import { attachTenantMaintenance, commentTenantMaintenance, createTenantMaintenance, fetchNotificationsPage, readAllNotifications, readNotification, reportPaid, cancelTenantRental } from '@/lib/api/portal';
import { PORTAL_TODAY, createApi, emptyPortal } from './api';
import { loadStudentPortal, toNotif } from './sync';
import type { DemoState, Maintenance, PortalDB, Prefs, Student } from './types';

/* ==========================================================
   Student portal store — the signed-in student's PortalDB loaded from the Laravel API
   (`lib/student/sync.ts`) and kept in memory. Mutations call the API, then reload.
   Only UI preferences (sidebar, notification toggles) are kept in localStorage.
   ========================================================== */

export interface PortalState {
  db: PortalDB; demo: DemoState; prefs: Prefs; collapsed: boolean;
  /** a load is running */
  loading: boolean;
  /** at least one load succeeded (until then `db` is an empty placeholder, not real data) */
  loaded: boolean;
  /** the last load failed completely (`/me` failed); `errorCode` is the API error code */
  error: boolean; errorCode: string | null;
  /** sections of the last successful load that could not be read */
  failures: LoadFailure[];
}

const DEFAULT_PREFS: Prefs = { rent: true, payments: true, maintenance: true, rental: true, owner: true, system: false, email: true, sms: true, showFaculty: true, shareEmail: false, sharePhone: false, twofa: true };
const PREFS_KEY = (uid: string) => `mkz_portal_prefs_${uid}`;

function initialState(u: SessionUser): PortalState {
  let saved: { prefs?: Prefs; collapsed?: boolean } = {};
  try { saved = JSON.parse(localStorage.getItem(PREFS_KEY(u.id)) ?? '{}'); } catch { /* ignore */ }
  return { db: emptyPortal(u.id, u.first, u.last, u.email, u.phone, PORTAL_TODAY), demo: 'active', prefs: { ...DEFAULT_PREFS, ...saved.prefs }, collapsed: !!saved.collapsed, loading: true, loaded: false, error: false, errorCode: null, failures: [] };
}

const cache = new Map<string, PortalState>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(u: SessionUser): PortalState {
  const hit = cache.get(u.id);
  if (hit) return hit;
  const st = initialState(u);
  cache.set(u.id, st);
  void refreshStudentPortal(u);
  return st;
}
function write(u: SessionUser, next: PortalState) {
  cache.set(u.id, next);
  try { localStorage.setItem(PREFS_KEY(u.id), JSON.stringify({ prefs: next.prefs, collapsed: next.collapsed })); } catch { /* ignore */ }
  emit();
}
function update(u: SessionUser, fn: (s: PortalState) => PortalState) { write(u, fn(read(u))); }

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

/** (Re)load the student's portal from the API. */
export function refreshStudentPortal(u: SessionUser): Promise<void> {
  const running = loading.get(u.id);
  if (running) return running;
  const p = loadStudentPortal(u)
    .then(({ db, failures }) => update(u, (s) => ({ ...s, db, loading: false, loaded: true, error: false, errorCode: null, failures })))
    .catch((e: unknown) => update(u, (s) => ({ ...s, loading: false, error: true, errorCode: e instanceof ApiError ? e.code : 'unknown_error' })))
    .finally(() => loading.delete(u.id));
  loading.set(u.id, p);
  return p;
}

/* ---------- mutations (API calls; the portal reloads afterwards) ---------- */
export function portalActions(u: SessionUser) {
  const setDb = (fn: (db: PortalDB) => PortalDB) => update(u, (s) => ({ ...s, db: fn(JSON.parse(JSON.stringify(s.db))) }));
  const reload = () => refreshStudentPortal(u);
  return {
    /** Load everything again from the API. */
    reload,
    setDemo: (demo: DemoState) => update(u, (s) => ({ ...s, demo })),
    setCollapsed: (collapsed: boolean) => update(u, (s) => ({ ...s, collapsed })),
    setPref: (k: string, v: boolean) => update(u, (s) => ({ ...s, prefs: { ...s.prefs, [k]: v } })),
    /** Cancel a booking (`b-<id>`) or viewing appointment (`v-<id>`). */
    async cancelRequest(id: string) {
      const [kind, raw] = id.split('-');
      if (kind === 'b') await cancelTenantBooking(Number(raw));
      else await cancelTenantAppointment(Number(raw));
      await reload();
    },
    /**
     * Maintenance for the active rental (`POST /tenant/maintenance-requests`). Returns the new id and how many
     * photos could not be attached (the request itself was created; the caller must tell the student).
     */
    async createMaintenance(input: Pick<Maintenance, 'title' | 'description' | 'category' | 'priority' | 'space' | 'images' | 'notes'> & { inMyRoom?: boolean }): Promise<{ id: string; failedPhotos: number }> {
      const st = read(u);
      const active = createApi(st.db, st.demo).activeRental();
      if (!active) throw new Error('No active rental');
      const space = input.space.en ? `\n\nSpace: ${input.space.en}` : '';
      const notes = input.notes.en ? `\n\nNotes: ${input.notes.en}` : '';
      // A problem in the student's own room/bed is linked to it (`room_id` / `bed_id` of the rental); other spaces stay in the text.
      const target = input.inMyRoom && active.rentable ? (active.rentable.type === 'bed' ? { bed_id: active.rentable.id } : active.rentable.type === 'room' ? { room_id: active.rentable.id } : {}) : {};
      const m = await createTenantMaintenance({ rental_id: Number(active.id), category: input.category, title: input.title.en, description: `${input.description.en}${space}${notes}`, ...target });
      // Photos picked in the form (data/blob URLs) become private attachments.
      let failedPhotos = 0;
      await Promise.all(input.images.filter((src) => /^(data:|blob:)/.test(src)).map(async (src, k) => {
        const blob = await (await fetch(src)).blob();
        await attachTenantMaintenance(m.id, new File([blob], `photo-${k + 1}.${blob.type.split('/')[1] || 'jpg'}`, { type: blob.type })).catch(() => { failedPhotos++; });
      }));
      await reload();
      return { id: String(m.id), failedPhotos };
    },
    /** Save the academic profile (`PUT /tenant/student-profile`), then reload. Rejects with the API error (422 field errors). */
    async saveAcademicProfile(body: { university_id: number | null; faculty_id: number | null; student_number: string | null; year_of_study: number | null }) {
      await saveStudentProfile(body);
      await reload();
    },
    /** Confirm a viewing the owner proposed (`v-<id>`). Rejects with the API error. */
    async confirmViewing(id: string) {
      await confirmTenantAppointment(Number(id.replace(/^v-/, '')));
      await reload();
    },
    /** Report a rent payment as paid (`POST /tenant/rent-payments/{id}/report-paid`); the owner then confirms or rejects it. Rejects with the API error. */
    async reportPayment(id: string, body: { paid_at?: string; method?: string; reference?: string }) {
      await reportPaid(Number(id), body);
      await reload();
    },
    /** Cancel an upcoming rental (`POST /tenant/rentals/{id}/cancel`, D63 reason codes). Rejects with the API error. */
    async cancelRental(id: string, reasonCode: string, note?: string) {
      await cancelTenantRental(Number(id), reasonCode, note);
      await reload();
    },
    async addFollowUp(id: string, text: string) {
      await commentTenantMaintenance(Number(id), text);
      await reload();
    },
    /** Mark one notification read (the API cannot mark as unread). On failure the portal reloads the real state. */
    setNotifRead: (id: string) => {
      setDb((db) => {
        const n = db.notifications.find((x) => x.id === id);
        if (n && !n.read) { n.read = true; if (db.notifMeta) db.notifMeta.unread = Math.max(0, db.notifMeta.unread - 1); }
        return db;
      });
      void readNotification(id).catch(() => reload());
    },
    /** `POST /notifications/read-all` (all pages). Rejects with the API error after reloading the real state. */
    async readAll() {
      setDb((db) => { db.notifications.forEach((n) => { n.read = true; }); if (db.notifMeta) db.notifMeta.unread = 0; return db; });
      try { await readAllNotifications(); } catch (e) { await reload(); throw e; }
    },
    /** Next page of `GET /notifications`, appended to the list. Rejects with the API error. */
    async loadMoreNotifications() {
      const meta = read(u).db.notifMeta;
      if (!meta || meta.page >= meta.lastPage) return;
      const { items, meta: next } = await fetchNotificationsPage(meta.page + 1);
      setDb((db) => {
        const have = new Set(db.notifications.map((n) => n.id));
        db.notifications.push(...items.filter((n) => !have.has(n.id)).map(toNotif));
        db.notifMeta = next;
        return db;
      });
    },
    /**
     * Name and phone are saved with `PATCH /me`; other profile fields have no API yet and stay local.
     * Resolves once the API accepted the change; on failure the portal is reloaded (undoing the local edit) and the API error is rethrown.
     */
    async updateProfile(patch: Partial<Student>): Promise<void> {
      setDb((db) => ({ ...db, student: { ...db.student, ...patch } }));
      if (!patch.name && patch.phone === undefined) return;
      try {
        await updateMe({ ...(patch.name ? { name: patch.name.en } : {}), ...(patch.phone !== undefined ? { phone: patch.phone || null } : {}) });
      } catch (e) {
        await reload();
        throw e;
      }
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
