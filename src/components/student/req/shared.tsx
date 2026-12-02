'use client';

/* Helpers for the Requests / Maintenance screens (design B2 p-req.js + shell.js noRentalState). */
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { imgSrc } from '@/lib/listing';
import type { ImgName } from '@/lib/data';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { EmptyArt } from '@/components/portal/ui';

/** Priority accent colours (design PRIO_C). */
export const PRIO_C: Record<string, string> = { low: 'var(--clay)', medium: '#5b88b0', high: 'var(--saffron)', urgent: 'var(--terracotta)' };

/** Maintenance image: a seed image name ('bath') or an uploaded data:/http URL. */
export const maintImg = (k: string) => (/^(data:|blob:|https?:|\/)/.test(k) ? k : imgSrc(k as ImgName));


/* One implementation shared by every portal screen. */
export { NoRentalState } from '../home/shared';
export { Kv as KV } from '../money/shared';
