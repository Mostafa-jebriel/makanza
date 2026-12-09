'use client';

/* ==========================================================
   Properties · Requests & Bookings · Rentals (design admin/src/a-props.js + handlers in a-main.js).
   ========================================================== */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo } from 'react';
import { PTYPE, UNIVERSITY } from '@/lib/admin/data';
import { GENDER, OWNER_ST, PROP_ST } from '@/lib/admin/labels';
import type { PropChecklist, Property, Rental, Request } from '@/lib/admin/types';
import { AREA, BED_STATUS, FACILITY, OWNER_TYPE, RENTAL_STATUS, REQUEST_KIND, REQUEST_STATUS } from '@/lib/portal/labels';
import { Icon } from '@/components/Icon';
import { imgSrc } from '@/lib/listing';
import { EmptyState, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable, type DataTableColumn } from '../DataTable';
import { Back, KV, MockTag, Person, Section } from '../ui';
import { APropCell, PriceText, areaFilter, typeFilter, useExportLog } from '../props/common';
import { rentalOfReq, useRecordDrawers } from '../props/drawers';
import { usePropActions } from '../props/actions';
import { LiveOwnershipQueue } from '../props/LiveOwnership';

const G8 = { ['--gap' as string]: '8px' };
const G20 = { ['--gap' as string]: '20px' };

/* ---------- properties ---------- */
export function AdminProperties() {
  return <Suspense fallback={null}><PropertiesInner /></Suspense>;
}
type PRow = Property & { _o: { total: number; occ: number; res: number; free: number } };
function PropertiesInner() {
  const i18n = useI18n();
  const { t, lt, num } = i18n;
  const { db, api, p, fmt } = useAdmin();
  const router = useRouter();
  const sp = useSearchParams();
  const onExport = useExportLog();
  const P = db.properties;
  const rows = useMemo<PRow[]>(() => P.map((x) => ({ ...x, _o: api.occOf(x.id) })), [P, api]);
  const ownName = (x: Property) => lt(api.own(x.ownerId)?.name);
  const cols: DataTableColumn<PRow>[] = [
    { key: 'name', header: t('Property', 'العقار'), render: (x) => <APropCell p={x} sub={`${lt(PTYPE[x.type])} · ${lt(AREA[x.area])}`} />, sortValue: (x) => lt(x.name), csv: (x) => lt(x.name) },
    { key: 'owner', header: t('Owner', 'المالك'), render: ownName, sortValue: ownName },
    { key: 'units', header: t('Rooms / beds', 'أوض / سراير'), render: (x) => <span className="num">{num(api.roomsOf(x.id).length)} / {num(x._o.total)}</span>, sortValue: (x) => x._o.total, csv: (x) => `${api.roomsOf(x.id).length}/${x._o.total}` },
    { key: 'occ', header: t('Occupancy', 'الإشغال'), render: (x) => x.status === 'published'
      ? <><div className="occ-mini"><i style={{ width: `${x._o.occ / (x._o.total || 1) * 100}%` }} /></div><small className="muted-s num">{num(x._o.occ)}/{num(x._o.total)}</small></>
      : <span className="muted-s">—</span>, sortValue: (x) => x._o.occ / (x._o.total || 1), csv: (x) => x._o.occ },
    { key: 'price', header: t('Price', 'السعر'), render: (x) => <PriceText p={x} />, sortValue: (x) => x.price, csv: (x) => x.price },
    { key: 'status', header: t('Status', 'الحالة'), render: (x) => <StatusPill map={PROP_ST} k={x.status} />, sortValue: (x) => x.status, csv: (x) => lt(PROP_ST[x.status].label) },
    { key: 'date', header: t('Submitted', 'اتقدّم'), render: (x) => <span className="muted-s">{fmt.fdate(x.createdAt)}</span>, sortValue: (x) => x.createdAt, csv: (x) => x.createdAt },
  ];
  return (
    <>
      <PageHead title={t('Properties', 'العقارات')} sub={t('Review, approve and monitor every listing. Hierarchy: Property → Rooms → Beds.', 'راجع ووافق وتابع كل إعلان. الترتيب: عقار ← أوض ← سراير.')} actions={<MockTag />} />
      <LiveOwnershipQueue />
      <div className="stats">
        <StatCard icon="building" tone="t-cedar" value={num(P.length)} label={t('All properties', 'كل العقارات')} />
        <StatCard icon="clock" tone="t-saff" value={num(P.filter((x) => x.status === 'pending').length)} label={t('Pending approval', 'مستنية موافقة')} href={p('properties?tab=pending')} />
        <StatCard icon="verified" tone="t-succ" value={num(P.filter((x) => x.status === 'published').length)} label={t('Approved & live', 'موافق عليها ونشطة')} />
        <StatCard icon="bed" tone="t-terra" value={num(db.beds.filter((b) => b.status === 'available' && api.prop(b.propertyId)?.status === 'published').length)} label={t('Available beds (live)', 'سراير متاحة (نشطة)')} />
      </div>
      <DataTable<PRow> id="props" rows={rows} rowKey={(x) => x.id} columns={cols} exportName="properties" onExport={onExport}
        tab={sp.get('tab') ?? undefined}
        placeholder={t('Search property, owner or ID…', 'دوّر بالعقار أو المالك أو الكود…')}
        search={(x) => { const o = api.own(x.ownerId); return `${x.name.en} ${x.name.ar} ${x.id} ${o?.name.en} ${o?.name.ar}`; }}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'pending', label: t('Pending', 'مستنية'), test: (x) => x.status === 'pending' },
          { value: 'published', label: t('Approved', 'موافق عليها'), test: (x) => x.status === 'published' },
          { value: 'rejected', label: t('Rejected', 'مرفوضة'), test: (x) => x.status === 'rejected' },
          { value: 'suspended', label: t('Suspended', 'موقوفة'), test: (x) => x.status === 'suspended' },
          { value: 'available', label: t('Has availability', 'فيها أماكن'), test: (x) => x.status === 'published' && x._o.free > 0 },
          { value: 'occupied', label: t('Fully occupied', 'مليانة'), test: (x) => x.status === 'published' && x._o.free === 0 },
        ]}
        filters={[
          typeFilter<PRow>(i18n, (x) => x.type),
          areaFilter<PRow>(i18n, db.areas, (x) => x.area),
          { key: 'uni', label: t('Any university', 'أي جامعة'), options: db.unis.filter((u) => u.status === 'active').map((u) => [u.id, lt(u.name)]), test: (x, v) => x.university === v },
        ]}
        dateFilter={{ label: t('Submitted', 'اتقدّم'), get: (x) => x.createdAt }}
        onRowClick={(x) => router.push(p('properties/' + x.id))} />
    </>
  );
}

/* ---------- property detail ---------- */
export function AdminPropertyDetail({ id }: { id: string }) {
  const i18n = useI18n();
  const { t, lt, num } = i18n;
  const { db, api, p, fmt, actions } = useAdmin();
  const pa = usePropActions();
  const dr = useRecordDrawers();
  const pr = api.prop(id);
  if (!pr) return <EmptyState title={t('Property not found', 'العقار مش موجود')} body="" />;
  const o = api.own(pr.ownerId), rooms = api.roomsOf(id), oc = api.occOf(id);
  const rq = db.requests.filter((r) => r.propertyId === id).sort((a, b) => b.at.localeCompare(a.at));
  const rs = db.rentals.filter((r) => r.propertyId === id).sort((a, b) => b.start.localeCompare(a.start));
  const acts = pr.status === 'pending' ? <>
    <button type="button" className="btn btn-ghost btn-sm" onClick={() => pa.reject(id)}><Icon name="close" size="sm" />{t('Reject', 'ارفض')}</button>
    <button type="button" className="btn btn-primary btn-sm" onClick={() => pa.approve(id)}><Icon name="check" size="sm" />{t('Approve & publish', 'وافق وانشر')}</button>
  </> : pr.status === 'published' ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => pa.suspend(id)}><Icon name="pause" size="sm" />{t('Suspend listing', 'أوقف الإعلان')}</button>
    : pr.status === 'suspended' ? <button type="button" className="btn btn-outline btn-sm" onClick={() => pa.reinstate(id)}><Icon name="play" size="sm" />{t('Reinstate', 'رجّعه')}</button>
      : <button type="button" className="btn btn-outline btn-sm" onClick={() => pa.reopen(id)}><Icon name="refresh" size="sm" />{t('Move back to review', 'رجّعه للمراجعة')}</button>;
  const setCk = (k: keyof PropChecklist, v: boolean) => actions.mutate((d) => { const x = d.properties.find((y) => y.id === id); if (x?.checklist) x.checklist[k] = v; });
  const ckItems: [keyof PropChecklist, string][] = [
    ['photos', t('Photos clear & match address', 'الصور واضحة ومطابقة للعنوان')], ['docs', t('Ownership / authorization document', 'مستند الملكية أو التفويض')],
    ['location', t('Location pin verified', 'مكان الخريطة متأكد منه')], ['pricing', t('Pricing complete per room / bed', 'الأسعار كاملة لكل أوضة / سرير')],
  ];
  const area = db.areas.find((a) => a.id === pr.area), city = db.cities.find((c) => c.id === area?.city);
  return (
    <>
      <Back href={p('properties')}>{t('All properties', 'كل العقارات')}</Back>
      <div className="phead">
        <div><h1>{lt(pr.name)}</h1><div className="row wrap" style={G8}><StatusPill map={PROP_ST} k={pr.status} /><span className="muted-s">{lt(PTYPE[pr.type])} · {lt(AREA[pr.area])} · <code>{pr.id}</code></span></div></div>
        <div className="row wrap" style={G8}>{acts}</div>
      </div>
      {pr.reviewNote && <div className="alert-b"><Icon name="info" size="sm" /><div><b>{t('Reviewer note', 'ملاحظة المراجع')}</b><p>{lt(pr.reviewNote)}</p></div></div>}
      <div className="pgal">
        {pr.photos.map((ph, k) => (
          <button key={k} type="button" className={k ? '' : 'big'} onClick={() => pa.photo(ph)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc(ph)} alt={`${t('Property photo', 'صورة العقار')} ${k + 1}`} />
          </button>
        ))}
      </div>
      <div className="grid-side">
        <div className="stack" style={G20}>
          {pr.status === 'pending' && (
            <Section title={t('Review checklist', 'قايمة المراجعة')} sub={t('Tick each item before approving', 'علّم كل بند قبل الموافقة')}>
              {pr.checklist && <div className="ckl">{ckItems.map(([k, l]) => (
                <label key={k} className="ck"><input type="checkbox" checked={!!pr.checklist?.[k]} onChange={(e) => setCk(k, e.target.checked)} /><span>{l}</span></label>
              ))}</div>}
            </Section>
          )}
          <Section title={t('Property information', 'بيانات العقار')}>
            <KV rows={[
              [t('Type', 'النوع'), lt(PTYPE[pr.type])], [t('For', 'لـ'), lt(GENDER[pr.gender])], [t('Near', 'قريب من'), lt(UNIVERSITY[pr.university])],
              [t('Location', 'المكان'), `${lt(AREA[pr.area])}, ${lt(city?.name)}`], [t('Pricing', 'التسعير'), <PriceText key="pt" p={pr} />],
              [t('Availability', 'الإتاحة'), `${num(oc.free)} ${t('available', 'متاح')} · ${num(oc.res)} ${t('reserved', 'محجوز')} · ${num(oc.occ)} ${t('occupied', 'مشغول')}`],
              [t('Submitted', 'اتقدّم'), fmt.fdate(pr.createdAt)],
            ]} />
          </Section>
          <Section title={t('Owner', 'المالك')} actions={o && <Link className="link" href={p('owners/' + o.id)}>{t('Profile', 'الملف')}<Icon name="arrowR" size="xs" /></Link>}>
            <Person u={o} sub={o ? lt(OWNER_TYPE[o.type]) : ''} />
            {o && <div style={{ marginTop: 10 }}><StatusPill map={OWNER_ST} k={o.status} /></div>}
          </Section>
          <Section title={t('Amenities', 'المميزات')}>
            <div className="chips-s">{pr.amenities.length ? pr.amenities.map((a) => <span key={a}>{lt(FACILITY[a])}</span>) : <span className="muted-s">—</span>}</div>
          </Section>
        </div>
        <div className="stack" style={G20}>
          <Section title={t('Rooms & beds', 'الأوض والسراير')} sub={t(`${num(rooms.length)} rooms · ${num(oc.total)} beds`, `${num(rooms.length)} أوض · ${num(oc.total)} سرير`)}>
            <div className="rtree">{rooms.map((r) => (
              <div key={r.id} className="rt-r">
                <div className="rt-h"><Icon name="door" size="sm" /><b>{lt(r.name)}</b><small className="muted-s">{r.kind === 'private' ? t('Private', 'فردي') : t('Shared', 'مشترك')} · {num(r.beds)} {t('bed(s)', 'سرير')}</small></div>
                <div className="rt-b">{db.beds.filter((b) => b.roomId === r.id).map((b) => (
                  <span key={b.id} className={`bedchip bc-${b.status}`} title={lt(BED_STATUS[b.status].label)}><Icon name="bed" size="xs" />{b.label}<i>{lt(BED_STATUS[b.status].label)}</i></span>
                ))}</div>
              </div>
            ))}</div>
          </Section>
          <Section title={t('Related requests', 'الطلبات المرتبطة')} sub={t('Viewing and booking requests — not rentals', 'طلبات معاينة وحجز — مش إيجارات')}>
            {rq.length ? <div className="mini-list">{rq.slice(0, 8).map((r) => (
              <button key={r.id} type="button" className="ml-i" onClick={() => dr.openReq(r.id)}>
                <Person u={api.stu(r.studentId)} sub={`${lt(REQUEST_KIND[r.kind])} · ${fmt.fdate(r.at.slice(0, 10))}`} />
                <span className="ml-r"><StatusPill map={REQUEST_STATUS} k={r.status} /></span>
              </button>
            ))}</div> : <p className="muted-s">{t('No requests yet.', 'مفيش طلبات لسه.')}</p>}
          </Section>
          <Section title={t('Rental records', 'عقود الإيجار')}>
            {rs.length ? <div className="mini-list">{rs.map((r) => (
              <button key={r.id} type="button" className="ml-i" onClick={() => dr.openRental(r.id)}>
                <Person u={api.stu(r.studentId)} sub={`${r.ref} · ${api.unitText(i18n, r)}`} />
                <span className="ml-r"><StatusPill map={RENTAL_STATUS} k={r.status} /><small className="muted-s">{fmt.fdate(r.start, { month: 'short', year: '2-digit' })} → {fmt.fdate(r.end, { month: 'short', year: '2-digit' })}</small></span>
              </button>
            ))}</div> : <p className="muted-s">{t('No rental records.', 'مفيش عقود.')}</p>}
          </Section>
        </div>
      </div>
      {pa.node}
      {dr.node}
    </>
  );
}

/* ---------- requests ---------- */
export function AdminRequests() {
  return <Suspense fallback={null}><RequestsInner /></Suspense>;
}
function useOpenParam(open: (id: string) => void, exists: (id: string) => boolean) {
  const sp = useSearchParams();
  const id = sp.get('open');
  useEffect(() => { if (id && exists(id)) open(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
}
function RequestsInner() {
  const i18n = useI18n();
  const { t, lt, num } = i18n;
  const { db, api, p, fmt } = useAdmin();
  const sp = useSearchParams();
  const onExport = useExportLog();
  const dr = useRecordDrawers();
  useOpenParam(dr.openReq, (id) => db.requests.some((r) => r.id === id));
  const R = db.requests;
  const pc = api.pendingConfirmations();
  const pcIds = new Set(pc.map((r) => r.id));
  const sName = (r: Request) => lt(api.stu(r.studentId)?.name);
  const pName = (r: Request) => lt(api.prop(r.propertyId)?.name);
  const cols: DataTableColumn<Request>[] = [
    { key: 'id', header: t('Request', 'الطلب'), render: (r) => <div className="cell-sub"><b><code>{r.id}</code></b><small>{lt(REQUEST_KIND[r.kind])}</small></div>, sortValue: (r) => r.id, csv: (r) => `${r.id} ${r.kind}` },
    { key: 'stu', header: t('Student', 'الطالب'), render: (r) => { const s = api.stu(r.studentId); return <Person u={s} sub={s ? lt(UNIVERSITY[s.university]) : ''} />; }, sortValue: sName, csv: sName },
    { key: 'prop', header: t('Property · owner', 'العقار · المالك'), render: (r) => <div className="cell-sub"><b>{pName(r)}</b><small>{lt(api.own(r.ownerId)?.name)}</small></div>, sortValue: pName, csv: pName },
    { key: 'at', header: t('Sent', 'اتبعت'), render: (r) => <span className="muted-s">{fmt.fdate(r.at.slice(0, 10))}</span>, sortValue: (r) => r.at, csv: (r) => r.at },
    { key: 'status', header: t('Status', 'الحالة'), render: (r) => <StatusPill map={REQUEST_STATUS} k={r.status} />, sortValue: (r) => r.status, csv: (r) => lt(REQUEST_STATUS[r.status]?.label) },
    { key: 'rec', header: t('Rental record', 'عقد الإيجار'), render: (r) => {
      const x = rentalOfReq(db, r);
      return x ? <span className="rec-y"><Icon name="doc" size="xs" />{x.ref}</span>
        : r.kind === 'viewing' ? <span className="muted-s">{t('n/a — viewing', 'لا ينطبق — معاينة')}</span>
          : r.status === 'accepted' ? <span className="rec-n">{t('Not recorded yet', 'لسه ما اتسجلش')}</span> : <span className="muted-s">—</span>;
    }, sortValue: (r) => (rentalOfReq(db, r) ? 1 : 0), csv: (r) => rentalOfReq(db, r)?.ref || '' },
  ];
  return (
    <>
      <PageHead title={t('Requests & bookings', 'الطلبات والحجوزات')} sub={t('Student interest in properties. Owners accept or decline; admins monitor and step in when needed.', 'اهتمام الطلاب بالعقارات. المالك بيقبل أو يرفض؛ والأدمن بيتابع ويتدخل لو لزم.')} actions={<MockTag />} />
      <div className="rule-b"><span><Icon name="info" /></span><div><b>{t('A request is not a rental.', 'الطلب مش إيجار.')}</b> {t('Viewing requests never create rentals. An accepted booking only counts once the owner records an actual rental record — until then it shows as “pending confirmation”.', 'طلبات المعاينة عمرها ما بتعمل إيجار. والحجز المقبول بيتحسب بس لما المالك يسجّل عقد إيجار فعلي — لحد كده بيظهر "مستني تأكيد".')}</div></div>
      <div className="stats">
        <StatCard icon="eye" tone="t-saff" value={num(R.filter((r) => r.kind === 'viewing').length)} label={t('Viewing requests', 'طلبات معاينة')} />
        <StatCard icon="inbox" tone="t-cedar" value={num(R.filter((r) => r.kind === 'booking').length)} label={t('Booking requests', 'طلبات حجز')} />
        <StatCard icon="clock" tone="t-terra" value={num(pc.length)} label={t('Accepted · no rental record', 'مقبولة · من غير عقد')} href={p('requests?tab=pc')} />
        <StatCard icon="doc" tone="t-succ" value={num(R.filter((r) => rentalOfReq(db, r)).length)} label={t('Became rental records', 'بقت عقود إيجار')} />
      </div>
      <DataTable<Request> id="reqs" rows={R} rowKey={(r) => r.id} columns={cols} exportName="requests" onExport={onExport}
        tab={sp.get('tab') ?? undefined}
        placeholder={t('Search request ID, student or property…', 'دوّر برقم الطلب أو الطالب أو العقار…')}
        search={(r) => { const s = api.stu(r.studentId), x = api.prop(r.propertyId); return `${r.id} ${s?.name.en} ${s?.name.ar} ${x?.name.en} ${x?.name.ar}`; }}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'viewing', label: t('Viewing', 'معاينة'), test: (r) => r.kind === 'viewing' },
          { value: 'booking', label: t('Booking', 'حجز'), test: (r) => r.kind === 'booking' },
          { value: 'open', label: t('Awaiting owner', 'مستنية المالك'), test: (r) => r.status === 'new' || r.status === 'under_review' },
          { value: 'pc', label: t('Pending confirmation', 'مستنية تأكيد'), test: (r) => pcIds.has(r.id) },
          { value: 'closed', label: t('Closed', 'مقفولة'), test: (r) => ['rejected', 'cancelled', 'expired'].includes(r.status) },
        ]}
        filters={[
          { key: 'status', label: t('Any status', 'أي حالة'), options: Object.entries(REQUEST_STATUS).map(([k, v]) => [k, lt(v.label)]), test: (r, v) => r.status === v },
          areaFilter<Request>(i18n, db.areas, (r) => api.prop(r.propertyId)?.area),
        ]}
        dateFilter={{ label: t('Sent', 'اتبعت'), get: (r) => r.at }}
        onRowClick={(r) => dr.openReq(r.id)} />
      {dr.node}
    </>
  );
}

/* ---------- rentals ---------- */
export function AdminRentals() {
  return <Suspense fallback={null}><RentalsInner /></Suspense>;
}
function RentalsInner() {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, fmt, canFinance } = useAdmin();
  const sp = useSearchParams();
  const onExport = useExportLog();
  const dr = useRecordDrawers();
  useOpenParam(dr.openRental, (id) => !!api.rental(id));
  const fin = canFinance(), R = db.rentals;
  const sName = (r: Rental) => lt(api.stu(r.studentId)?.name);
  const pName = (r: Rental) => lt(api.prop(r.propertyId)?.name);
  const cols: DataTableColumn<Rental>[] = [
    { key: 'ref', header: t('Ref', 'الرقم'), render: (r) => <code>{r.ref}</code>, sortValue: (r) => r.ref, csv: (r) => r.ref },
    { key: 'stu', header: t('Student', 'الطالب'), render: (r) => <Person u={api.stu(r.studentId)} sub="" />, sortValue: sName, csv: sName },
    { key: 'prop', header: t('Property · unit', 'العقار · الوحدة'), render: (r) => <div className="cell-sub"><b>{pName(r)}</b><small>{api.unitText(i18n, r)} · {lt(api.own(r.ownerId)?.name)}</small></div>, sortValue: pName, csv: pName },
    { key: 'start', header: t('Start', 'البداية'), render: (r) => fmt.fdate(r.start), sortValue: (r) => r.start, csv: (r) => r.start },
    { key: 'end', header: t('End', 'النهاية'), render: (r) => fmt.fdate(r.end), sortValue: (r) => r.end, csv: (r) => r.end },
    ...(fin ? [{ key: 'rent', header: t('Monthly rent', 'الإيجار الشهري'), render: (r: Rental) => <span className="num">{money(r.rent)}</span>, sortValue: (r: Rental) => r.rent, csv: (r: Rental) => r.rent }] : []),
    { key: 'status', header: t('Status', 'الحالة'), render: (r) => <StatusPill map={RENTAL_STATUS} k={r.status} />, sortValue: (r) => r.status, csv: (r) => lt(RENTAL_STATUS[r.status]?.label) },
  ];
  return (
    <>
      <PageHead title={t('Rentals', 'الإيجارات')} sub={t('Actual rental records only. Nothing here is created from an accepted request automatically.', 'سجلات إيجار فعلية بس. مفيش حاجة هنا بتتعمل أوتوماتيك من طلب مقبول.')} actions={<MockTag />} />
      <div className="stats">
        <StatCard icon="home" tone="t-succ" value={num(R.filter((r) => r.status === 'active').length)} label={t('Active', 'نشطة')} />
        <StatCard icon="calendar" tone="t-saff" value={num(R.filter((r) => r.status === 'upcoming').length)} label={t('Upcoming', 'قادمة')} />
        <StatCard icon="check" tone="t-cedar" value={num(R.filter((r) => r.status === 'completed').length)} label={t('Completed', 'منتهية')} />
        <StatCard icon="close" tone="t-terra" value={num(R.filter((r) => r.status === 'cancelled').length)} label={t('Cancelled', 'ملغية')} />
      </div>
      <DataTable<Rental> id="rentals" rows={R} rowKey={(r) => r.id} columns={cols} exportName="rentals" onExport={onExport}
        tab={sp.get('tab') ?? undefined}
        placeholder={t('Search ref, student, owner or property…', 'دوّر بالرقم أو الطالب أو المالك أو العقار…')}
        search={(r) => { const s = api.stu(r.studentId), o = api.own(r.ownerId), x = api.prop(r.propertyId); return `${r.ref} ${r.id} ${s?.name.en} ${s?.name.ar} ${o?.name.en} ${o?.name.ar} ${x?.name.en} ${x?.name.ar}`; }}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(RENTAL_STATUS).map(([k, v]) => ({ value: k, label: lt(v.label), test: (r: Rental) => r.status === k }))]}
        filters={[typeFilter<Rental>(i18n, (r) => api.prop(r.propertyId)?.type), areaFilter<Rental>(i18n, db.areas, (r) => api.prop(r.propertyId)?.area)]}
        dateFilter={{ label: t('Starts', 'بيبدأ'), get: (r) => r.start }}
        onRowClick={(r) => dr.openRental(r.id)} />
      {dr.node}
    </>
  );
}
