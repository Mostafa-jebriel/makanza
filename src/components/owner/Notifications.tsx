'use client';

/* Owner notifications (design B2 p-more.js ROUTES.notifications): category chips, unread-only switch,
   mark one / all as read, open → mark read + navigate. */
import { fetchNotificationsPage, readAllNotifications, readNotification } from '@/lib/api/portal';
import { ApiError } from '@/lib/api/client';
import { toOwnerNotif } from '@/lib/owner/sync';
import Link from 'next/link';
import { useState } from 'react';
import { NOTIF_CATEGORY } from '@/lib/portal/labels';
import { Icon, type IconName } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { EmptyState, PageHead } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';

const NCAT_IC: Record<string, [IconName, string]> = {
  booking: ['inbox', 't-terra'], viewing: ['eye', 't-info'], approval: ['verified', 't-saff'], rejection: ['alert', 't-terra'],
  rental: ['doc', 't-cedar'], payment: ['wallet', 't-succ'], maintenance: ['wrench', 't-terra'], system: ['megaphone', 't-cedar'],
};
/** design NF — survives navigation */
const NF = { cat: '', unread: false };

/** Map a stored owner href ("/owner/…", incl. the design's hash names) onto the app's owner routes. */
function ownerPath(h: string) {
  const path = h.replace(/^\/owner\/?/, '');
  return path === 'new-property' ? 'properties/new' : path === 'account-settings' ? 'settings' : path;
}

export function OwnerNotifications() {
  const { t, lt, href } = useI18n();
  const { toast } = useApp();
  const { db, api, actions, fmt } = useOwner();
  const [cat, setCatState] = useState(NF.cat);
  const [unread, setUnreadState] = useState(NF.unread);
  const setCat = (v: string) => { NF.cat = v; setCatState(v); };
  const setUnread = (v: boolean) => { NF.unread = v; setUnreadState(v); };

  const l = db.notifications.filter((n) => (!cat || n.category === cat) && (!unread || !n.read)).sort((a, b) => b.at.localeCompare(a.at));
  const markRead = (id: string) => {
    actions.mutate((d) => {
      const n = d.notifications.find((x) => x.id === id);
      if (n && !n.read) { n.read = true; if (d.notifMeta) d.notifMeta.unread = Math.max(0, d.notifMeta.unread - 1); }
    });
    void readNotification(id).catch(() => actions.reload());
  };
  // `read-all` covers every page on the server; the success message waits for it.
  const readAll = () => {
    actions.mutate((d) => { d.notifications.forEach((n) => { n.read = true; }); if (d.notifMeta) d.notifMeta.unread = 0; });
    readAllNotifications().then(
      () => toast(t('All notifications marked as read', 'كل الإشعارات اتعلمت كمقروءة'), 'checks'),
      (e: unknown) => { void actions.reload(); toast(e instanceof ApiError ? e.message : t('Could not mark notifications as read', 'مقدرناش نعلّم الإشعارات كمقروءة'), 'alert'); },
    );
  };
  const meta = db.notifMeta;
  const [more, setMore] = useState(false);
  const loadMore = () => {
    if (!meta) return;
    setMore(true);
    fetchNotificationsPage(meta.page + 1).then(({ items, meta: next }) => actions.mutate((d) => {
      const have = new Set(d.notifications.map((n) => n.id));
      d.notifications.push(...items.filter((n) => !have.has(n.id)).map((n) => toOwnerNotif(n, Number(d.owner.id))));
      d.notifMeta = next;
    }), (e: unknown) => toast(e instanceof ApiError ? e.message : t('Could not load older notifications', 'مقدرناش نحمّل الإشعارات الأقدم'), 'alert'))
      .finally(() => setMore(false));
  };

  return (
    <>
      <PageHead
        title={t('Notifications', 'الإشعارات')}
        sub={t('Requests, approvals, rentals, payments and maintenance — all in one place.', 'الطلبات والموافقات والإيجارات والمدفوعات والصيانة — في مكان واحد.')}
        actions={<button type="button" className="btn btn-outline" onClick={readAll} disabled={!api.counts().notifications}><Icon name="checks" size="sm" />{t('Mark all as read', 'علّم الكل كمقروء')}</button>}
      />
      <div className="fbar">
        <button type="button" className={`chip chip-sm ${!cat ? 'is-on' : ''}`} aria-pressed={!cat} onClick={() => setCat('')}>{t('All', 'الكل')}</button>
        {Object.keys(NOTIF_CATEGORY).map((c) => (
          <button key={c} type="button" className={`chip chip-sm ${cat === c ? 'is-on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{lt(NOTIF_CATEGORY[c])}</button>
        ))}
        <label className="row" style={{ ['--gap' as string]: '10px', marginInlineStart: 'auto', cursor: 'pointer' }}>
          <span className="switch"><input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} /></span>{t('Unread only', 'غير المقروء بس')}
        </label>
      </div>
      <div className="stack" style={{ ['--gap' as string]: '8px' }}>
        {l.length ? l.map((n) => {
          const [ic, tone] = NCAT_IC[n.category] ?? ['bell', 't-cedar'];
          return (
            <div key={n.id} className={`nt ${n.read ? '' : 'unread'}`}>
              <span className={`nt-ic ${tone}`}><Icon name={ic} /></span>
              <div style={{ flex: 1, minWidth: 0, paddingInlineEnd: 20 }}>
                <div className="row wrap" style={{ ['--gap' as string]: '8px' }}>
                  <b style={{ color: 'var(--cedar)' }}>{lt(n.title)}</b>
                  <span className="pill tone-muted" style={{ height: 22 }}>{lt(NOTIF_CATEGORY[n.category]) || n.category}</span>
                </div>
                <p style={{ fontSize: 14.5, margin: '3px 0 6px' }}>{lt(n.body)}</p>
                <div className="row wrap" style={{ ['--gap' as string]: '12px' }}>
                  <small className="muted-s">{fmt.rel(n.at)}</small>
                  {n.href && (
                    <Link href={href('/owner/' + ownerPath(n.href)).replace(/\/$/, '')} className="link" style={{ fontSize: 13.5 }} onClick={() => !n.read && markRead(n.id)}>
                      {t('Open', 'افتح')}<Icon name="arrowR" size="xs" />
                    </Link>
                  )}
                  {!n.read && (
                    <button type="button" className="link" style={{ fontSize: 13.5, color: 'var(--olive)' }} onClick={() => markRead(n.id)}>
                      <Icon name="check" size="xs" />{t('Mark as read', 'علّم كمقروء')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        }) : <EmptyState title={t('You’re all caught up', 'مفيش جديد')} body={t('No notifications in this view.', 'مفيش إشعارات هنا.')} />}
      </div>
      {meta && meta.page < meta.lastPage && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button type="button" className={`btn btn-outline ${more ? 'is-loading' : ''}`} onClick={loadMore} disabled={more}>{t(`Load older notifications (${meta.total - db.notifications.length} more)`, `حمّل إشعارات أقدم (${meta.total - db.notifications.length} كمان)`)}</button>
        </div>
      )}
    </>
  );
}
