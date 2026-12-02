/* Founder console date helpers (same semantics as the design's a-data.js). Dates are local `YYYY-MM-DD` strings. */
export const TODAY = '2026-11-28';
export const START = '2025-07-01';

export const pad = (n: number | string, l = 2) => String(n).padStart(l, '0');
/** Parse a date (noon local, to dodge DST edges) or a full timestamp. */
export const D = (s: string) => new Date(s.length === 10 ? s + 'T12:00:00' : s);
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addD = (s: string, n: number) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
export const addM = (s: string, n: number) => { const d = D(s); d.setMonth(d.getMonth() + n); return iso(d); };
export const diffD = (a: string, b: string) => Math.round((+D(b) - +D(a)) / 864e5);
