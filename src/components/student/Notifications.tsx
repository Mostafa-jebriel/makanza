'use client';

/* ==========================================================
   Notifications (design B2 p-account.js): 7 categories, read/unread per item, mark all as read,
   unread-only toggle; "Open" marks the item read and goes to the linked record.
   ========================================================== */
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { NOTIF_CAT } from '@/lib/student/seed';
import type { NotifCat } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { ApiError } from '@/lib/api/client';
import { usePortal } from '@/components/portal/StudentPortal';
import { EmptyState, PageHead } from '@/components/portal/ui';

/** Design NF — kept for the session like the prototype. */
const NF: { cat: NotifCat | ''; unread: boolean } = { cat: '', unread: false };
const gap = (g: string) => ({ '--gap': g }) as CSSProperties;

export function Notifications() {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { api, db, actions, fmt, p } = usePortal();
  const [f, setF] = useState(() => ({ ...NF }));
  const set = (patch: Partial<typeof NF>) => { Object.assign(NF, patch); setF({ ...NF }); };

  const all = api.notifications();
  const l = all.filter((n) => (!f.cat || n.cat === f.cat) && (!f.unread || !n.read));
  const anyUnread = api.unreadCount() > 0;
  const readAll = () => actions.readAll().then(
    () => toast(t('All marked as read', 'كله اتعلم مقروء'), 'checks'),
    (e: unknown) => toast(e instanceof ApiError ? e.message : t('Could not mark notifications as read', 'مقدرناش نعلّم الإشعارات كمقروءة'), 'alert'),
  );
  const meta = db.notifMeta;
  const [more, setMore] = useState(false);
  const loadMore = () => {
    setMore(true);
    actions.loadMoreNotifications()
      .catch((e: unknown) => toast(e instanceof ApiError ? e.message : t('Could not load older notifications', 'مقدرناش نحمّل الإشعارات الأقدم'), 'alert'))
      .finally(() => setMore(false));
  };

  return (
    <>
      <PageHead title={t('Notifications', 'الإشعارات')}
        sub={t('Rent reminders, payment updates, maintenance and messages from your landlord.', 'تذكير الإيجار وتحديثات الدفع والصيانة ورسايل المالك.')}
        actions={<button type="button" className="btn btn-outline" onClick={readAll} disabled={!anyUnread}><Icon name="checks" size="sm" />{t('Mark all as read', 'علّم الكل كمقروء')}</button>} />
      <div className="fbar" role="group" aria-label={t('Filter notifications', 'فلترة الإشعارات')}>
        <button type="button" className={`chip chip-sm ${!f.cat ? 'is-on' : ''}`} aria-pressed={!f.cat} onClick={() => set({ cat: '' })}>{t('All', 'الكل')}</button>
        {(Object.entries(NOTIF_CAT) as [NotifCat, (typeof NOTIF_CAT)[NotifCat]][]).map(([k, [lab]]) => (
          <button key={k} type="button" className={`chip chip-sm ${f.cat === k ? 'is-on' : ''}`} aria-pressed={f.cat === k} onClick={() => set({ cat: k })}>{lt(lab)}</button>
        ))}
        <label className="row" style={{ ...gap('10px'), marginInlineStart: 'auto', cursor: 'pointer' }}>
          <span className="switch"><input type="checkbox" checked={f.unread} onChange={(e) => set({ unread: e.target.checked })} /></span>
          {t('Unread only', 'غير المقروء بس')}
        </label>
      </div>
      <div className="stack" style={gap('8px')}>
        {l.length ? l.map((n) => {
          const [lab, ic, tone] = NOTIF_CAT[n.cat];
          return (
            <div key={n.id} className={`nt ${n.read ? '' : 'unread'}`}>
              <span className={`nt-ic ${tone}`}><Icon name={ic} /></span>
              <div style={{ flex: 1, minWidth: 0, paddingInlineEnd: 20 }}>
                <div className="row wrap" style={gap('8px')}>
                  <b style={{ color: 'var(--cedar)' }}>{lt(n.title)}</b>
                  <span className="pill tone-muted" style={{ height: 22 }}>{lt(lab)}</span>
                  {!n.read && <span className="sr-only">{t('Unread', 'غير مقروء')}</span>}
                </div>
                <p style={{ fontSize: 14.5, margin: '3px 0 6px' }}>{lt(n.body)}</p>
                <div className="row wrap" style={gap('12px')}>
                  <small className="muted-s">{fmt.fdate(n.at, { day: 'numeric', month: 'short', year: 'numeric' })} · {fmt.rel(n.at)}</small>
                  {n.link && (
                    <Link href={p(n.link)} className="link" style={{ fontSize: 13.5 }} onClick={() => { if (!n.read) actions.setNotifRead(n.id); }}>
                      {t('Open', 'افتح')}<Icon name="arrowR" size="xs" />
                    </Link>
                  )}
                  {/* The API cannot mark a notification unread, so only "mark as read" is offered. */}
                  {!n.read && <button type="button" className="link" style={{ fontSize: 13.5, color: 'var(--olive)' }} onClick={() => actions.setNotifRead(n.id)}><Icon name="check" size="xs" />{t('Mark as read', 'علّم كمقروء')}</button>}
                </div>
              </div>
            </div>
          );
        }) : <EmptyState title={t('You’re all caught up', 'مفيش جديد')} body={t('No notifications in this view.', 'مفيش إشعارات هنا.')} />}
      </div>
      {meta && meta.page < meta.lastPage && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button type="button" className={`btn btn-outline ${more ? 'is-loading' : ''}`} onClick={loadMore} disabled={more}>{t(`Load older notifications (${meta.total - all.length} more)`, `حمّل إشعارات أقدم (${meta.total - all.length} كمان)`)}</button>
        </div>
      )}
    </>
  );
}
