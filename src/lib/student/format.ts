import type { I18n } from '@/lib/i18n';
import { PORTAL_NOW } from './api';
import type { Payment, Rental } from './types';

/** Portal date/number formatting (design helpers.js): handles YYYY-MM-DD, YYYY-MM and ISO datetimes. */
export function portalFormat(i: I18n, now: Date = PORTAL_NOW) {
  const locale = i.isAr ? 'ar-EG' : 'en-GB';
  const fdate = (d?: string | null, o?: Intl.DateTimeFormatOptions) => {
    if (!d) return '—';
    const dt = new Date(d.length === 10 ? d + 'T12:00:00' : d.length === 7 ? d + '-01T12:00:00' : d.replace(' ', 'T'));
    return new Intl.DateTimeFormat(locale, o || { day: 'numeric', month: 'short', year: 'numeric' }).format(dt);
  };
  const fmonth = (p?: string | null) => fdate(p, { month: 'long', year: 'numeric' });
  const pct = (r: number) => (i.isAr ? `${i.num(Math.round(r * 100))}٪` : `${Math.round(r * 100)}%`);
  const rel = (iso: string) => {
    const m = Math.round((+now - +new Date(iso)) / 60000);
    const r = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (Math.abs(m) < 60) return r.format(-m, 'minute');
    if (Math.abs(m) < 1440) return r.format(-Math.round(m / 60), 'hour');
    return r.format(-Math.round(m / 1440), 'day');
  };
  const spaceText = (r: Rental) => [i.lt(r.room.name), r.bed ? i.t('Bed ', 'سرير ') + r.bed : ''].filter(Boolean).join(' · ');
  const periodText = (p: Payment) => (p.kind === 'deposit' ? i.t('Security deposit', 'التأمين') : fmonth(p.period));
  return { fdate, fmonth, pct, rel, spaceText, periodText };
}
export type PortalFormat = ReturnType<typeof portalFormat>;
