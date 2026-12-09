'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { DASHBOARD_PATH, type Role } from '@/lib/auth';
import { Icon, type IconName } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import { gap } from '@/components/account/style';
import { useSignOut } from '@/components/account/useSignOut';

const ICON: Record<Role, IconName> = { student: 'cap', owner: 'key', admin: 'shield' };

export function useRoleLabel() {
  const { t } = useApp().i18n;
  return (r: Role) => ({ student: t('Student', 'طالب'), owner: t('Property owner', 'صاحب عقار'), admin: t('Admin', 'أدمن') })[r];
}

function Card({ icon, title, body, children }: { icon: IconName; title: string; body: string; children: ReactNode }) {
  return (
    <div className="container" style={{ paddingBlock: '48px 96px' }}>
      <div className="empty" style={{ maxWidth: 560, marginInline: 'auto' }}>
        <span className="gate-ic"><Icon name={icon} size="lg" /></span>
        <h1 className="h3">{title}</h1>
        <p className="muted" style={{ margin: '8px auto 24px', maxWidth: 440 }}>{body}</p>
        <div className="row wrap" style={gap(10, { justifyContent: 'center' })}>{children}</div>
      </div>
    </div>
  );
}

/**
 * Renders `children` only for a signed-in user with the given role.
 * Guests get a sign-in prompt; other roles get a link to their own dashboard.
 */
export function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const { i18n, hydrated, user, sessionError, retrySession } = useApp();
  const { t, href } = i18n;
  const roleLabel = useRoleLabel();
  const signOut = useSignOut();

  if (!hydrated) return <div className="container" style={{ minHeight: '60vh' }} aria-busy="true" />;

  if (!user && sessionError)
    return (
      <Card icon="alert" title={t('We could not check your sign-in', 'مقدرناش نتأكد من تسجيل دخولك')}
        body={t('The server did not answer. You may still be signed in — try again.', 'السيرفر مردّش. ممكن تكون لسه داخل — حاول تاني.')}>
        <button type="button" className="btn btn-primary" onClick={retrySession}>{t('Try again', 'حاول تاني')}</button>
      </Card>
    );

  if (!user)
    return (
      <Card icon={ICON[role]} title={t(`${roleLabel(role)} area`, `مساحة ${roleLabel(role)}`)}
        body={t('Sign in with an account of this type to continue.', 'ادخل بحساب من النوع ده عشان تكمّل.')}>
        <Link href={href('/signin')} className="btn btn-primary"><Icon name="user" size="sm" />{t('Sign in', 'تسجيل الدخول')}</Link>
        {role !== 'admin' && (
          <Link href={href(role === 'owner' ? '/signup?role=owner' : '/signup')} className="btn btn-outline">{t('Create account', 'اعمل حساب')}</Link>
        )}
      </Card>
    );

  if (user.role !== role)
    return (
      <Card icon="lock" title={t(`This area is for ${roleLabel(role).toLowerCase()} accounts`, `المساحة دي لحسابات ${roleLabel(role)}`)}
        body={t(`You’re signed in as ${user.first} (${roleLabel(user.role)}).`, `إنت داخل باسم ${user.first} (${roleLabel(user.role)}).`)}>
        <Link href={href(DASHBOARD_PATH[user.role])} className="btn btn-primary"><Icon name={ICON[user.role]} size="sm" />{t('Go to my dashboard', 'روح للوحتي')}</Link>
        <button type="button" className="btn btn-outline" onClick={signOut}><Icon name="logout" size="sm" />{t('Sign out', 'خروج')}</button>
      </Card>
    );

  return <>{children}</>;
}
