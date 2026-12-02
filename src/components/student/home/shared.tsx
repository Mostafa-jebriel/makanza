'use client';

/* Shared pieces for Overview / Accommodation / Roommates (design B2 p-home.js, b-overview.js, shell.js). */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Rental } from '@/lib/student/types';
import { daysLeft, rentalProgress } from '@/lib/student/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { EmptyArt } from '@/components/portal/ui';

/** Design shell.js noRentalState(): shown on Accommodation / Roommates without an active rental. */
export function NoRentalState({ title, body }: { title?: ReactNode; body?: ReactNode }) {
  const { t, href } = useI18n();
  const { api, p } = usePortal();
  const prev = api.rentals().filter((r) => r.status === 'completed').length;
  return (
    <div className="c norent">
      <EmptyArt />
      <h2 className="h3">{title || t('No active accommodation', 'مفيش سكن حالي')}</h2>
      <p className="muted">{body || t('You don’t have an active rental right now. When a landlord records a signed rental for you, your accommodation, roommates and rent will appear here.', 'معندكش إيجار حالي دلوقتي. لما المالك يسجّل إيجار ممضي ليك، سكنك وزمايلك وإيجارك هيظهروا هنا.')}</p>
      <div className="row wrap" style={{ ['--gap' as string]: '10px', justifyContent: 'center', marginTop: 18 }}>
        <Link href={href('/search')} className="btn btn-primary"><Icon name="search" size="sm" />{t('Find accommodation on MAKANZA', 'دوّر على سكن في مكانزا')}</Link>
        <Link href={p('requests')} className="btn btn-outline"><Icon name="inbox" size="sm" />{t('My requests', 'طلباتي')}</Link>
        {prev > 0 && <Link href={p('rental-history')} className="btn btn-ghost"><Icon name="doc" size="sm" />{t('Rental history', 'سجل الإيجارات')}</Link>}
      </div>
    </div>
  );
}

/** Design p-home.js rentalProgress(): start / remaining / end with a "today" marker. */
export function RentalProgress({ r, big }: { r: Rental; big?: boolean }) {
  const { t, num } = useI18n();
  const { fmt } = usePortal();
  const left = daysLeft(r), done = rentalProgress(r);
  return (
    <div className={`rp ${big ? 'rp-big' : ''}`}>
      <div className="row between">
        <span><small>{t('Started', 'البداية')}</small><b>{fmt.fdate(r.start)}</b></span>
        <span style={{ textAlign: 'center' }}><small>{t('Remaining', 'فاضل')}</small><b className="num" style={{ color: 'var(--terracotta)' }}>{t(`${left} days`, `${num(left)} يوم`)}</b></span>
        <span style={{ textAlign: 'end' }}><small>{t('Ends', 'النهاية')}</small><b>{fmt.fdate(r.end)}</b></span>
      </div>
      <div className="rp-bar" role="progressbar" aria-valuenow={Math.round(done * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={t('Rental period elapsed', 'المدة اللي عدت')}>
        <i style={{ width: `${done * 100}%` }} />
        <span className="rp-today" style={{ insetInlineStart: `${done * 100}%` }}><em>{t('Today', 'النهارده')}</em></span>
      </div>
      <p className="muted-s">{t(`${fmt.pct(done)} of your rental period has passed`, `عدّى ${fmt.pct(done)} من مدة الإيجار`)}</p>
    </div>
  );
}

/** Design b-overview.js countdown(): ring showing the days left in the rental. */
export function Countdown({ r, size = 120 }: { r: Rental; size?: number }) {
  const { t, num } = useI18n();
  const total = Math.round((+new Date(r.end) - +new Date(r.start)) / 864e5) || 1;
  const left = daysLeft(r), R = size / 2 - 8, C = 2 * Math.PI * R, c = size / 2;
  return (
    <span className="cd" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={c} cy={c} r={R} fill="none" stroke="rgba(251,247,241,.18)" strokeWidth="8" />
        <circle cx={c} cy={c} r={R} fill="none" stroke="#E8A33D" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(C * left) / total} ${C}`} transform={`rotate(-90 ${c} ${c})`} />
      </svg>
      <span><b className="num">{num(left)}</b><small>{t('days left', 'يوم فاضل')}</small></span>
    </span>
  );
}
