'use client';

/* ==========================================================
   Founder / Super Admin console shell (design admin/src/a-shell.js): grouped sidebar with
   role locks and counts, header with breadcrumbs, global search (Ctrl/⌘ K), quick actions,
   inbox, "preview console as role", and the no-access state. Provides useAdmin().
   ========================================================== */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SessionUser } from '@/lib/auth';
import { AREA } from '@/lib/portal/labels';
import { ROLES, UNIVERSITY, pimg } from '@/lib/admin/data';
import { TODAY } from '@/lib/admin/dates';
import { rangeOf } from '@/lib/admin/api';
import type { AdminRole, AdminSection, DateRange } from '@/lib/admin/types';
import { useAdminStore, type AdminStore } from '@/lib/admin/store';
import { portalFormat, type PortalFormat } from '@/lib/student/format';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { useApp } from '@/components/providers/AppProvider';
import { useLangSwitch, useRoute } from '@/components/layout/Chrome';
import { RoleGate } from '@/components/dashboard/RoleGate';
import { useSignOut } from '@/components/account/useSignOut';
import { Avatar, EmptyState, Menu, Overlay, type OverlayProps } from '@/components/portal/ui';
import '@/styles/portal.css';
import '@/styles/admin-portal.css';

export const ADMIN_NOW = new Date('2026-11-28T11:30:00');

interface ConfirmOpts { title: string; body: ReactNode; label: string; danger?: boolean; onOk: () => void }
export interface AdminCtx extends AdminStore {
  user: SessionUser;
  /** the signed-in founder record (design ME = DB.admins[0]) */
  me: AdminStore['db']['admins'][number];
  fmt: PortalFormat;
  /** path segments after /admin, e.g. ['owners','own-3'] */
  segs: string[];
  /** link inside the console: p('owners/own-3') → /en/admin/owners/own-3; p() → overview */
  p: (path?: string) => string;
  /** may the previewed role open this section? (Founder: always) */
  can: (section: AdminSection | string) => boolean;
  canFinance: () => boolean;
  /** current period range from the console period bar */
  range: DateRange;
  openOverlay: (o: OverlayProps) => void;
  closeOverlay: () => void;
  confirm: (o: ConfirmOpts) => void;
  toastMsg: (msg: string, icon?: IconName) => void;
}
const Ctx = createContext<AdminCtx | null>(null);
export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin must be used inside <AdminPortalShell>');
  return v;
}

type NavItem = [key: AdminSection, icon: IconName, label: string];
function useGroups() {
  const { t } = useApp().i18n;
  return [
    ['command', t('Command', 'القيادة'), [['overview', 'grid', t('Overview', 'نظرة عامة')], ['analytics', 'chart', t('Analytics & Reports', 'التحليلات والتقارير')]]],
    ['ops', t('Operations', 'العمليات'), [['users', 'users', t('Users', 'المستخدمين')], ['owners', 'key', t('Owners', 'الملاك')], ['students', 'cap', t('Students', 'الطلاب')], ['properties', 'building', t('Properties', 'العقارات')], ['requests', 'inbox', t('Requests & Bookings', 'الطلبات والحجوزات')], ['rentals', 'doc', t('Rentals', 'الإيجارات')], ['maintenance', 'wrench', t('Maintenance', 'الصيانة')], ['reviews', 'star', t('Reviews & Ratings', 'التقييمات')], ['reports', 'flag', t('Abuse Reports', 'البلاغات')], ['complaints', 'lifebuoy', t('Complaints & Support', 'الشكاوى والدعم')]]],
    ['finance', t('Finance', 'الماليات'), [['payments', 'wallet', t('Payments & Transactions', 'المدفوعات والمعاملات')], ['revenue', 'coins', t('Revenue & Commissions', 'الإيرادات والعمولات')]]],
    ['engage', t('Engagement', 'التواصل'), [['notifications', 'bell', t('Notifications Center', 'مركز الإشعارات')], ['content', 'fileText', t('Content', 'المحتوى')], ['marketing', 'megaphone', t('Marketing & Promotions', 'التسويق والعروض')]]],
    ['system', t('System', 'النظام'), [['locations', 'pin', t('Locations & Universities', 'المناطق والجامعات')], ['admins', 'shield', t('Admins & Permissions', 'الأدمنز والصلاحيات')], ['logs', 'activity', t('Activity Logs', 'سجل النشاط')], ['files', 'archive', t('Files', 'الملفات')], ['settings', 'gear', t('System Settings', 'إعدادات النظام')]]],
  ] as [string, string, NavItem[]][];
}

export function AdminPortalShell({ children }: { children: ReactNode }) {
  const { hydrated, user } = useApp();
  const store = useAdminStore(hydrated && user?.role === 'admin' ? user : null);
  if (!hydrated) return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
  if (!user || user.role !== 'admin' || !store) return <RoleGate role="admin">{null}</RoleGate>;
  return <Shell store={store} user={user}>{children}</Shell>;
}

function Shell({ store, user, children }: { store: AdminStore; user: SessionUser; children: ReactNode }) {
  const { i18n, toast } = useApp();
  const { t, lt, num, href, isAr } = i18n;
  const { db, ui, api, actions } = store;
  const route = useRoute();
  const router = useRouter();
  const switchLang = useLangSwitch();
  const signOut = useSignOut();
  const groups = useGroups();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overlay, setOverlay] = useState<OverlayProps | null>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);
  const searchRef = useRef<HTMLInputElement>(null);

  const segs = route.replace(/^\/admin\/?/, '').split('/').filter(Boolean);
  const base = (segs[0] ?? 'overview') as AdminSection;
  const p = useCallback((path = '') => href('/admin' + (path && path !== 'overview' ? '/' + path : '')), [href]);
  const fmt = useMemo(() => portalFormat(i18n, ADMIN_NOW), [i18n]);
  const me = db.admins[0];
  const can = useCallback((sec: AdminSection | string) => api.can(sec, ui.role), [api, ui.role]);
  const range = useMemo(() => rangeOf(ui.period, ui.custom), [ui.period, ui.custom]);

  useEffect(() => { setMobileOpen(false); setOverlay(null); }, [route]);
  // Ctrl/⌘ K focuses the global search; Escape closes the mobile drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'Escape') setMobileOpen(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const confirm = useCallback((o: ConfirmOpts) => setOverlay({
    title: o.title, size: 'sm',
    body: <p className="muted" style={{ fontSize: 15 }}>{o.body}</p>,
    foot: <>
      <button type="button" className="btn btn-ghost" onClick={() => setOverlay(null)}>{t('Cancel', 'إلغاء')}</button>
      <button type="button" className={`btn ${o.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { setOverlay(null); o.onOk(); }}>{o.label}</button>
    </>,
  }), [t]);

  const ctx: AdminCtx = {
    ...store, user, me, fmt, segs, p, can, canFinance: () => can('revenue'), range,
    openOverlay: setOverlay, closeOverlay, confirm, toastMsg: (m, ic = 'check') => toast(m, ic),
  };

  const c = api.counts() as Record<string, number>;
  const flat = groups.flatMap(([, , items]) => items);
  const titleOf = (k: string) => flat.find((n) => n[0] === k)?.[2] ?? t('Overview', 'نظرة عامة');
  const crumbs: [string, string][] = [['', t('Console', 'اللوحة')], [base, titleOf(base)]];
  if (segs[1]) {
    const ent = api.anyUser(segs[1]) ?? api.prop(segs[1]);
    crumbs.push([segs.join('/'), ent ? lt(ent.name) : segs[1]]);
  }
  const pageTitle = crumbs[crumbs.length - 1][1];
  useEffect(() => { document.title = `${pageTitle} · ${t('Founder console', 'لوحة المؤسس')} · MAKANZA`; }, [pageTitle, t]);

  const unread = db.inbox.filter((x) => !x.read).length;
  const logout = () => confirm({
    title: t('Log out of the console?', 'تخرج من اللوحة؟'), body: t('You’ll need to sign in again to open the console.', 'هتحتاج تدخل تاني عشان تفتح اللوحة.'),
    label: t('Log out', 'خروج'), danger: true, onOk: signOut,
  });
  const viewAs = (r: AdminRole) => {
    actions.setUI({ role: r });
    toast(r === 'founder' ? t('Back to the full Founder view', 'رجعت لعرض المؤسس الكامل') : t(`Previewing as ${ROLES[r].label.en}`, `بتعاين بدور ${ROLES[r].label.ar}`), 'eye');
  };
  const quick: [IconName, string, string][] = [
    ['building', t('Review pending properties', 'راجع العقارات المستنية'), 'properties?tab=pending'],
    ['userCheck', t('Verify owner applications', 'وثّق طلبات الملاك'), 'owners?tab=pending'],
    ['lifebuoy', t('Open unresolved support cases', 'افتح حالات الدعم المفتوحة'), 'complaints?tab=unresolved'],
    ['coins', t('Follow up overdue commissions', 'تابع العمولات المتأخرة'), 'revenue?tab=overdue'],
    ['bell', t('Compose notification', 'اكتب إشعار'), 'notifications?compose=1'],
    ['shield', t('Invite an admin', 'ضيف أدمن'), 'admins?invite=1'],
  ];
  const can0 = can(base);

  return (
    <Ctx.Provider value={ctx}>
      <div className={`app aapp portal portal-a ${ui.collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}>
        <aside className="sb asb" aria-label={t('Founder console navigation', 'تنقل لوحة المؤسس')}>
          <div className="sb-top">
            <Link href={p()} className="logo" aria-label="MAKANZA"><Logo variant="horizontal-reversed" height={26} /></Link>
            <Link href={p()} className="sym" aria-label="MAKANZA"><Logo variant="symbol-reversed" height={30} /></Link>
            <button type="button" className="icon-btn sb-close" onClick={() => setMobileOpen(false)} aria-label={t('Close menu', 'اقفل القايمة')}><Icon name="close" /></button>
          </div>
          <div className="sb-eyebrow">{t('Founder console', 'لوحة المؤسس')}</div>
          <nav className="sb-nav">
            {groups.map(([g, gl, items]) => (
              <div key={g} style={{ display: 'contents' }}>
                <div className={`sb-group sbg-${g}`}><span>{gl}</span></div>
                {items.map(([key, icon, label]) => {
                  const n = c[key] || 0, ok = can(key), on = base === key;
                  return (
                    <Link key={key} href={p(key)} onClick={() => setMobileOpen(false)} className={`sb-link ${on ? 'is-on' : ''} ${ok ? '' : 'is-off'}`} aria-current={on ? 'page' : undefined}
                      title={label + (ok ? '' : ' — ' + t('no access for this role', 'مفيش صلاحية للدور ده'))}>
                      <Icon name={icon} /><span className="lbl">{label}</span>
                      {!ok ? <Icon name="lock" size="xs" className="sb-lock" /> : n > 0 && <span className="sb-cnt num">{num(n)}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sb-foot">
            <div className="sb-role" title={t('Signed in as', 'داخل بـ')}>
              <Avatar initials={me.initials} size={34} i={0} />
              <span className="lbl"><b>{lt(me.name)}</b><small>{lt(ROLES.founder.label)}</small></span>
            </div>
          </div>
        </aside>
        <div className="sb-scrim" onClick={() => setMobileOpen(false)} />

        <div className="main">
          <header className="tb atb">
            <div className="tb-in">
              <button type="button" className="icon-btn tb-menu" onClick={() => setMobileOpen(true)} aria-label={t('Open menu', 'افتح القايمة')}><Icon name="menu" /></button>
              <button type="button" className="icon-btn tb-collapse" onClick={() => actions.setUI({ collapsed: !ui.collapsed })} aria-label={ui.collapsed ? t('Expand sidebar', 'وسّع القايمة') : t('Collapse sidebar', 'صغّر القايمة')}><Icon name="panel" /></button>
              <div className="tb-head">
                <nav className="crumbs-tb" aria-label={t('Breadcrumb', 'المسار')}>
                  {crumbs.map(([h, l], i) => (i === crumbs.length - 1
                    ? <b key={i}>{l}</b>
                    : <span key={i} style={{ display: 'contents' }}><Link href={p(h)}>{l}</Link><Icon name="chevR" /></span>))}
                </nav>
                <small className="tb-date"><Icon name="calendar" size="xs" />{fmt.fdate(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</small>
              </div>
              <span className="tb-title">{pageTitle}</span>
              <GlobalSearch inputRef={searchRef} />
              <div className="tb-actions">
                <button type="button" className="icon-btn tb-sbtn" onClick={() => searchRef.current?.focus()} aria-label={t('Search', 'بحث')}><Icon name="search" /></button>
                <Menu label={t('Quick actions', 'إجراءات سريعة')} triggerClass="btn btn-primary btn-sm qa-btn" trigger={<><Icon name="zap" size="sm" /><span>{t('Quick actions', 'إجراءات سريعة')}</span></>}>
                  {(close) => quick.map(([ic, l, to]) => (
                    <button key={to} type="button" role="menuitem" onClick={() => { close(); router.push(p(to)); }}><Icon name={ic} />{l}</button>
                  ))}
                </Menu>
                <button type="button" className="lang-btn" onClick={switchLang} aria-label={t('Switch language', 'تغيير اللغة')}>
                  <Icon name="globe" size="sm" /><span className={isAr ? '' : 'ar'} lang={isAr ? 'en' : 'ar'}>{isAr ? 'EN' : 'عربي'}</span>
                </button>
                <Menu label={t('Notifications', 'الإشعارات')} trigger={<span style={{ position: 'relative', display: 'grid' }}><Icon name="bell" />{unread > 0 && <span className="tb-dot num">{num(unread)}</span>}</span>}>
                  {(close) => (
                    <div className="np">
                      <div className="np-h"><b>{t('For you', 'ليك')}</b>
                        {unread > 0 && <button type="button" className="link" onClick={() => { actions.mutate((d) => d.inbox.forEach((x) => { x.read = true; })); toast(t('All caught up', 'كله اتقرا'), 'checks'); }}>{t('Mark all read', 'علّم الكل مقروء')}</button>}
                      </div>
                      {db.inbox.map((x) => (
                        <Link key={x.id} href={p(x.link)} role="menuitem" className={`np-i ${x.read ? '' : 'unread'}`}
                          onClick={() => { actions.mutate((d) => { const it = d.inbox.find((y) => y.id === x.id); if (it) it.read = true; }); close(); }}>
                          <span className="feed-ic t-cedar"><Icon name={x.icon as IconName} /></span>
                          <span><b>{lt(x.text)}</b><small>{fmt.rel(x.at)}</small></span>
                        </Link>
                      ))}
                    </div>
                  )}
                </Menu>
                <Menu label={t('Admin menu', 'قايمة الأدمن')} triggerClass="row me-btn" trigger={<Avatar initials={me.initials} size={36} i={0} />}>
                  {(close) => (
                    <>
                      <div style={{ padding: '8px 10px 10px' }}><b style={{ display: 'block', color: 'var(--cedar)' }}>{lt(me.name)}</b><small className="muted-s">{lt(ROLES.founder.label)}</small></div>
                      <hr />
                      <div className="mn-lbl">{t('Preview console as role (demo)', 'عاين اللوحة بدور (تجريبي)')}</div>
                      {(Object.keys(ROLES) as AdminRole[]).map((k) => (
                        <button key={k} type="button" role="menuitemradio" aria-checked={ui.role === k} className={ui.role === k ? 'is-sel' : ''} onClick={() => { close(); viewAs(k); }}>
                          <Icon name={ui.role === k ? 'check' : 'user'} />{lt(ROLES[k].label)}
                        </button>
                      ))}
                      <hr />
                      <Link href={p('settings')} role="menuitem" onClick={close}><Icon name="gear" />{t('Settings & profile', 'الإعدادات والملف')}</Link>
                      <button type="button" className="danger" role="menuitem" onClick={() => { close(); logout(); }}><Icon name="logout" />{t('Log out', 'تسجيل الخروج')}</button>
                    </>
                  )}
                </Menu>
              </div>
            </div>
            {ui.role !== 'founder' && (
              <div className="role-bar">
                <Icon name="eye" size="sm" />
                <span>{t('Previewing as', 'بتعاين بدور')} <b>{lt(ROLES[ui.role].label)}</b> — {t('only permitted sections open.', 'الأقسام المسموحة بس هي اللي بتفتح.')}</span>
                <button type="button" className="btn btn-light btn-sm" onClick={() => viewAs('founder')}>{t('Back to Founder', 'ارجع للمؤسس')}</button>
              </div>
            )}
          </header>
          <div className="page apage" id="page">
            {can0 ? children : (
              <div className="c" style={{ padding: '48px 24px', textAlign: 'center' }}>
                <EmptyState
                  title={t('No access for this role', 'مفيش صلاحية للدور ده')}
                  body={t(`The ${ROLES[ui.role].label.en} role can’t open this section. The Founder can change permissions in Admins & Permissions.`, `دور ${ROLES[ui.role].label.ar} مايقدرش يفتح القسم ده. المؤسس يقدر يغيّر الصلاحيات من الأدمنز والصلاحيات.`)}
                  action={<button type="button" className="btn btn-outline btn-sm" onClick={() => viewAs('founder')}>{t('Back to Founder view', 'ارجع لعرض المؤسس')}</button>}
                />
              </div>
            )}
          </div>
        </div>
        {overlay && <Overlay {...overlay} onClose={closeOverlay} />}
      </div>
    </Ctx.Provider>
  );
}

/** Global search across students, owners, properties, rentals, tickets and pages (design gsResults). */
function GlobalSearch({ inputRef }: { inputRef: React.RefObject<HTMLInputElement | null> }) {
  const { t, lt } = useApp().i18n;
  const { db, p } = useAdmin();
  const groups = useGroups();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const s = q.trim().toLowerCase();
  const m = (...f: unknown[]) => f.some((x) => String(x ?? '').toLowerCase().includes(s));
  type Hit = [href: string, media: ReactNode, title: string, sub: string];
  const ic = (name: IconName, tone: string) => <span className={`feed-ic ${tone}`}><Icon name={name} /></span>;
  const res: [string, Hit[]][] = s.length < 2 ? [] : ([
    [t('Students', 'الطلاب'), db.students.filter((x) => m(x.name.en, x.name.ar, x.id, x.phone.slice(-4))).slice(0, 4).map((x) => [`students/${x.id}`, <Avatar key="a" initials={x.initials} size={32} i={1} />, lt(x.name), `${x.id} · ${lt(UNIVERSITY[x.university])}`] as Hit)],
    [t('Owners', 'الملاك'), db.owners.filter((x) => m(x.name.en, x.name.ar, x.id, x.phone.slice(-4))).slice(0, 4).map((x) => [`owners/${x.id}`, <Avatar key="a" initials={x.initials} size={32} i={0} />, lt(x.name), x.id] as Hit)],
    // eslint-disable-next-line @next/next/no-img-element
    [t('Properties', 'العقارات'), db.properties.filter((x) => m(x.name.en, x.name.ar, x.id)).slice(0, 4).map((x) => [`properties/${x.id}`, <img key="i" src={pimg(x)} alt="" />, lt(x.name), `${x.id} · ${lt(AREA[x.area])}`] as Hit)],
    [t('Rentals', 'الإيجارات'), db.rentals.filter((x) => m(x.ref, x.id)).slice(0, 3).map((x) => [`rentals?open=${x.id}`, ic('doc', 't-cedar'), x.ref, lt(db.students.find((st) => st.id === x.studentId)?.name)] as Hit)],
    [t('Tickets', 'التذاكر'), db.tickets.filter((x) => m(x.ref, x.subject.en, x.subject.ar)).slice(0, 3).map((x) => [`complaints?open=${x.id}`, ic('lifebuoy', 't-terra'), x.ref, lt(x.subject)] as Hit)],
    [t('Pages', 'الصفحات'), groups.flatMap(([, gl, items]) => items.map((n) => [n, gl] as const)).filter(([n]) => m(n[2], n[0])).slice(0, 4).map(([n, gl]) => [n[0], ic(n[1], 't-saff'), n[2], gl] as Hit)],
  ] as [string, Hit[]][]).filter(([, hits]) => hits.length);
  const go = (h: string) => { setQ(''); setOpen(false); router.push(p(h)); };

  return (
    <div className={`tb-search gs ${open ? 'is-open' : ''}`} ref={box}>
      <span className="gs-ic"><Icon name="search" /></span>
      <input ref={inputRef} type="search" value={q} autoComplete="off" aria-label={t('Global search', 'بحث عام')}
        placeholder={t('Search users, properties, rentals…', 'دوّر على مستخدم، عقار، إيجار…')}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { setOpen(false); (e.target as HTMLInputElement).blur(); }
          if (e.key === 'Enter' && res[0]?.[1][0]) go(res[0][1][0][0]);
        }} />
      <kbd>{typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
      {open && s.length >= 2 && (
        <div className="tb-results" id="gsr">
          {res.length ? res.map(([h, hits]) => (
            <div key={h}>
              <div className="gs-g">{h}</div>
              {hits.map(([to, media, title, sub]) => (
                <Link key={to} href={p(to)} onClick={() => { setQ(''); setOpen(false); }}>{media}<span><b>{title}</b><small>{sub}</small></span></Link>
              ))}
            </div>
          )) : <p className="muted-s" style={{ padding: 10 }}>{t('No results for', 'مفيش نتايج لـ')} “{q}”</p>}
        </div>
      )}
    </div>
  );
}
