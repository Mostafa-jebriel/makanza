'use client';

/* Helpers shared by the System / Engagement screens (Content, Marketing, Locations, Admins, Logs, Settings). */
import type { ReactNode } from 'react';
import type { AdminSection } from '@/lib/admin/types';
import type { IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

export type NavItem = [key: AdminSection, icon: IconName, label: string];

/** The design's GROUPS() (sidebar groups with icons + titles). Local copy: the shell keeps its own private. */
export function useSectionGroups(): [string, string, NavItem[]][] {
  const { t } = useI18n();
  return [
    ['command', t('Command', 'القيادة'), [['overview', 'grid', t('Overview', 'نظرة عامة')], ['analytics', 'chart', t('Analytics & Reports', 'التحليلات والتقارير')]]],
    ['ops', t('Operations', 'العمليات'), [['users', 'users', t('Users', 'المستخدمين')], ['owners', 'key', t('Owners', 'الملاك')], ['students', 'cap', t('Students', 'الطلاب')], ['properties', 'building', t('Properties', 'العقارات')], ['requests', 'inbox', t('Requests & Bookings', 'الطلبات والحجوزات')], ['rentals', 'doc', t('Rentals', 'الإيجارات')], ['maintenance', 'wrench', t('Maintenance', 'الصيانة')], ['reviews', 'star', t('Reviews & Ratings', 'التقييمات')], ['complaints', 'lifebuoy', t('Complaints & Support', 'الشكاوى والدعم')]]],
    ['finance', t('Finance', 'الماليات'), [['payments', 'wallet', t('Payments & Transactions', 'المدفوعات والمعاملات')], ['revenue', 'coins', t('Revenue & Commissions', 'الإيرادات والعمولات')]]],
    ['engage', t('Engagement', 'التواصل'), [['notifications', 'bell', t('Notifications Center', 'مركز الإشعارات')], ['content', 'fileText', t('Content', 'المحتوى')], ['marketing', 'megaphone', t('Marketing & Promotions', 'التسويق والعروض')]]],
    ['system', t('System', 'النظام'), [['locations', 'pin', t('Locations & Universities', 'المناطق والجامعات')], ['admins', 'shield', t('Admins & Permissions', 'الأدمنز والصلاحيات')], ['logs', 'activity', t('Activity Logs', 'سجل النشاط')], ['files', 'archive', t('Files', 'الملفات')], ['settings', 'gear', t('System Settings', 'إعدادات النظام')]]],
  ];
}

/** Design TITLE(k). */
export function useSectionTitle() {
  const { t } = useI18n();
  const flat = useSectionGroups().flatMap(([, , items]) => items);
  return (k: string) => flat.find((n) => n[0] === k)?.[2] ?? t('Overview', 'نظرة عامة');
}

/** Design `foot(okAct, okLabel, danger)` — Cancel + primary/danger button. */
export function ModalFoot({ onCancel, onOk, label, danger, loading, icon }: { onCancel: () => void; onOk: () => void; label: ReactNode; danger?: boolean; loading?: boolean; icon?: ReactNode }) {
  const { t } = useI18n();
  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={onCancel}>{t('Cancel', 'إلغاء')}</button>
      <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'} ${loading ? 'is-loading' : ''}`} disabled={loading} aria-busy={loading} onClick={onOk}>{icon}{label}</button>
    </>
  );
}

/** Design `sw(k, on, label, hint)` — settings switch row. */
export function SwitchRow({ on, label, hint, onChange }: { on: boolean; label: ReactNode; hint?: ReactNode; onChange: (on: boolean) => void }) {
  return (
    <label className="set-sw">
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <span className="switch-a"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /><i /></span>
    </label>
  );
}

/** Errors map for a form (`showErrors`). */
export type Errs = Record<string, string | undefined>;
export const hasErrs = (e: Errs) => Object.values(e).some(Boolean);
