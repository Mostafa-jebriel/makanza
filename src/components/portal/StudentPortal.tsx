'use client';

/* ==========================================================
   Student portal shell (design B2 shell.js): Cedar sidebar with profile summary and
   outstanding-rent shortcut, sticky top bar with breadcrumbs, language switch,
   notifications and account menu. Provides the portal context to every screen.
   ========================================================== */
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { UNIVERSITY } from '@/lib/portal/labels';
import { useStudentPortal, type StudentPortal } from '@/lib/student/store';
import { portalFormat, type PortalFormat } from '@/lib/student/format';
import type { DemoState } from '@/lib/student/types';
import type { SessionUser } from '@/lib/auth';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { useApp } from '@/components/providers/AppProvider';
import { useLangSwitch, useRoute } from '@/components/layout/Chrome';
import { RoleGate } from '@/components/dashboard/RoleGate';
import { LoadState } from '@/components/dashboard/LoadState';
import { useSignOut } from '@/components/account/useSignOut';
import { Avatar, Menu, Overlay, type OverlayProps } from './ui';
import '@/styles/portal.css';

/* ---------- context ---------- */
interface ConfirmOpts { title: string; body: ReactNode; label: string; danger?: boolean; onOk: () => void }
export interface PortalCtx extends StudentPortal {
  user: SessionUser;
  fmt: PortalFormat;
  /** current portal path segments after /dashboard, e.g. ['payments','pay-3003'] */
  segs: string[];
  /** link inside the portal: p('payments') → /en/dashboard/payments */
  p: (path?: string) => string;
  openOverlay: (o: OverlayProps) => void;
  closeOverlay: () => void;
  confirm: (o: ConfirmOpts) => void;
}
const Ctx = createContext<PortalCtx | null>(null);
export function usePortal() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePortal must be used inside <StudentPortalShell>');
  return v;
}

const DEMO_STATES: Record<DemoState, [string, string]> = { active: ['Active rental', 'إيجار حالي'], previous: ['Previous rentals only', 'إيجارات سابقة بس'], none: ['No rentals yet', 'مفيش إيجارات'] };
/** QA switch for the three rental cases — development builds only. */
// The portal now shows live API data, so the demo-state switch is off.
const SHOW_DEMO_SWITCH = false;

export function StudentPortalShell({ children }: { children: ReactNode }) {
  const { i18n, hydrated, user } = useApp();
  const route = useRoute();
  const portal = useStudentPortal(hydrated && user?.role === 'student' ? user : null);

  if (!hydrated) return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
  // Guests can still see their saved list (favourites are local) with the normal site chrome.
  if (!user && route === '/dashboard/saved') return <div className="container" style={{ paddingBlock: '32px 96px' }}>{children}</div>;
  if (!user || user.role !== 'student' || !portal) return <RoleGate role="student">{null}</RoleGate>;
  return <Shell portal={portal} user={user} i18n={i18n} route={route}>{children}</Shell>;
}

function Shell({ portal, user, i18n, route, children }: { portal: StudentPortal; user: SessionUser; i18n: ReturnType<typeof useApp>['i18n']; route: string; children: ReactNode }) {
  const { t, lt, num, money, href, isAr } = i18n;
  const { api, db, demo, collapsed, actions } = portal;
  const { toast, favs } = useApp();
  const switchLang = useLangSwitch();
  const signOut = useSignOut();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overlay, setOverlay] = useState<OverlayProps | null>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);

  const segs = route.replace(/^\/dashboard\/?/, '').split('/').filter(Boolean);
  const base = segs[0] ?? 'overview';
  const p = useCallback((path = '') => href('/dashboard' + (path && path !== 'overview' ? '/' + path : '')), [href]);

  useEffect(() => { setMobileOpen(false); setOverlay(null); }, [route]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const fmt = useMemo(() => portalFormat(i18n), [i18n]);
  const confirm = useCallback((o: ConfirmOpts) => setOverlay({
    title: o.title, size: 'sm',
    body: <p className="muted" style={{ fontSize: 15 }}>{o.body}</p>,
    foot: <>
      <button type="button" className="btn btn-ghost" onClick={() => setOverlay(null)}>{i18n.t('Cancel', 'إلغاء')}</button>
      <button type="button" className={`btn ${o.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { setOverlay(null); o.onOk(); }}>{o.label}</button>
    </>,
  }), [i18n]);

  const ctx: PortalCtx = { ...portal, user, fmt, segs, p, openOverlay: setOverlay, closeOverlay, confirm };

  const active = api.activeRental();
  const fin = active ? api.finance(active.id) : null;
  const counts: Record<string, number> = {
    notifications: api.unreadCount(),
    maintenance: api.maintenance().filter((m) => m.status === 'new').length,
    requests: api.requests().filter((r) => r.status === 'new').length,
    saved: favs.size,
  };
  const nav: [string, IconName, string, boolean?][] = [
    ['overview', 'grid', t('Overview', 'نظرة عامة')],
    ['accommodation', 'home', t('My Accommodation', 'سكني'), true],
    ['roommates', 'users', t('Roommates', 'زمايلي في السكن'), true],
    ['payments', 'wallet', t('My Rent & Payments', 'الإيجار والمدفوعات')],
    ['rental-history', 'doc', t('My Rental History', 'سجل الإيجارات')],
    ['requests', 'inbox', t('My Requests', 'طلباتي')],
    ['messages', 'chat', t('Messages', 'الرسايل')],
    ['saved', 'heart', t('Saved places', 'الأماكن المحفوظة')],
    ['maintenance', 'wrench', t('Maintenance', 'الصيانة')],
    ['notifications', 'bell', t('Notifications', 'الإشعارات')],
    ['support', 'help', t('Help & support', 'المساعدة والدعم')],
    ['profile', 'user', t('My Profile', 'ملفي')],
    ['settings', 'gear', t('Settings', 'الإعدادات')],
  ];
  const titles = Object.fromEntries(nav.map(([k, , l]) => [k, l])) as Record<string, string>;
  const name = lt(db.student.name);

  // breadcrumbs
  const crumbs: [string, string][] = [['overview', t('Student portal', 'بوابة الطالب')]];
  if (base !== 'overview') crumbs.push([base, titles[base] ?? base]);
  if (segs[1]) {
    const sub = segs[1];
    const label = sub === 'new' ? t('New request', 'طلب جديد')
      : base === 'payments' ? api.payment(sub)?.ref ?? sub
      : base === 'rental-history' ? lt(api.property(api.rental(sub)?.propertyId)?.name) || sub
      : sub.toUpperCase();
    crumbs.push([segs.join('/'), label]);
  }
  if (crumbs.length === 1) crumbs.push(['overview', titles.overview]);
  const pageTitle = crumbs[crumbs.length - 1][1];

  useEffect(() => { document.title = `${pageTitle} · ${t('Student portal', 'بوابة الطالب')} · MAKANZA`; }, [pageTitle, t]);

  const logout = () => confirm({
    title: t('Log out?', 'تخرج؟'), body: t('You’ll need to sign in again to see your portal.', 'هتحتاج تدخل تاني عشان تشوف البوابة.'),
    label: t('Log out', 'خروج'), danger: true, onOk: signOut,
  });

  return (
    <Ctx.Provider value={ctx}>
      <div className={`app portal portal-s ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}>
        <aside className="sb" aria-label={t('Student navigation', 'تنقل الطالب')}>
          <div className="sb-top">
            <Link href={p()} className="logo" aria-label="MAKANZA"><Logo variant="horizontal-reversed" height={26} /></Link>
            <Link href={p()} className="sym" aria-label="MAKANZA"><Logo variant="symbol-reversed" height={30} /></Link>
            <button type="button" className="icon-btn sb-close" onClick={() => setMobileOpen(false)} aria-label={t('Close menu', 'اقفل القايمة')}><Icon name="close" /></button>
          </div>
          <Link href={p('profile')} className="sb-me" title={name}>
            <Avatar initials={db.student.initials} size={44} photo={db.student.photo} />
            <span className="sb-me-t">
              <b>{name}</b><small>{db.student.profile?.universityName || lt(UNIVERSITY[db.student.university])}</small>
              <i className={`sb-st ${active ? 'on' : ''}`}>{active ? t('Active rental', 'إيجار حالي') : t('No active rental', 'مفيش إيجار حالي')}</i>
            </span>
          </Link>
          {fin && fin.outstanding > 0 && (
            <Link href={p('payments')} className="sb-due">
              <span><Icon name="alert" size="sm" /></span>
              <span className="lbl">{t('Outstanding', 'عليك')} <b className="num">{money(fin.outstanding)}</b></span>
            </Link>
          )}
          <nav className="sb-nav">
            {nav.map(([key, icon, label, needsRental]) => {
              const n = counts[key] || 0;
              const off = needsRental && !active;
              const on = base === key;
              return (
                <Link key={key} href={p(key)} onClick={() => setMobileOpen(false)} className={`sb-link ${on ? 'is-on' : ''} ${off ? 'is-off' : ''}`} aria-current={on ? 'page' : undefined}
                  title={label + (off ? ' — ' + t('needs an active rental', 'محتاج إيجار حالي') : '')}>
                  <Icon name={icon} /><span className="lbl">{label}</span>
                  {off && <Icon name="lock" size="xs" className="sb-lock" />}
                  {n > 0 && <span className="sb-cnt num">{num(n)}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="sb-foot">
            <Link className="sb-link" href={href('/')} title={t('MAKANZA website', 'موقع مكانزا')}><Icon name="external" /><span className="lbl">{t('MAKANZA website', 'موقع مكانزا')}</span></Link>
            <button type="button" className="sb-link" onClick={logout} title={t('Logout', 'خروج')}><Icon name="logout" /><span className="lbl">{t('Logout', 'تسجيل الخروج')}</span></button>
          </div>
        </aside>
        <div className="sb-scrim" onClick={() => setMobileOpen(false)} />

        <div className="main">
          <header className="tb">
            <div className="tb-in">
              <button type="button" className="icon-btn tb-menu" onClick={() => setMobileOpen(true)} aria-label={t('Open menu', 'افتح القايمة')}><Icon name="menu" /></button>
              <button type="button" className="icon-btn tb-collapse" onClick={() => actions.setCollapsed(!collapsed)} aria-label={collapsed ? t('Expand sidebar', 'وسّع القايمة') : t('Collapse sidebar', 'صغّر القايمة')}><Icon name="panel" /></button>
              <div className="tb-head">
                <nav className="crumbs-tb" aria-label={t('Breadcrumb', 'المسار')}>
                  {crumbs.map(([h, l], i) => (i === crumbs.length - 1
                    ? <b key={i}>{l}</b>
                    : <span key={i} style={{ display: 'contents' }}><Link href={p(h)}>{l}</Link><Icon name="chevR" /></span>))}
                </nav>
              </div>
              <span className="tb-title">{pageTitle}</span>
              <div className="tb-actions" style={{ marginInlineStart: 'auto' }}>
                <button type="button" className="lang-btn" onClick={switchLang} aria-label={t('Switch language', 'تغيير اللغة')}>
                  <Icon name="globe" size="sm" /><span className={isAr ? '' : 'ar'} lang={isAr ? 'en' : 'ar'}>{isAr ? 'EN' : 'عربي'}</span>
                </button>
                <Link href={p('notifications')} className="icon-btn" style={{ position: 'relative' }} aria-label={t('Notifications', 'الإشعارات')}>
                  <Icon name="bell" />{counts.notifications > 0 && <span className="tb-dot num">{num(counts.notifications)}</span>}
                </Link>
                <Menu label={t('Student menu', 'قايمة الطالب')} triggerClass="row tb-me" trigger={<Avatar initials={db.student.initials} size={36} photo={db.student.photo} />}>
                  {(close) => (
                    <>
                      <div style={{ padding: '8px 10px 10px' }}><b style={{ display: 'block', color: 'var(--cedar)' }}>{name}</b><small className="muted-s">{db.student.email}</small></div>
                      <hr />
                      <Link href={p('profile')} role="menuitem" onClick={close}><Icon name="user" />{t('My profile', 'ملفي')}</Link>
                      <Link href={p('settings')} role="menuitem" onClick={close}><Icon name="gear" />{t('Settings', 'الإعدادات')}</Link>
                      <Link href={p('notifications')} role="menuitem" onClick={close}><Icon name="bell" />{t('Notifications', 'الإشعارات')}</Link>
                      <hr />
                      <button type="button" className="danger" role="menuitem" onClick={() => { close(); logout(); }}><Icon name="logout" />{t('Logout', 'تسجيل الخروج')}</button>
                    </>
                  )}
                </Menu>
              </div>
            </div>
          </header>
          <div className="page" id="page"><LoadState loading={portal.loading} loaded={portal.loaded} error={portal.error} errorCode={portal.errorCode} failures={portal.failures} onRetry={() => void actions.reload()}>{children}</LoadState></div>
        </div>

        {SHOW_DEMO_SWITCH && (
          <div className="demo-sw" role="group" aria-label={t('Demo rental state', 'حالة العرض التجريبي')}>
            <span><Icon name="layers" size="xs" />{t('Demo state', 'حالة العرض')}</span>
            {(Object.keys(DEMO_STATES) as DemoState[]).map((k) => (
              <button key={k} type="button" className={demo === k ? 'is-on' : ''} aria-pressed={demo === k}
                onClick={() => { actions.setDemo(k); toast(t('Demo state: ', 'حالة العرض: ') + t(...DEMO_STATES[k]), 'layers'); }}>
                {t(...DEMO_STATES[k])}
              </button>
            ))}
          </div>
        )}
        {overlay && <Overlay {...overlay} onClose={closeOverlay} />}
      </div>
    </Ctx.Provider>
  );
}
