'use client';

/* ==========================================================
   Rental management (design B2 p-ops.js ROUTES.rentals + viewRental + newRentalModal).
   Confirmed rentals only — each one recorded after a signed agreement. Accepting a booking
   request never creates a rental.
   ========================================================== */
import { RENTAL_STATUS } from '@/lib/portal/labels';
import { spaceLabel } from '@/lib/owner/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { EmptyState, PageHead, PersonCell, StatusPill } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';
import { activateOnKey, useModuleFilter } from './ops/shared';
import { useOps } from './ops/overlays';

const RTF = { status: '', prop: '' };

export function Rentals() {
  const i = useI18n();
  const { t, lt, num, money } = i;
  const { db, api, fmt } = useOwner();
  const ops = useOps();
  const [f, setF] = useModuleFilter(RTF);

  const list = db.rentals.filter((r) => (!f.status || r.status === f.status) && (!f.prop || r.propertyId === f.prop)).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const paidFor = (rid: string) => db.payments.filter((x) => x.rentalId === rid);
  const props = db.properties.filter((x) => db.rentals.some((r) => r.propertyId === x.id));

  return (
    <>
      <PageHead title={t('Rental Management', 'إدارة الإيجارات')}
        sub={t('Confirmed rentals only — each one recorded after a signed rental agreement.', 'الإيجارات المؤكدة بس — كل واحد بيتسجل بعد إمضاء عقد الإيجار.')}
        actions={<button type="button" className="btn btn-primary" onClick={() => ops.open({ k: 'newRental' })}><Icon name="plus" size="sm" />{t('Record new rental', 'تسجيل إيجار جديد')}</button>} />
      <div className="rule-note"><Icon name="doc" /><span>{t('Rentals are kept separate from requests. Accepting a booking request does not create a rental — record it here once the agreement is signed.', 'الإيجارات منفصلة عن الطلبات. قبول طلب الحجز مش بيعمل إيجار — سجّله هنا بعد إمضاء العقد.')}</span></div>
      <div className="status-tabs" role="tablist">
        {['', 'active', 'upcoming', 'completed', 'cancelled'].map((s) => (
          <button key={s || 'all'} type="button" role="tab" aria-selected={f.status === s} className={f.status === s ? 'is-on' : ''} onClick={() => setF({ status: s })}>
            {s ? lt(RENTAL_STATUS[s].label) : t('All', 'الكل')}<span className="n num">{num(s ? db.rentals.filter((r) => r.status === s).length : db.rentals.length)}</span>
          </button>
        ))}
      </div>
      {props.length > 1 && (
        <div className="fbar">
          <select className="select" value={f.prop} onChange={(e) => setF({ prop: e.target.value })} aria-label={t('Property', 'العقار')}>
            <option value="">{t('All properties', 'كل العقارات')}</option>
            {props.map((x) => <option key={x.id} value={x.id}>{lt(x.name)}</option>)}
          </select>
          <span className="fcount">{t(`${list.length} rentals`, `${num(list.length)} إيجار`)}</span>
        </div>
      )}
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr>
          <th>{t('Tenant', 'الساكن')}</th><th>{t('Property · space', 'العقار · المكان')}</th><th>{t('Start', 'البداية')}</th><th>{t('End', 'النهاية')}</th>
          <th>{t('Rent', 'الإيجار')}</th><th>{t('Deposit', 'التأمين')}</th><th>{t('Payments', 'المدفوعات')}</th><th>{t('Status', 'الحالة')}</th><th><span className="sr-only">{t('Open', 'افتح')}</span></th>
        </tr></thead>
        <tbody>
          {list.length ? list.map((r) => {
            const ps = paidFor(r.id), paid = ps.filter((x) => x.status === 'paid').length, s = api.stu(r.studentId);
            const view = () => ops.open({ k: 'rental', id: r.id });
            return (
              <tr key={r.id} className="clickable" tabIndex={0} onClick={view} onKeyDown={activateOnKey(view)}>
                <td>{s ? <PersonCell p={s} /> : '—'}</td>
                <td><b style={{ color: 'var(--cedar)', fontWeight: 600 }}>{lt(api.prop(r.propertyId)?.name)}</b><br /><small className="muted-s">{spaceLabel(i, api, r)}</small></td>
                <td className="nowrap">{fmt.fdate(r.startDate)}</td>
                <td className="nowrap">{fmt.fdate(r.endDate)}</td>
                <td className="num nowrap" style={{ fontWeight: 600, color: 'var(--cedar)' }}>{money(r.monthlyRent)}</td>
                <td className="num nowrap">{money(r.deposit)}</td>
                <td className="nowrap muted-s">{ps.length ? t(`${paid}/${ps.length} paid`, `${num(paid)}/${num(ps.length)} مدفوع`) : '—'}</td>
                <td><StatusPill map={RENTAL_STATUS} k={r.status} /></td>
                <td><Icon name="chevR" size="sm" /></td>
              </tr>
            );
          }) : (
            <tr><td colSpan={9}>
              <EmptyState title={t('No rentals', 'مفيش إيجارات')} body={t('Record a rental after signing an agreement.', 'سجّل إيجار بعد إمضاء العقد.')}
                action={db.rentals.length ? undefined : <button type="button" className="btn btn-primary" onClick={() => ops.open({ k: 'newRental' })}><Icon name="plus" size="sm" />{t('Record new rental', 'تسجيل إيجار جديد')}</button>} />
            </td></tr>
          )}
        </tbody>
      </table></div>
      {ops.node}
    </>
  );
}
