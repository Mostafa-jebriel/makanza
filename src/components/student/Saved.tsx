'use client';

import Link from 'next/link';
import { byId, type Listing } from '@/lib/data';
import { Icon } from '@/components/Icon';
import { PropertyCard } from '@/components/ui';
import { useApp } from '@/components/providers/AppProvider';
import { EmptyState, PageHead } from '@/components/portal/ui';

/**
 * Saved places (favourites from the public site). Not part of design B2, kept so the website's
 * heart button still has a home; favourites are local, so guests can open it too.
 */
export function Saved() {
  const { i18n, favs, favsError, reloadFavs, hydrated } = useApp();
  const { t, num, href } = i18n;
  const list = [...favs].map(byId).filter((p): p is Listing => !!p);
  const browse = <Link href={href('/search')} className="btn btn-primary"><Icon name="search" size="sm" />{t('Explore places', 'اكتشف الأماكن')}</Link>;

  return (
    <>
      <PageHead
        title={t('Saved places', 'الأماكن المحفوظة')}
        sub={hydrated && !favsError ? t(`${list.length} saved place${list.length === 1 ? '' : 's'} — tap the heart on any listing to add more.`, `${num(list.length)} مكان محفوظ — دوس على القلب في أي إعلان عشان تضيف.`) : undefined}
        actions={list.length > 0 ? browse : undefined}
      />
      {favsError ? (
        <div className="c" role="alert"><EmptyState title={t('We couldn’t load your saved places', 'معرفناش نحمّل الأماكن المحفوظة')} body={t('Check your connection and try again.', 'اتأكد من الاتصال وحاول تاني.')}
          action={<button type="button" className="btn btn-primary" onClick={reloadFavs}>{t('Try again', 'حاول تاني')}</button>} /></div>
      ) : hydrated && list.length === 0 ? (
        <div className="c"><EmptyState title={t('No saved places yet', 'لسه مفيش أماكن محفوظة')} body={t('Save places you like while you search and they’ll appear here.', 'احفظ الأماكن اللي تعجبك وإنت بتدور وهتلاقيها هنا.')} action={browse} /></div>
      ) : (
        <div className="pgrid saved-grid">{list.map((p) => <PropertyCard key={p.id} p={p} />)}</div>
      )}
    </>
  );
}
