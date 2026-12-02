'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NOTIFS_SEED, REQUESTS_SEED, type Notif, type RentalRequest } from '@/lib/data';
import { makeI18n, type I18n, type Lang } from '@/lib/i18n';
import { DEMO_STUDENT, accountExists, authenticate, normalizeEmail, normalizePhone, toSession, type Account, type SessionUser } from '@/lib/auth';
import { Icon, type IconName } from '@/components/Icon';

/**
 * Client-side app state for the demo: favourites, signed-in demo user, requests and notifications.
 * Persisted in localStorage (same `mkz_` keys as the prototype). There is no backend yet — every
 * mutation goes through this provider, so swapping it for API calls later is a contained change.
 */

type ToastItem = { id: number; msg: string; icon: IconName; action?: [href: string, label: string]; out?: boolean };

interface AppState {
  i18n: I18n;
  hydrated: boolean;
  /** Signed-in person (with role) or null for guests. */
  user: SessionUser | null;
  /** Accounts created through sign-up (demo: stored in this browser). */
  accounts: Account[];
  favs: Set<string>;
  requests: RentalRequest[];
  notifs: Notif[];
  demoBar: boolean;
  /** Sign in as the given session (default: the demo student). */
  signIn: (u?: SessionUser) => void;
  /** Check email/phone + password against demo and registered accounts. */
  login: (by: 'email' | 'phone', id: string, password: string) => SessionUser | null;
  /** Create an account and sign in. Returns the duplicate field on conflict. */
  register: (a: Omit<Account, 'id'>) => { ok: true; user: SessionUser } | { ok: false; taken: 'email' | 'phone' };
  signOut: () => void;
  toggleFav: (id: string) => void;
  addRequest: (r: RentalRequest, n: Notif) => void;
  cancelRequest: (id: string) => void;
  markRead: (id: number) => void;
  markAllRead: () => void;
  hideDemo: () => void;
  toast: (msg: string, icon?: IconName, action?: [string, string]) => void;
  openModal: (content: ReactNode) => void;
  closeModal: () => void;
}

const Ctx = createContext<AppState | null>(null);

const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem('mkz_' + k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem('mkz_' + k, JSON.stringify(v));
    } catch {
      /* storage unavailable (private mode) — state stays in memory */
    }
  },
};

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function AppProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const i18n = useMemo(() => makeI18n(lang), [lang]);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [favs, setFavs] = useState<Set<string>>(() => new Set(['p4', 'p5', 'p7']));
  const [requests, setRequests] = useState<RentalRequest[]>(() => clone(REQUESTS_SEED));
  const [notifs, setNotifs] = useState<Notif[]>(() => clone(NOTIFS_SEED));
  const [demoBar, setDemoBar] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [modal, setModal] = useState<ReactNode>(null);
  const toastId = useRef(0);

  // Load persisted state after mount (keeps server and first client render identical).
  useEffect(() => {
    const saved = store.get<SessionUser | boolean | null>('user', null);
    // older prototype builds stored `true` — treat that as the demo student
    setUser(saved === true ? DEMO_STUDENT : saved && typeof saved === 'object' ? saved : null);
    setAccounts(store.get<Account[]>('accounts', []));
    setFavs(new Set(store.get<string[]>('favs', ['p4', 'p5', 'p7'])));
    setRequests(store.get('requests', null) ?? clone(REQUESTS_SEED));
    setNotifs(store.get('notifs', null) ?? clone(NOTIFS_SEED));
    setDemoBar(store.get('demoBar', true));
    setHydrated(true);
  }, []);

  useEffect(() => { if (hydrated) store.set('user', user); }, [user, hydrated]);
  useEffect(() => { if (hydrated) store.set('accounts', accounts); }, [accounts, hydrated]);
  useEffect(() => { if (hydrated) store.set('favs', [...favs]); }, [favs, hydrated]);
  useEffect(() => { if (hydrated) store.set('requests', requests); }, [requests, hydrated]);
  useEffect(() => { if (hydrated) store.set('notifs', notifs); }, [notifs, hydrated]);

  const toast = useCallback<AppState['toast']>((msg, icon = 'check', action) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts, { id, msg, icon, action }]);
    setTimeout(() => setToasts((ts) => ts.map((x) => (x.id === id ? { ...x, out: true } : x))), 3200);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3520);
  }, []);

  const { t, href } = i18n;
  const toggleFav = useCallback(
    (id: string) => {
      setFavs((prev) => {
        const next = new Set(prev);
        const on = !next.has(id);
        if (on) next.add(id);
        else next.delete(id);
        toast(on ? t('Saved to your list', 'اتحفظ في قايمتك') : t('Removed from saved', 'اتشال من المحفوظات'), 'heart', on ? [href('/dashboard/saved'), t('View', 'عرض')] : undefined);
        return next;
      });
    },
    [toast, t, href],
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
    i18n, hydrated, user, accounts, favs, requests, notifs, demoBar,
    signIn: (u = DEMO_STUDENT) => setUser(u),
    signOut: () => setUser(null),
    login: (by, id, password) => {
      const a = authenticate(by, id, password, accounts);
      if (!a) return null;
      const u = toSession(a);
      setUser(u);
      return u;
    },
    register: (a) => {
      const taken = accountExists(a.email, a.phone, accounts);
      if (taken) return { ok: false, taken };
      const acc: Account = { ...a, id: `u-${Date.now()}`, email: normalizeEmail(a.email), phone: normalizePhone(a.phone) };
      setAccounts((xs) => [...xs, acc]);
      const u = toSession(acc);
      setUser(u);
      return { ok: true, user: u };
    },
    toggleFav,
    addRequest: (r, n) => { setRequests((rs) => [r, ...rs]); setNotifs((ns) => [n, ...ns]); },
    cancelRequest: (id) => setRequests((rs) => rs.filter((r) => r.id !== id)),
    markRead: (id) => setNotifs((ns) => ns.map((n) => (n.id === id ? { ...n, unread: false } : n))),
    markAllRead: () => setNotifs((ns) => ns.map((n) => ({ ...n, unread: false }))),
    hideDemo: () => { setDemoBar(false); store.set('demoBar', false); },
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
