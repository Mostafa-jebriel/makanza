'use client';

/* ==========================================================
   Owner dashboard shell (design B2 owner3/src/shell.js): grouped Cedar sidebar, sticky top bar
   with breadcrumbs, property quick-search, language switch, notifications and owner menu.
   Provides the owner context (data, selectors, mutate, overlays) to every screen.
   ========================================================== */
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SessionUser } from '@/lib/auth';
import { OWNER_NOW } from '@/lib/owner/api';
import { useOwnerStore, type OwnerStore } from '@/lib/owner/store';
import { portalFormat, type PortalFormat } from '@/lib/student/format';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { useApp } from '@/components/providers/AppProvider';
import { useLangSwitch, useRoute } from '@/components/layout/Chrome';
import { RoleGate } from '@/components/dashboard/RoleGate';
import { LoadState } from '@/components/dashboard/LoadState';
import { useSignOut } from '@/components/account/useSignOut';
import { Menu, Overlay, type OverlayProps } from '@/components/portal/ui';
import '@/styles/portal.css';
import '@/styles/owner-portal.css';

interface ConfirmOpts { title: string; body: ReactNode; label: string; danger?: boolean; onOk: () => void }
export interface OwnerCtx extends OwnerStore {
  user: SessionUser;
  fmt: PortalFormat;
  /** path segments after /owner, e.g. ['properties','prop-1'] */
  segs: string[];
  /** link inside the owner dashboard: p('requests') → /en/owner/requests; p() → overview */
  p: (path?: string) => string;
  openOverlay: (o: OverlayProps) => void;
  closeOverlay: () => void;
  confirm: (o: ConfirmOpts) => void;
}
const Ctx = createContext<OwnerCtx | null>(null);
export function useOwner() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useOwner must be used inside <OwnerPortalShell>');
  return v;
}

export function OwnerPortalShell({ children }: { children: ReactNode }) {
  const { i18n, hydrated, user } = useApp();
  const route = useRoute();
  const store = useOwnerStore(hydrated && user?.role === 'owner' ? user : null);
  if (!hydrated) return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
  if (!user || user.role !== 'owner' || !store) return <RoleGate role="owner">{null}</RoleGate>;
  return <Shell store={store} user={user} i18n={i18n} route={route}>{children}</Shell>;
}

function Shell({ store, user, i18n, route, children }: { store: OwnerStore; user: SessionUser; i18n: ReturnType<typeof useApp>['i18n']; route: string; children: ReactNode }) {
  const { t, lt, num, href, isAr } = i18n;
  const { api, db, collapsed, actions } = store;
  const switchLang = useLangSwitch();
  const signOut = useSignOut();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overlay, setOverlay] = useState<OverlayProps | null>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);

  const segs = route.replace(/^\/owner\/?/, '').split('/').filter(Boolean);
  const p = useCallback((path = '') => href('/owner' + (path && path !== 'overview' ? '/' + path : '')), [href]);
  const fmt = useMemo(() => portalFormat(i18n, OWNER_NOW), [i18n]);

  useEffect(() => { setMobileOpen(false); setOverlay(null); }, [route]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const confirm = useCallback((o: ConfirmOpts) => setOverlay({
    title: o.title, size: 'sm',
    body: <p className="muted" style={{ fontSize: 15 }}>{o.body}</p>,
    foot: <>
      <button type="button" className="btn btn-ghost" onClick={() => setOverlay(null)}>{t('Cancel', 'إلغاء')}</button>
      <button type="button" className={`btn ${o.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { setOverlay(null); o.onOk(); }}>{o.label}</button>
    </>,
  }), [t]);

  const ctx: OwnerCtx = { ...store, user, fmt, segs, p, openOverlay: setOverlay, closeOverlay, confirm };

  const c = api.counts();
  type Item = [key: string, path: string, icon: IconName, label: string, badge?: keyof typeof c];
  const groups: { g?: string; items: Item[] }[] = [
    { items: [['overview', '', 'grid', t('Overview', 'نظرة عامة')], ['properties', 'properties', 'building', t('My Properties', 'عقاراتي')], ['new-property', 'properties/new', 'plus', t('Add Property', 'إضافة عقار')]] },
    { g: t('Operations', 'التشغيل'), items: [
      ['requests', 'requests', 'inbox', t('Requests', 'الطلبات'), 'requests'], ['messages', 'messages', 'chat', t('Messages', 'الرسايل')], ['tenants', 'tenants', 'users', t('Tenants', 'السكان')], ['rentals', 'rentals', 'doc', t('Rentals', 'الإيجارات')],
      ['payments', 'payments', 'wallet', t('Payments', 'المدفوعات'), 'payments'], ['maintenance', 'maintenance', 'wrench', t('Maintenance', 'الصيانة'), 'maintenance'], ['reviews', 'reviews', 'star', t('Reviews', 'التقييمات')]] },
    { g: t('Account', 'الحساب'), items: [['notifications', 'notifications', 'bell', t('Notifications', 'الإشعارات'), 'notifications'], ['support', 'support', 'help', t('Help & support', 'المساعدة والدعم')], ['profile', 'profile', 'user', t('Profile', 'الملف الشخصي')], ['settings', 'settings', 'gear', t('Settings', 'الإعدادات')]] },
  ];
  const titles: Record<string, string> = {
    overview: t('Overview', 'نظرة عامة'), properties: t('My Properties', 'عقاراتي'), 'new-property': t('Add Property', 'إضافة عقار'), requests: t('Requests', 'الطلبات'), messages: t('Messages', 'الرسايل'), support: t('Help & support', 'المساعدة والدعم'),
    tenants: t('Tenants & Occupancy', 'السكان والإشغال'), rentals: t('Rentals', 'الإيجارات'), payments: t('Payments', 'المدفوعات'), maintenance: t('Maintenance', 'الصيانة'),
    reviews: t('Reviews & Ratings', 'التقييمات'), notifications: t('Notifications', 'الإشعارات'), profile: t('Profile', 'الملف الشخصي'), settings: t('Settings', 'الإعدادات'),
  };
  // active nav key + breadcrumbs
  const key = segs[0] === 'properties' ? (segs[1] === 'new' ? 'new-property' : 'properties') : segs[0] ?? 'overview';
  const crumbs: [string, string][] = [['', t('Dashboard', 'لوحة المالك')]];
  if (segs[0] === 'properties' && segs[1] && segs[1] !== 'new') {
    crumbs.push(['properties', titles.properties]);
    crumbs.push([segs.join('/'), lt(api.prop(segs[1])?.name) || '—']);
  } else crumbs.push([segs.join('/'), titles[key] ?? key]);
  const pageTitle = crumbs[crumbs.length - 1][1];
  useEffect(() => { document.title = `${pageTitle} · ${t('Owner Dashboard', 'لوحة المالك')} · MAKANZA`; }, [pageTitle, t]);

  const logout = () => confirm({
    title: t('Log out?', 'تخرج؟'), body: t('You’ll need to sign in again to manage your properties.', 'هتحتاج تدخل تاني عشان تدير عقاراتك.'),
    label: t('Log out', 'خروج'), danger: true, onOk: signOut,
  });
  const ownerAvatar = (size: number) => (
    <span className="av" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.36), background: 'var(--cedar)', color: 'var(--linen)' }}>{db.owner.avatarInitials}</span>
  );

  return (
    <Ctx.Provider value={ctx}>
      <div className={`app portal portal-o ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}>
        <aside className="sb" aria-label={t('Owner navigation', 'تنقل المالك')}>
          <div className="sb-top">
            <Link href={p()} className="logo" aria-label="MAKANZA"><Logo variant="horizontal-reversed" height={26} /></Link>
            <Link href={p()} className="sym" aria-label="MAKANZA"><Logo variant="symbol-reversed" height={30} /></Link>
            <button type="button" className="icon-btn sb-close" onClick={() => setMobileOpen(false)} aria-label={t('Close menu', 'اقفل القايمة')}><Icon name="close" /></button>
          </div>
          <div className="sb-eyebrow">{t('Owner workspace', 'مساحة المالك')}</div>
          <nav className="sb-nav">
            {groups.map((g, gi) => (
              <div key={gi} style={{ display: 'contents' }}>
                {g.g && <div className="sb-group"><span>{g.g}</span></div>}
                {g.items.map(([k, path, icon, label, badge]) => {
                  const n = badge ? c[badge] : 0;
                  const on = key === k;
                  return (
                    <Link key={k} href={p(path)} onClick={() => setMobileOpen(false)} className={`sb-link ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined} title={label}>
                      <Icon name={icon} /><span className="lbl">{label}</span>{n > 0 && <span className="sb-cnt num">{num(n)}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sb-foot">
            <Link className="sb-link" href={href('/')} title={t('View public website', 'الموقع العام')}><Icon name="external" /><span className="lbl">{t('View public website', 'الموقع العام')}</span></Link>
            <button type="button" className="sb-link" onClick={logout} title={t('Logout', 'خروج')}><Icon name="logout" /><span className="lbl">{t('Logout', 'تسجيل الخروج')}</span></button>
          </div>
        </aside>
        <div className="sb-scrim" onClick={() => setMobileOpen(false)} />

        <div className="main">
          <header className="tb">
            <div className="tb-in">
              <button type="button" className="icon-btn tb-menu" onClick={() => setMobileOpen(true)} aria-label={t('Open menu', 'افتح القايمة')}><Icon name="menu" /></button>
              <button type="button" className="icon-btn tb-collapse" onClick={() => actions.setCollapsed(!collapsed)} aria-label={collapsed ? t('Expand sidebar', 'وسّع القايمة') : t('Collapse sidebar', 'صغّر القايمة')}><Icon name="panel" /></button>
              <nav className="crumbs-tb" aria-label={t('Breadcrumb', 'المسار')}>
                {crumbs.map(([h, l], i) => (i === crumbs.length - 1
                  ? <b key={i}>{l}</b>
                  : <span key={i} style={{ display: 'contents' }}><Link href={p(h)}>{l}</Link><Icon name="chevR" /></span>))}
              </nav>
              <span className="tb-title">{pageTitle}</span>
              <PropertySearch store={store} p={p} />
              <div className="tb-actions">
                <button type="button" className="lang-btn" onClick={switchLang} aria-label={t('Switch language', 'تغيير اللغة')}>
                  <Icon name="globe" size="sm" /><span className={isAr ? '' : 'ar'} lang={isAr ? 'en' : 'ar'}>{isAr ? 'EN' : 'عربي'}</span>
                </button>
                <Link href={p('notifications')} className="icon-btn" style={{ position: 'relative' }} aria-label={t('Notifications', 'الإشعارات')}>
                  <Icon name="bell" />{c.notifications > 0 && <span className="tb-dot num">{num(c.notifications)}</span>}
                </Link>
                <Menu label={t('Owner menu', 'قايمة المالك')} triggerClass="row tb-me" trigger={ownerAvatar(36)}>
                  {(close) => (
                    <>
                      <div style={{ padding: '8px 10px 10px' }}><b style={{ display: 'block', color: 'var(--cedar)' }}>{lt(db.owner.name)}</b><small className="muted-s">{db.owner.email}</small></div>
                      <hr />
                      <Link href={p('profile')} role="menuitem" onClick={close}><Icon name="user" />{t('Profile', 'الملف الشخصي')}</Link>
                      <Link href={p('settings')} role="menuitem" onClick={close}><Icon name="gear" />{t('Settings', 'الإعدادات')}</Link>
                      <Link href={p('properties/new')} role="menuitem" onClick={close}><Icon name="plus" />{t('Add property', 'إضافة عقار')}</Link>
                      <hr />
                      <button type="button" className="danger" role="menuitem" onClick={() => { close(); logout(); }}><Icon name="logout" />{t('Logout', 'تسجيل الخروج')}</button>
                    </>
                  )}
                </Menu>
              </div>
            </div>
          </header>
          <div className="page" id="page"><LoadState loading={store.loading} loaded={store.loaded} error={store.error} errorCode={store.errorCode} failures={store.failures} onRetry={() => void actions.reload()}>{children}</LoadState></div>
        </div>
        {overlay && <Overlay {...overlay} onClose={closeOverlay} />}
      </div>
    </Ctx.Provider>
  );

}

/** Top-bar quick search over the owner's properties (design tbSearch). */
function PropertySearch({ store, p }: { store: OwnerStore; p: (path?: string) => string }) {
  const { t, lt } = useApp().i18n;
  const { db, api } = store;
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const s = q.trim().toLowerCase();
  const res = s.length > 1 ? db.properties.filter((x) => (x.name.en + x.name.ar).toLowerCase().includes(s)).slice(0, 5) : [];
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setQ(''); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  return (
    <div className="tb-search" ref={box}>
      <Icon name="search" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQ('')}
        placeholder={t('Search your properties…', 'ابحث في عقاراتك…')} aria-label={t('Search properties', 'ابحث في العقارات')} autoComplete="off" />
      {s.length > 1 && (
        <div className="tb-results" role="listbox">
          {res.length ? res.map((x) => (
            <Link key={x.id} href={p('properties/' + x.id)} onClick={() => setQ('')} role="option" aria-selected={false}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={api.cover(x)} alt="" />{lt(x.name)}
            </Link>
          )) : <p className="muted-s" style={{ padding: 10 }}>{t('No matching properties', 'مفيش عقارات مطابقة')}</p>}
        </div>
      )}
    </div>
  );
}
