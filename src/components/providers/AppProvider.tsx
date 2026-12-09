'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { makeI18n, type I18n, type Lang } from '@/lib/i18n';
import type { SessionUser } from '@/lib/auth';
import { ApiError, setApiLang } from '@/lib/api/client';
import * as authApi from '@/lib/api/auth';
import { addFavorite, fetchFavorites, removeFavorite } from '@/lib/api/listings';
import { byId } from '@/lib/data';
import { Icon, type IconName } from '@/components/Icon';

/**
 * Client-side app state: language, the signed-in user (Laravel Sanctum session, `GET /me`),
 * the student's favourites (`/tenant/favorites`), toasts and the modal. Only UI preferences
 * (the demo banner) are kept in localStorage; no credentials or tokens are stored in the browser.
 */

type ToastItem = { id: number; msg: string; icon: IconName; action?: [href: string, label: string]; out?: boolean };

interface AppState {
  i18n: I18n;
  hydrated: boolean;
  /** Signed-in person (with role) or null for guests. */
  user: SessionUser | null;
  /** `GET /me` failed for a reason other than 401 (network, 5xx): the sign-in state is unknown, not "guest" (Stage B G2). */
  sessionError: boolean;
  /** Ask `GET /me` again after a session check failure. */
  retrySession: () => void;
  /** Saved listing ids (slugs) of the signed-in student. */
  favs: Set<string>;
  /** Loading the saved list failed (`favs` is then not the real list). */
  favsError: boolean;
  /** Load the saved list again. */
  reloadFavs: () => void;
  demoBar: boolean;
  /** Sign in with email + password (`POST /login`). Throws ApiError. */
  login: (email: string, password: string, remember?: boolean) => Promise<SessionUser>;
  /** Create an account (`POST /register`, cookie session starts). Throws ApiError. */
  register: (a: authApi.RegisterInput) => Promise<SessionUser>;
  /** Re-read `GET /me` (after profile changes). 401 → signed out (null); other failures throw and keep the user. */
  refreshUser: () => Promise<SessionUser | null>;
  signOut: () => Promise<void>;
  toggleFav: (id: string) => void;
  hideDemo: () => void;
  toast: (msg: string, icon?: IconName, action?: [string, string]) => void;
  openModal: (content: ReactNode) => void;
  closeModal: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const i18n = useMemo(() => makeI18n(lang), [lang]);
  setApiLang(lang);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessionError, setSessionError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [favs, setFavs] = useState<Set<string>>(() => new Set());
  const [demoBar, setDemoBar] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [modal, setModal] = useState<ReactNode>(null);
  const toastId = useRef(0);

  // Restore the server session after mount (keeps server and first client render identical).
  useEffect(() => {
    try { setDemoBar(localStorage.getItem('mkz_demoBar') !== 'false'); } catch { /* storage blocked */ }
    authApi.me()
      .then((u) => { setUser(authApi.toSession(u)); setSessionError(false); })
      .catch((e: unknown) => { setUser(null); setSessionError(!(e instanceof ApiError && e.status === 401)); })
      .finally(() => setHydrated(true));
  }, [sessionAttempt]);

  // Favourites belong to students only.
  const [favsError, setFavsError] = useState(false);
  const [favsAttempt, setFavsAttempt] = useState(0);
  const reloadFavs = useCallback(() => setFavsAttempt((n) => n + 1), []);
  useEffect(() => {
    setFavsError(false);
    if (user?.role !== 'student') { setFavs(new Set()); return; }
    fetchFavorites().then((xs) => setFavs(new Set(xs.map((x) => x.id))), () => setFavsError(true));
  }, [user, favsAttempt]);

  const toast = useCallback<AppState['toast']>((msg, icon = 'check', action) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts, { id, msg, icon, action }]);
    setTimeout(() => setToasts((ts) => ts.map((x) => (x.id === id ? { ...x, out: true } : x))), 3200);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3520);
  }, []);

  const { t, href } = i18n;
  const toggleFav = useCallback(
    (id: string) => {
      if (!user) { toast(t('Sign in as a student to save places', 'ادخل بحساب طالب عشان تحفظ الأماكن'), 'heart', [href('/signin'), t('Sign in', 'ادخل')]); return; }
      if (user.role !== 'student') { toast(t('Saving places is for student accounts', 'الحفظ لحسابات الطلبة بس'), 'info'); return; }
      const apiId = byId(id)?.apiId;
      if (!apiId) return;
      const on = !favs.has(id);
      setFavs((prev) => { const next = new Set(prev); if (on) next.add(id); else next.delete(id); return next; });
      (on ? addFavorite(apiId) : removeFavorite(apiId)).then(
        () => toast(on ? t('Saved to your list', 'اتحفظ في قايمتك') : t('Removed from saved', 'اتشال من المحفوظات'), 'heart', on ? [href('/dashboard/saved'), t('View', 'عرض')] : undefined),
        () => {
          setFavs((prev) => { const next = new Set(prev); if (on) next.delete(id); else next.add(id); return next; });
          toast(t('Could not update saved places', 'مقدرناش نحدّث المحفوظات'), 'alert');
        },
      );
    },
    [user, favs, toast, t, href],
  );

  const closeModal = useCallback(() => setModal(null), []);

  // Escape closes the modal.
  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setModal(null);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [modal]);

  const value: AppState = {
    i18n, hydrated, user, sessionError, retrySession: () => setSessionAttempt((n) => n + 1), favs, favsError, reloadFavs, demoBar,
    login: async (email, password, remember = true) => {
      const u = authApi.toSession(await authApi.login(email.trim().toLowerCase(), password, remember));
      setUser(u); setSessionError(false);
      return u;
    },
    register: async (a) => {
      const u = authApi.toSession(await authApi.register(a));
      setUser(u);
      return u;
    },
    refreshUser: async () => {
      try { const u = authApi.toSession(await authApi.me()); setUser(u); setSessionError(false); return u; } catch (e) {
        // Only a 401 means the session is gone; any other failure keeps the known user (Stage B G2).
        if (e instanceof ApiError && e.status === 401) { setUser(null); return null; }
        throw e;
      }
    },
    signOut: async () => {
      try { await authApi.logout(); } catch { /* session already gone */ }
      setUser(null);
    },
    toggleFav,
    hideDemo: () => { setDemoBar(false); try { localStorage.setItem('mkz_demoBar', 'false'); } catch { /* ignore */ } },
    toast,
    openModal: setModal,
    closeModal,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {modal && (
        <div className="sheet is-open" id="modal">
          <div className="sheet-bg" onClick={closeModal} />
          <div className="sheet-panel modal-panel" role="dialog" aria-modal="true">{modal}</div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className={`toast${x.out ? ' out' : ''}`} role="status">
            <span className="ti"><Icon name={x.icon} /></span>
            <span>{x.msg}</span>
            {x.action && <a href={x.action[0]}>{x.action[1]}</a>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <AppProvider>');
  return v;
}

/** Shorthand for the i18n helpers in client components. */
export const useI18n = () => useApp().i18n;
