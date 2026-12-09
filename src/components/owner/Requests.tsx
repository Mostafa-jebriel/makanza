'use client';

/* ==========================================================
   Booking & viewing requests (design B2 p-ops.js ROUTES.requests + viewReq).
   A request is not a rental: accepting never creates one.
   ========================================================== */
import Link from 'next/link';
import { REQUEST_KIND, REQUEST_STATUS } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { EmptyState, PageHead } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';
import { OPEN_REQ, RequestCard, useModuleFilter } from './ops/shared';
import { useOps } from './ops/overlays';

const RF = { q: '', kind: '', prop: '', status: 'open', date: '' };
const TABS = ['open', 'new', 'under_review', 'accepted', 'completed', 'rejected', 'cancelled', 'expired', 'no_show', 'all'];

export function OwnerRequests() {
  const { t, lt, num } = useI18n();
  const { db, api, p } = useOwner();
  const ops = useOps();
  const [f, setF] = useModuleFilter(RF);

  const list = db.requests.filter((r) => {
    if (f.kind && r.kind !== f.kind) return false;
    if (f.prop && r.propertyId !== f.prop) return false;
    if (f.status === 'open' && !OPEN_REQ.includes(r.status)) return false;
    if (!['open', 'all'].includes(f.status) && r.status !== f.status) return false;
    if (f.date && r.submittedAt < f.date) return false;
    if (f.q) {
      const q = f.q.toLowerCase(), s = api.stu(r.studentId);
      if (!((s ? s.name.en + s.name.ar : '') + lt(api.prop(r.propertyId)?.name) + r.id).toLowerCase().includes(q)) return false;
    }
    return true;
  }).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const count = (s: string) => s === 'all' ? db.requests.length : s === 'open' ? db.requests.filter((r) => OPEN_REQ.includes(r.status)).length : db.requests.filter((r) => r.status === s).length;

  return (
    <>
      <PageHead title={t('Booking & Viewing Requests', 'طلبات الحجز والمعاينة')} sub={t('Review what students ask for and reply quickly.', 'راجع طلبات الطلبة ورد بسرعة.')} />
      <div className="rule-note"><Icon name="info" /><span>
        <b>{t('A request is not a rental.', 'الطلب مش إيجار.')}</b>{' '}
        {t('Accepting a viewing only confirms the visit. Accepting a booking means you agree in principle — the rental is created separately in “Rentals” after the agreement is signed.', 'قبول المعاينة بيأكد الزيارة بس. وقبول الحجز معناه موافقة مبدئية — والإيجار بيتسجل لوحده من «الإيجارات» بعد إمضاء العقد.')}{' '}
        <Link href={p('rentals')} className="link">{t('Go to Rentals', 'روح للإيجارات')}<Icon name="arrowR" size="xs" /></Link>
      </span></div>
      <div className="status-tabs" role="tablist">
        {TABS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={f.status === s} className={f.status === s ? 'is-on' : ''} onClick={() => setF({ status: s })}>
            {s === 'open' ? t('Open', 'مفتوحة') : s === 'all' ? t('All', 'الكل') : lt(REQUEST_STATUS[s].label)}<span className="n num">{num(count(s))}</span>
          </button>
        ))}
      </div>
      <div className="fbar">
        <div className="search-in"><Icon name="search" />
          <input type="search" value={f.q} onChange={(e) => setF({ q: e.target.value })} placeholder={t('Search student, property or request ID', 'ابحث بالطالب أو العقار أو رقم الطلب')} aria-label={t('Search requests', 'ابحث في الطلبات')} />
        </div>
        <select className="select" value={f.kind} onChange={(e) => setF({ kind: e.target.value })} aria-label={t('Request type', 'نوع الطلب')}>
          <option value="">{t('All types', 'كل الأنواع')}</option>
          <option value="viewing">{lt(REQUEST_KIND.viewing)}</option>
          <option value="booking">{lt(REQUEST_KIND.booking)}</option>
        </select>
        <select className="select" value={f.prop} onChange={(e) => setF({ prop: e.target.value })} aria-label={t('Property', 'العقار')}>
          <option value="">{t('All properties', 'كل العقارات')}</option>
          {db.properties.map((x) => <option key={x.id} value={x.id}>{lt(x.name)}</option>)}
        </select>
        <input className="input" type="date" value={f.date} onChange={(e) => setF({ date: e.target.value })} aria-label={t('Submitted after', 'اتبعت بعد')} title={t('Submitted on or after', 'اتبعت من تاريخ')} />
        <span className="fcount">{t(`${list.length} requests`, `${num(list.length)} طلب`)}</span>
      </div>
      <div id="reqList">
        {list.length ? (
          <div className="rq-cards">
            {list.map((r) => <RequestCard key={r.id} r={r} onView={() => ops.open({ k: 'req', id: r.id })} onStatus={(v) => ops.reqStatus(r, v)} />)}
          </div>
        ) : db.requests.length ? (
          <EmptyState title={t('No requests here', 'مفيش طلبات هنا')} body={t('Change the filters to see other requests.', 'غيّر الفلاتر عشان تشوف طلبات تانية.')}
            action={<button type="button" className="btn btn-outline" onClick={() => setF({ q: '', kind: '', prop: '', status: 'all', date: '' })}>{t('Clear filters', 'امسح الفلاتر')}</button>} />
        ) : (
          <EmptyState title={t('No requests yet', 'مفيش طلبات لسه')} body={t('Viewing and booking requests for your properties will appear here.', 'طلبات المعاينة والحجز لعقاراتك هتظهر هنا.')}
            action={db.properties.length ? undefined : <Link href={p('properties/new')} className="btn btn-primary"><Icon name="plus" size="sm" />{t('Add your first property', 'ضيف أول عقار')}</Link>} />
        )}
      </div>
      {ops.node}
    </>
  );
}
