import { AREAS, TYPES, UNIS, type ImgName, type Listing, type RequestStatus, type Unit } from './data';
import type { I18n } from './i18n';

/** Path of a bundled listing/brand photo, or an image URL from the API as-is. */
export const imgSrc = (name: ImgName | string) => (/^(https?:|data:|blob:|\/)/.test(name) ? name : `/img/${name}.webp`);

/** Location label of a listing: the API location name when present, else the sample area. */
export const areaShort = (i: I18n, p: Listing) => (p.areaLabel ? i.lt(p.areaLabel) : i.lt(AREAS[p.area].short));
export const areaName = (i: I18n, p: Listing) => (p.areaLabel ? i.lt(p.areaLabel) : i.lt(AREAS[p.area].name));

/** Travel time — always shown as approximate. */
export const walkLabel = (i: I18n, p: Listing) => {
  if (p.apiId) {
    const n = p.nearby?.find((x) => x.minutes != null) ?? p.nearby?.[0];
    if (!n) return i.t('Distance not listed yet', 'المسافة لسه مش متسجلة');
    return n.minutes != null ? i.t(`≈ ${n.minutes} min to ${n.name}`, `≈ ${i.num(n.minutes)} دقيقة لـ${n.name}`) : i.t(`Near ${n.name}`, `قريب من ${n.name}`);
  }
  const u = i.lt(UNIS[p.uni]);
  return p.mode === 'walk'
    ? i.t(`≈ ${p.walk} min walk to ${u}`, `≈ ${i.num(p.walk)} دقيقة مشي لـ${u}`)
    : i.t(`≈ ${p.walk} min by bus to ${u}`, `≈ ${i.num(p.walk)} دقيقة مواصلات لـ${u}`);
};

export const furnLabel = (i: I18n, f: Listing['furnished']) =>
  ({ full: i.t('Furnished', 'مفروش'), partial: i.t('Partly furnished', 'مفروش جزئياً'), none: i.t('Unfurnished', 'على البلاط') })[f];

export const priceUnit = (i: I18n, p: Pick<Listing, 'type'>) =>
  p.type === 'apartment' || p.type === 'private' ? i.t('/ month', '/ شهر') : i.t('/ person · month', '/ للفرد شهرياً');

export const spacesLabel = (i: I18n, p: Listing) => {
  if (p.type === 'apartment') return i.t('Whole flat', 'الشقة كلها');
  if (p.type === 'bed' || p.type === 'shared')
    return i.t(`${p.spaces} bed${p.spaces > 1 ? 's' : ''} free`, `${i.num(p.spaces)} ${p.spaces > 1 ? 'سراير فاضية' : 'سرير فاضي'}`);
  return i.t(`${p.spaces} room${p.spaces > 1 ? 's' : ''} free`, `${i.num(p.spaces)} ${p.spaces > 1 ? 'أوض فاضية' : 'أوضة فاضية'}`);
};

export const availLabel = (i: I18n, a: string) =>
  a === 'now' ? i.t('Available now', 'متاح دلوقتي') : i.t('From ', 'من ') + i.fdate(a);

export const unitTypeLabel = (i: I18n, u: Unit) => i.lt(TYPES[u.type].name);

/** The selected unit of a listing, defaulting to the first available one. */
export const selectedUnit = (p: Listing, id?: string) =>
  p.units.find((u) => u.id === id) ?? p.units.find((u) => u.status === 'available') ?? p.units[0];

export const statusMeta = (i: I18n, s: RequestStatus | 'active'): [string, string] =>
  ({
    pending: ['st-pending', i.t('Request sent', 'الطلب اتبعت')],
    review: ['st-review', i.t('Owner reviewing', 'المالك بيراجع')],
    scheduled: ['st-scheduled', i.t('Viewing scheduled', 'المعاينة اتحددت')],
    declined: ['st-declined', i.t('Declined', 'مرفوض')],
    confirmed: ['st-confirmed', i.t('Confirmed rental', 'إيجار مؤكد')],
    active: ['st-active', i.t('Active', 'نشط')],
  } satisfies Record<RequestStatus | 'active', [string, string]>)[s];

export const kindLabel = (i: I18n, k: 'viewing' | 'booking') =>
  k === 'viewing' ? i.t('Viewing request', 'طلب معاينة') : i.t('Booking request', 'طلب حجز');

/** Validation shared by auth, booking and contact forms (Egyptian mobile numbers). */
export const PHONE_RE = /^0?1[0125]\d{8}$/;
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Today (YYYY-MM-DD) — minimum for date pickers and relative dates. */
export const DEMO_TODAY = new Date().toISOString().slice(0, 10);
export const daysAgo = (d: string) => Math.max(0, Math.round((+new Date(DEMO_TODAY) - +new Date(d)) / 864e5));
