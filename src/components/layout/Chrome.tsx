'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DASHBOARD_PATH } from '@/lib/auth';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { useApp } from '@/components/providers/AppProvider';

/** Route path inside the current language, e.g. '/ar/search' → '/search'. */
export function useRoute() {
  const pathname = usePathname() || '/';
  const rest = pathname.replace(/^\/(en|ar)(?=\/|$)/, '');
  return rest || '/';
}

const DASH_ROUTES = ['/dashboard'];
const NO_FOOTER = ['/signin', '/signup', '/forgot-password', '/verify', '/profile-setup'];

/** Switches language on the same page, keeping the query string. */
export function useLangSwitch() {
  const { i18n, toast } = useApp();
  const router = useRouter();
  const route = useRoute();
  return () => {
    const next = i18n.isAr ? 'en' : 'ar';
    const qs = typeof window !== 'undefined' ? window.location.search : '';
    document.cookie = `mkz_lang=${next};path=/;max-age=31536000;samesite=lax`;
    router.push(`/${next}${route === '/' ? '' : route}${qs}`, { scroll: false });
    toast(next === 'ar' ? 'تم التحويل للعربي' : 'Switched to English', 'globe');
  };
}

function useNav(): [string, string, IconName][] {
  const { t } = useApp().i18n;
  return [
    ['/', t('Home', 'الرئيسية'), 'home'],
    ['/student-housing', t('Student Housing', 'سكن الطلبة'), 'cap'],
    ['/search', t('Explore Properties', 'اكتشف العقارات'), 'search'],
    ['/how-it-works', t('How It Works', 'إزاي بنشتغل'), 'route'],
    ['/about', t('About Us', 'عن مكانزا'), 'building'],
    ['/contact', t('Contact Us', 'تواصل معانا'), 'chat'],
  ];
}

/** True inside a role's own dashboard (/dashboard for students, /owner for owners) — the portal has its own sidebar/top bar. */
export function useInPortal() {
  const { user, hydrated } = useApp();
  const route = useRoute();
  if (!hydrated || !user) return false;
  return (route.startsWith('/dashboard') && user.role === 'student') || (route.startsWith('/owner') && user.role === 'owner') || (route.startsWith('/admin') && user.role === 'admin');
}

/** "List your property": owners go to their dashboard; everyone else to owner registration. */
export function useListPropertyHref() {
  const { i18n, user, hydrated } = useApp();
  return i18n.href(hydrated && user?.role === 'owner' ? DASHBOARD_PATH.owner : '/signup?role=owner');
}

export function DemoBar() {
  const { demoBar, hideDemo, i18n, hydrated } = useApp();
  const { t } = i18n;
  const inPortal = useInPortal();
  if ((hydrated && !demoBar) || inPortal) return null;
  return (
    <div className="demo-bar" role="note">
      <b>{t('Prototype', 'نموذج تجريبي')}</b> · {t('All listings, prices, owners, reviews and statuses are sample data.', 'كل الإعلانات والأسعار والملاك والتقييمات والحالات بيانات تجريبية.')}
      <button type="button" onClick={hideDemo} aria-label={t('Dismiss', 'إخفاء')}><Icon name="close" size="sm" /></button>
    </div>
  );
}

export function Header() {
  const { i18n, favs, user, hydrated } = useApp();
  const { t, num, href, isAr } = i18n;
  const listHref = useListPropertyHref();
  const me = hydrated ? user : null;
  const inPortal = useInPortal();
  const route = useRoute();
  const nav = useNav();
  const switchLang = useLangSwitch();
  const [scrolled, setScrolled] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 8);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setDrawer(false), [route]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [drawer]);

  const active = (k: string) => (route === k || (k === '/search' && route.startsWith('/property/')) ? 'is-active' : '');
  const favCount = hydrated ? favs.size : 0;

  if (inPortal) return null;
  return (
    <>
      <DemoBar />
      <header className={`header ${scrolled ? 'is-scrolled' : ''}`} id="hdr">
        <div className="container header-in">
          <Link href={href('/')} className="logo" aria-label={`MAKANZA — ${t('Home', 'الرئيسية')}`}><Logo /></Link>
          <nav className="nav" aria-label={t('Main', 'الرئيسية')}>
            {nav.map(([k, l]) => <Link key={k} href={href(k)} className={active(k)} aria-current={active(k) ? 'page' : undefined}>{l}</Link>)}
          </nav>
          <div className="header-actions">
            <button type="button" className="lang-btn" onClick={switchLang} aria-label={t('Switch to Arabic', 'التحويل للإنجليزي')}>
              <Icon name="globe" size="sm" /><span className={isAr ? '' : 'ar'} lang={isAr ? 'en' : 'ar'}>{isAr ? 'EN' : 'عربي'}</span>
            </button>
            <Link href={href('/dashboard/saved')} className="icon-btn hide-sm" aria-label={t('Saved', 'المحفوظات')} style={{ position: 'relative' }}>
              <Icon name="heart" />
              {favCount > 0 && <span className="fav-count">{num(favCount)}</span>}
            </Link>
            {me ? (
              <Link href={href(DASHBOARD_PATH[me.role])} className="row hide-md user-chip" aria-label={t('My dashboard', 'لوحتي')}>
                <span className="avatar" style={{ width: 36, height: 36 }}>{me.first[0]}</span>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{me.first}</span>
              </Link>
            ) : (
              <Link href={href('/signin')} className="btn btn-outline btn-sm hide-md auth-cta"><Icon name="user" size="sm" />{t('Sign in / Register', 'دخول / تسجيل')}</Link>
            )}
            {me?.role !== 'admin' && <Link href={listHref} className="btn btn-cedar btn-sm hide-md"><Icon name="plus" size="sm" />{t('List Your Property', 'اعرض عقارك')}</Link>}
            <button type="button" className="icon-btn burger" onClick={() => setDrawer(true)} aria-label={t('Open menu', 'افتح القايمة')} aria-expanded={drawer}><Icon name="menu" /></button>
          </div>
        </div>
      </header>
      <div className={`drawer ${drawer ? 'is-open' : ''}`} aria-hidden={!drawer}>
        <div className="drawer-bg" onClick={() => setDrawer(false)} />
        <div className="drawer-panel" role="dialog" aria-label={t('Menu', 'القايمة')}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <span className="logo"><Logo /></span>
            <button type="button" className="icon-btn" onClick={() => setDrawer(false)} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
          </div>
          {nav.map(([k, l, ic]) => <Link key={k} href={href(k)} className={`dl ${active(k)}`}><Icon name={ic} />{l}</Link>)}
          <Link href={href('/dashboard/saved')} className="dl"><Icon name="heart" />{t('Saved properties', 'العقارات المحفوظة')}</Link>
          <div style={{ height: 1, background: 'rgba(184,164,140,.5)', margin: '12px 0' }} />
          {me
            ? <Link href={href(DASHBOARD_PATH[me.role])} className="dl"><Icon name="user" />{t('My dashboard', 'لوحتي')}</Link>
            : <Link href={href('/signin')} className="dl"><Icon name="user" />{t('Sign in / Register', 'دخول / تسجيل')}</Link>}
          <button type="button" className="dl lang-btn" onClick={switchLang} style={{ justifyContent: 'flex-start', padding: '0 12px', minHeight: 52, fontWeight: 500, fontSize: 16, color: 'var(--ink)' }}>
            <Icon name="globe" />{isAr ? 'English' : 'العربية'}
          </button>
          {me?.role !== 'admin' && <Link href={listHref} className="btn btn-cedar btn-lg btn-block" style={{ marginTop: 'auto' }}><Icon name="plus" />{t('List Your Property', 'اعرض عقارك')}</Link>}
        </div>
      </div>
    </>
  );
}

export function TabBar() {
  const { i18n, user, hydrated } = useApp();
  const { t, href } = i18n;
  const route = useRoute();
  const profile = hydrated && user ? DASHBOARD_PATH[user.role] : '/signin';
  const inPortal = useInPortal();
  const items: [string, IconName, string][] = [
    ['/', 'home', t('Home', 'الرئيسية')],
    ['/search', 'search', t('Search', 'بحث')],
    ['/dashboard/saved', 'heart', t('Saved', 'المحفوظ')],
    [profile, 'user', t('Profile', 'حسابي')],
  ];
  const on = (k: string) =>
    route === k ||
    (k === '/search' && (route === '/student-housing' || route.startsWith('/property/'))) ||
    (k === '/dashboard' && route.startsWith('/dashboard') && route !== '/dashboard/saved');
  if (inPortal) return null;
  return (
    <nav className="tabbar" aria-label={t('Quick navigation', 'تنقل سريع')}>
      {items.map(([k, ic, l]) => <Link key={l} href={href(k)} className={on(k) ? 'is-on' : ''}><Icon name={ic} />{l}</Link>)}
    </nav>
  );
}

export function Footer() {
  const { i18n } = useApp();
  const { t, href, isAr } = i18n;
  const route = useRoute();
  const switchLang = useLangSwitch();
  const inPortal = useInPortal();
  if (NO_FOOTER.includes(route) || inPortal) return null;
  const col = (h: string, links: [string, string][]) => (
    <div><h4>{h}</h4><ul>{links.map(([to, l]) => <li key={l}><Link href={href(to)}>{l}</Link></li>)}</ul></div>
  );
  return (
    <footer className="footer">
      <svg className="footer-roof" viewBox="0 0 100 50" aria-hidden="true"><path d="M4 46 50 6l46 40" fill="none" stroke="#FBF7F1" strokeWidth="6" /></svg>
      <div className="container">
        <div className="footer-top">
          <div>
            <Link href={href('/')} className="logo" style={{ display: 'inline-block' }} aria-label="MAKANZA"><Logo variant="horizontal-reversed" /></Link>
            <p className="tag">{t('Every place, under one roof.', 'كل مكان، تحت سقف واحد.')}</p>
            <p style={{ fontSize: 14.5, maxWidth: 320 }}>{t('Verified student accommodation in Beni Suef — clear prices and real support, before, during and after your move.', 'سكن طلبة متوثق في بني سويف — أسعار واضحة ودعم حقيقي، قبل وأثناء وبعد ما تنقل.')}</p>
            <div className="social">
              {(['facebook', 'instagram', 'tiktok', 'whatsapp', 'linkedin'] as const).map((s) => (
                <Link key={s} href={href('/contact')} aria-label={s}><Icon name={s} size="sm" /></Link>
              ))}
            </div>
          </div>
          {col(t('Explore', 'اكتشف'), [
            ['/student-housing', t('Student housing', 'سكن الطلبة')],
            ['/search', t('Explore properties', 'كل العقارات')],
            ['/search?uni=bsu', t('Near Beni Suef University', 'جنب جامعة بني سويف')],
            ['/search?uni=nahda', t('Near Nahda University', 'جنب جامعة النهضة')],
          ])}
          {col(t('Student resources', 'للطلبة'), [
            ['/how-it-works', t('How it works', 'إزاي بنشتغل')],
            ['/#faq', t('FAQ', 'الأسئلة الشائعة')],
            ['/dashboard', t('Student dashboard', 'لوحة الطالب')],
            ['/signup', t('Create account', 'اعمل حساب')],
          ])}
          {col(t('Property owners', 'لملاك العقارات'), [
            ['/signup?role=owner', t('List your property', 'اعرض عقارك')],
            ['/list-property#verification', t('How verification works', 'إزاي بنوثق')],
            ['/contact', t('Owner support', 'دعم الملاك')],
          ])}
          <div>
            <h4>{t('About MAKANZA', 'عن مكانزا')}</h4>
            <ul>
              <li><Link href={href('/about')}>{t('Our story', 'حكايتنا')}</Link></li>
              <li><Link href={href('/contact')}>{t('Contact us', 'تواصل معانا')}</Link></li>
              <li><Link href={href('/design-system')}>{t('Design system', 'نظام التصميم')}</Link></li>
            </ul>
            <h4 style={{ marginTop: 20 }}>{t('Contact', 'التواصل')}</h4>
            <ul style={{ fontSize: 14, gap: 6 }}><li>Makanza.com</li><li>{t('Beni Suef, Egypt', 'بني سويف، مصر')}</li><li>[{t('Support phone', 'رقم الدعم')}]</li></ul>
          </div>
        </div>
        <div className="footer-bot">
          <span>© 2026 MAKANZA · {t('Prototype with sample data', 'نموذج تجريبي ببيانات تجريبية')}</span>
          <div className="row wrap" style={{ ['--gap' as string]: '20px' }}>
            <Link href={href('/privacy')}>{t('Privacy Policy', 'سياسة الخصوصية')}</Link>
            <Link href={href('/terms')}>{t('Terms & Conditions', 'الشروط والأحكام')}</Link>
            <button type="button" className="row" style={{ ['--gap' as string]: '6px', color: 'var(--linen)', minHeight: 44 }} onClick={switchLang}>
              <Icon name="globe" size="sm" />{isAr ? 'English' : 'العربية'}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

/**
 * Reveal-on-scroll for `.reveal` elements. Content is visible by default (SSR/no-JS);
 * once this runs it flags <html class="reveal-js"> and animates elements in as they enter.
 */
export function RevealObserver() {
  const route = useRoute();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('reveal-js');
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    );
    const scan = () => document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.getElementById('app') ?? document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [route]);
  return null;
}

/** Body classes the CSS relies on (mobile tab bar / sticky booking bar). */
export function BodyClasses() {
  const route = useRoute();
  const inPortal = useInPortal();
  useEffect(() => {
    document.body.classList.toggle('has-tabbar', !inPortal);
    document.body.classList.toggle('has-mbook', route.startsWith('/property/'));
  }, [route, inPortal]);
  return null;
}

export const isDashRoute = (r: string) => DASH_ROUTES.some((d) => r.startsWith(d));
