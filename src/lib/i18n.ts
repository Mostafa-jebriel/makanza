/**
 * Bilingual helpers. MAKANZA ships English (LTR) and Egyptian Arabic (RTL).
 * Copy is written as en/ar pairs next to where it is used (ported from the prototype),
 * so every string always has both languages and the pair stays easy to review.
 */
export const LANGS = ['en', 'ar'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

export const isLang = (v: string | undefined | null): v is Lang => v === 'en' || v === 'ar';
export const dirOf = (lang: Lang) => (lang === 'ar' ? 'rtl' : 'ltr');

/** A piece of localised copy. */
export type LText = { en: string; ar: string };
export const L = (en: string, ar: string): LText => ({ en, ar });

export type I18n = ReturnType<typeof makeI18n>;

/** Build all language-dependent helpers for one language. Safe in server and client components. */
export function makeI18n(lang: Lang) {
  const ar = lang === 'ar';
  const nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US');
  const locale = ar ? 'ar-EG' : 'en-GB';

  const t = (en: string, arText: string) => (ar ? arText : en);
  const lt = (o?: LText | null) => (o ? (ar ? o.ar : o.en) : '');
  const num = (n: number) => nf.format(n);
  const money = (n: number) => (ar ? `${num(n)} ج.م` : `EGP ${num(n)}`);
  const fdate = (d?: string, opts?: Intl.DateTimeFormatOptions) => {
    if (!d || d === 'now') return t('Available now', 'متاح دلوقتي');
    const dt = new Date(d + 'T12:00:00');
    return new Intl.DateTimeFormat(locale, opts || { day: 'numeric', month: 'short', year: 'numeric' }).format(dt);
  };
  /** Prefix an app path with the current language: href('/search') → '/ar/search'. */
  const href = (path = '/') => `/${lang}${path === '/' ? '' : /^\/[#?]/.test(path) ? path.slice(1) : path}`;

  return { lang, isAr: ar, dir: dirOf(lang), t, lt, num, money, fdate, href };
}
