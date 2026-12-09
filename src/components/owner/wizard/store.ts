'use client';

/* ==========================================================
   Add-property wizard state (design B2 p-wizard.js `WZ`). Kept in a module-level mutable store
   so it survives re-renders and navigation inside the dashboard, exactly like the design.
   Components subscribe with useWZ(); every change calls bump().
   ========================================================== */
import { useSyncExternalStore } from 'react';
import type { I18n } from '@/lib/i18n';
import type { BedStatus, Pricing } from '@/lib/owner/types';
import { IMAGE_MAX_PER_UPLOAD, checkImageFiles } from '@/lib/api/owner';

export interface WzBed { key: string; label: string; price: number; status: BedStatus }
export interface WzRoom {
  key: string; name: string; type: 'private' | 'shared'; capacity: number; price: number;
  furnishing: string; bathroom: 'private' | 'shared'; description: string; beds: WzBed[];
}
/** Same shape as the future upload result: {id, src, progress}; progress is removed when done. */
export interface WzPhoto { id: string; src: string; progress?: number; local?: boolean }
export type NumIn = number | '';
export interface WzData {
  name: string; description: string; type: string; university: string; area: string; address: string; phone: string; pin: boolean;
  totalArea: NumIn; floors: NumIn; bedrooms: NumIn; bathrooms: NumIn; furnishing: string; facilities: string[]; rules: string[]; ruleDraft: string;
  rooms: WzRoom[]; pricingMode: Pricing['mode']; monthlyPrice: NumIn; deposit: NumIn; utilities: string[]; extraCosts: string; minMonths: NumIn;
  availableFrom: string; conditions: string; photos: WzPhoto[]; coverPhotoId: string | null;
}
export interface WzState {
  step: number; done: Set<number>; data: WzData | null; submitted: { id: string; submit: boolean } | null;
  errors: Record<string, string>;
}

export const STEP_KEYS = ['basic', 'details', 'rooms', 'pricing', 'photos', 'review'] as const;
export type StepKey = (typeof STEP_KEYS)[number];

let seq = 0;
export const wuid = (p: string) => `${p}-${(++seq).toString(36)}${Date.now().toString(36).slice(-4)}`;

export const WZ: WzState = { step: 0, done: new Set(), data: null, submitted: null, errors: {} };

let version = 0;
const listeners = new Set<() => void>();
export function bump() { version++; listeners.forEach((l) => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useWZ() {
  useSyncExternalStore(subscribe, () => version, () => version);
  return WZ;
}

export function newRoom(i: I18n, n: number, type: 'private' | 'shared' = 'private'): WzRoom {
  return {
    key: wuid('wr'), name: `${i.t('Room', 'أوضة')} ${n}`, type, capacity: type === 'private' ? 1 : 2, price: type === 'private' ? 3500 : 0,
    furnishing: 'furnished', bathroom: 'shared', description: '',
    beds: type === 'private'
      ? [{ key: wuid('wb'), label: `${n}-1`, price: 3500, status: 'available' }]
      : [{ key: wuid('wb'), label: `${n}-A`, price: 2000, status: 'available' }, { key: wuid('wb'), label: `${n}-B`, price: 2000, status: 'available' }],
  };
}

export function wzReset(i: I18n, phone: string) {
  WZ.step = 0; WZ.done = new Set(); WZ.submitted = null; WZ.errors = {};
  WZ.data = {
    name: '', description: '', type: 'shared_apartment', university: 'bsu', area: '', address: '', phone, pin: false,
    totalArea: '', floors: 1, bedrooms: 2, bathrooms: 1, furnishing: 'furnished', facilities: ['wifi', 'kitchen'], rules: [i.t('No smoking indoors', 'ممنوع التدخين جوه الشقة')], ruleDraft: '',
    rooms: [newRoom(i, 1)], pricingMode: 'per_room', monthlyPrice: '', deposit: '', utilities: ['water'], extraCosts: '', minMonths: 5, availableFrom: '2026-12-15', conditions: '',
    photos: [], coverPhotoId: null,
  };
}

/** Pricing mode implied by the property type (design ACT.wzType). */
export const modeForType = (type: string): Pricing['mode'] =>
  type === 'full_apartment' ? 'per_property' : type === 'shared_beds' || type === 'shared_rooms' ? 'per_bed' : 'per_room';

/** Per-step validation (design wzValidate) — keys match the field keys rendered by the steps. */
export function wzValidate(i: I18n, d: WzData, step: StepKey): Record<string, string> {
  const { t } = i;
  const e: Record<string, string> = {};
  if (step === 'basic') {
    if (d.name.trim().length < 4) e.name = t('Enter a property name (4+ characters).', 'اكتب اسم العقار (٤ حروف أو أكتر).');
    if (d.description.trim().length < 30) e.description = t('Describe the property in at least 30 characters.', 'اوصف العقار في ٣٠ حرف على الأقل.');
    if (!/^\d+$/.test(d.area)) e.area = t('Choose the area.', 'اختار المنطقة.');
    if (d.address.trim().length < 5) e.address = t('Enter the street address.', 'اكتب العنوان.');
    if (!/^\+?[\d\s]{10,16}$/.test(String(d.phone).trim())) e.phone = t('Enter a valid Egyptian phone number.', 'اكتب رقم مصري صحيح.');
  }
  if (step === 'details') {
    if (!(+d.totalArea >= 15)) e.totalArea = t('Enter the total area in m² (15 or more).', 'اكتب المساحة بالمتر (١٥ أو أكتر).');
    if (!(+d.bedrooms >= 1)) e.bedrooms = t('At least one bedroom.', 'أوضة واحدة على الأقل.');
    if (!(+d.bathrooms >= 1)) e.bathrooms = t('At least one bathroom.', 'حمام واحد على الأقل.');
  }
  if (step === 'rooms') {
    if (!d.rooms.length) e.rooms = t('Add at least one room.', 'ضيف أوضة واحدة على الأقل.');
    d.rooms.forEach((r) => {
      const k = 'r_' + r.key;
      if (!r.name.trim()) e[k] = t('Each room needs a name.', 'كل أوضة محتاجة اسم.');
      else if (!r.beds.length) e[k] = t('Add at least one bed to this room.', 'ضيف سرير واحد على الأقل للأوضة دي.');
      else if (r.beds.length > r.capacity) e[k] = t('More beds than the room capacity.', 'عدد السراير أكتر من سعة الأوضة.');
      else if (d.pricingMode !== 'per_property' && r.type === 'private' && !(r.price > 0)) e[k] = t('Set a monthly price for this private room.', 'حدد سعر شهري للأوضة الفردي.');
      else if (d.pricingMode !== 'per_property' && r.type === 'shared' && r.beds.some((b) => !(b.price > 0))) e[k] = t('Set a monthly price for every bed.', 'حدد سعر لكل سرير.');
    });
  }
  if (step === 'pricing') {
    if (d.pricingMode === 'per_property' && !(+d.monthlyPrice > 0)) e.monthlyPrice = t('Enter the monthly price for the whole property.', 'اكتب السعر الشهري للعقار كله.');
    if (d.deposit !== '' && +d.deposit < 0) e.deposit = t('Deposit can’t be negative.', 'التأمين مينفعش يبقى بالسالب.');
    if (!d.availableFrom) e.availableFrom = t('Choose an availability date.', 'اختار تاريخ الإتاحة.');
    if (!(+d.minMonths >= 1)) e.minMonths = t('At least 1 month.', 'شهر واحد على الأقل.');
  }
  if (step === 'photos') {
    // Only photos the owner picked (`local`) are uploaded on save (INT-10), so only they count here.
    if (!d.photos.some((x) => x.local)) e.photos = t('Upload at least one photo of the property.', 'ارفع صورة واحدة على الأقل للعقار.');
  }
  return e;
}

/**
 * Add picked photos to the wizard as local previews (INT-08). Nothing is uploaded here: the photos are sent
 * to `POST /landlord/properties/{id}/images` when the property is saved (`createPropertyFromWizard`).
 * Files the API would refuse (type, size) and photos beyond one upload request are not added.
 */
export function addPhotoFiles(d: WzData, files: FileList | File[], onAdded: (added: number, rejected: number, overLimit: number) => void) {
  const { ok, rejected } = checkImageFiles(files);
  const room = Math.max(0, IMAGE_MAX_PER_UPLOAD - d.photos.length);
  const take = ok.slice(0, room);
  if (!take.length) { onAdded(0, rejected, ok.length); return; }
  let left = take.length;
  take.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const ph: WzPhoto = { id: wuid('ph'), src: String(reader.result), local: true };
      d.photos.push(ph); if (!d.coverPhotoId) d.coverPhotoId = ph.id; bump();
      if (--left === 0) onAdded(take.length, rejected, ok.length - take.length);
    };
    reader.onerror = () => { if (--left === 0) onAdded(take.length, rejected, ok.length - take.length); };
    reader.readAsDataURL(file);
  });
}
