'use client';

/* ==========================================================
   Dashboard load state (INT-01): what the student/owner dashboards show while their data loads,
   when the load fails, and which sections could not be read. Failed data is never shown as
   "nothing here yet".
   ========================================================== */
import type { ReactNode } from 'react';
import type { LoadFailure } from '@/lib/api/client';
import { useApp } from '@/components/providers/AppProvider';
import { EmptyState } from '@/components/portal/ui';

const SECTIONS: Record<string, [string, string]> = {
  student_profile: ['student profile', 'بيانات الطالب'],
  rentals: ['rentals', 'الإيجارات'],
  payments: ['payments', 'المدفوعات'],
  bookings: ['booking requests', 'طلبات الحجز'],
  viewings: ['viewing appointments', 'مواعيد المعاينة'],
  maintenance: ['maintenance requests', 'طلبات الصيانة'],
  notifications: ['notifications', 'الإشعارات'],
  listing_details: ['listing details', 'تفاصيل الإعلانات'],
  properties: ['properties', 'العقارات'],
  property_details: ['property details', 'تفاصيل العقارات'],
  listings: ['listings', 'الإعلانات'],
  units: ['units', 'الوحدات'],
  rooms: ['rooms', 'الغرف'],
  beds: ['beds', 'السراير'],
  reviews: ['reviews', 'التقييمات'],
  dashboard: ['dashboard summary', 'ملخص لوحة التحكم'],
};

interface Props {
  loading: boolean; loaded: boolean; error: boolean; errorCode: string | null; failures: LoadFailure[];
  onRetry: () => void; children: ReactNode;
}

export function LoadState({ loading, loaded, error, errorCode, failures, onRetry, children }: Props) {
  const { i18n: { t, isAr } } = useApp();
  const retry = <button type="button" className="btn btn-primary" onClick={onRetry} disabled={loading}>{loading ? t('Loading…', 'جاري التحميل…') : t('Try again', 'حاول تاني')}</button>;

  if (!loaded) {
    if (!error) return <div aria-busy="true" aria-live="polite" className="muted" style={{ padding: '48px 0', textAlign: 'center' }}>{t('Loading your data…', 'جاري تحميل بياناتك…')}</div>;
    if (errorCode === 'account_pending') {
      return <EmptyState title={t('Your account is under review', 'حسابك تحت المراجعة')} body={t('Your dashboard opens once your account is approved.', 'لوحة التحكم هتفتح أول ما حسابك يتوافق عليه.')} />;
    }
    return <div role="alert"><EmptyState title={t('We couldn’t load your data', 'معرفناش نحمّل بياناتك')} body={t('Check your connection and try again.', 'اتأكد من الاتصال وحاول تاني.')} action={retry} /></div>;
  }

  const names = [...new Set(failures.map((f) => f.section))].map((s) => SECTIONS[s]?.[isAr ? 1 : 0] ?? s);
  const stale = error; // a reload failed after an earlier successful load: the data shown is from before
  return (
    <>
      {(names.length > 0 || stale) && (
        <div role="alert" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, justifyContent: 'space-between', marginBottom: 16, padding: '12px 16px', borderRadius: 'var(--r-sm)', background: 'var(--danger-10)', color: 'var(--danger)' }}>
          <span>
            {stale
              ? t('Refreshing failed — this may not be the latest data.', 'التحديث فشل — البيانات دي ممكن متكونش الأحدث.')
              : `${t('Some data could not be loaded:', 'في بيانات متحمّلتش:')} ${names.join(isAr ? '، ' : ', ')}`}
          </span>
          <button type="button" className="btn btn-sm btn-outline" onClick={onRetry} disabled={loading}>{loading ? t('Loading…', 'جاري التحميل…') : t('Try again', 'حاول تاني')}</button>
        </div>
      )}
      {children}
    </>
  );
}
