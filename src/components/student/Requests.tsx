'use client';

/* ==========================================================
   My Requests · Request details (design B2 p-req.js).
   A request is not a rental: accepted viewings/bookings are explained as such.
   ========================================================== */
import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { AREA, REQUEST_KIND, REQUEST_STATUS } from '@/lib/portal/labels';
import type { PortalRequest } from '@/lib/student/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { BackLink, EmptyState, PageHead, Pill, PropCell, StatusPill, propImg } from '@/components/portal/ui';
import { KV } from './req/shared';
import { tenantBooking } from '@/lib/api/bookings';
import { ApiError } from '@/lib/api/client';
import { bookingRequest } from '@/lib/student/sync';

const gap = (v: string) => ({ ['--gap' as string]: v }) as CSSProperties;

/* Filters survive navigation to a request and back (design module-level RF). */
interface RFState { status: string; kind: string; q: string }
const RF0: RFState = { status: 'all', kind: '', q: '' };
let RF: RFState = { ...RF0 };
const TABS = ['all', 'open', 'new', 'under_review', 'accepted', 'completed', 'rejected', 'cancelled', 'expired', 'no_show'];
/** Waiting for an answer (the "open" tab). */
const isOpen = (r: PortalRequest) => r.status === 'new' || r.status === 'under_review';

/** Explanation shown for accepted requests — "a request is not a rental". */
function useReqStatusText() {
  const { t } = useI18n();
  return (r: PortalRequest) => {
    if (r.status === 'completed') return r.kind === 'booking' ? t('Completed — the owner recorded a rental from this booking.', 'اكتمل — المالك سجّل إيجار من الحجز ده.') : t('The viewing took place.', 'المعاينة تمت.');
    if (r.status !== 'accepted') return '';
    return r.kind === 'viewing' ? t('Viewing confirmed — this does not reserve the place.', 'المعاينة اتأكدت — ده مش حجز للمكان.')
      : r.rentalLink ? t('Accepted. A rental was later recorded after signing the agreement.', 'اتقبل. وبعدها اتسجل إيجار بعد إمضاء العقد.')
      : t('Accepted in principle — not a rental until the agreement is signed and recorded.', 'اتقبل مبدئياً — مش إيجار غير لما العقد يتمضي ويتسجل.');
  };
}

function ReqCard({ r }: { r: PortalRequest }) {
  const { t, lt } = useI18n();
  const { api, fmt, p } = usePortal();
  const pr = api.property(r.propertyId);
  return (
    <Link className="c sreq" href={p('requests/' + r.id)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={propImg(pr)} alt="" />
      <div className="sreq-b">
        <div className="row wrap" style={gap('6px')}>
          <Pill tone={r.kind === 'viewing' ? 'info' : 'warning'} dot={false}>{lt(REQUEST_KIND[r.kind])}</Pill>
          <StatusPill map={REQUEST_STATUS} k={r.status} />
          <span className="muted-s num">{r.id.toUpperCase()}</span>
        </div>
        <h3>{lt(pr?.name)}</h3>
        <p className="muted-s">
          {t('Sent', 'اتبعت')} {fmt.fdate(r.submittedAt)} · {r.kind === 'viewing'
            ? t('Viewing on ', 'المعاينة ') + fmt.fdate(r.preferredDate, { day: 'numeric', month: 'short' })
            : t('Move-in ', 'السكن ') + fmt.fdate(r.preferredDate, { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
        {r.ownerResponse && <p className="sreq-resp"><Icon name="reply" size="xs" /> “{lt(r.ownerResponse.text)}”</p>}
      </div>
      <span className="rh-go"><Icon name="chevR" /></span>
    </Link>
  );
}

export function Requests() {
  const { t, lt, num, href } = useI18n();
  const { api } = usePortal();
  const [f, setF] = useState<RFState>(() => RF);
  useEffect(() => { RF = f; }, [f]);
  const set = (patch: Partial<RFState>) => setF((s) => ({ ...s, ...patch }));

  const all = api.requests();
  const q = f.q.toLowerCase();
  const l = all.filter((r) => (f.status === 'all' || (f.status === 'open' ? isOpen(r) : r.status === f.status))
    && (!f.kind || r.kind === f.kind)
    && (!q || (r.id + lt(api.property(r.propertyId)?.name)).toLowerCase().includes(q)));
  const count = (s: string) => (s === 'all' ? all.length : s === 'open' ? all.filter(isOpen).length : all.filter((r) => r.status === s).length);

  return (
    <>
      <PageHead title={t('My Requests', 'طلباتي')} sub={t('Viewing and booking requests you sent through MAKANZA.', 'طلبات المعاينة والحجز اللي بعتها من خلال مكانزا.')} />
      <div className="rule-note">
        <Icon name="info" />
        <span><b>{t('A request is not a rental.', 'الطلب مش إيجار.')}</b> {t('An accepted viewing only confirms a visit, and an accepted booking is an agreement in principle. Only a rental recorded after signing appears in “My Rental History”.', 'قبول المعاينة بيأكد الزيارة بس، وقبول الحجز موافقة مبدئية. الإيجار بيظهر في «سجل الإيجارات» بس بعد ما يتمضي ويتسجل.')}</span>
      </div>
      <div className="status-tabs" role="tablist" aria-label={t('Request status', 'حالة الطلب')}>
        {TABS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={f.status === s} className={f.status === s ? 'is-on' : ''} onClick={() => set({ status: s })}>
            {s === 'all' ? t('All', 'الكل') : s === 'open' ? t('Open', 'مفتوحة') : lt(REQUEST_STATUS[s].label)}
            <span className="n num">{num(count(s))}</span>
          </button>
        ))}
      </div>
      <div className="fbar">
        <div className="search-in">
          <Icon name="search" />
          <input type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('Search by property or request ID', 'ابحث بالعقار أو رقم الطلب')} aria-label={t('Search by property or request ID', 'ابحث بالعقار أو رقم الطلب')} />
        </div>
        <select className="select" value={f.kind} onChange={(e) => set({ kind: e.target.value })} aria-label={t('Type', 'النوع')}>
          <option value="">{t('All types', 'كل الأنواع')}</option>
          <option value="viewing">{lt(REQUEST_KIND.viewing)}</option>
          <option value="booking">{lt(REQUEST_KIND.booking)}</option>
        </select>
        <span className="fcount">{t(`${l.length} requests`, `${num(l.length)} طلب`)}</span>
      </div>
      <div id="reqList" aria-live="polite">
        {!all.length
          ? <EmptyState title={t('No requests yet', 'مفيش طلبات لسه')} body={t('When you request a viewing or booking on the MAKANZA website, it shows up here.', 'لما تطلب معاينة أو حجز من موقع مكانزا هيظهر هنا.')}
              action={<Link href={href('/search')} className="btn btn-primary"><Icon name="search" size="sm" />{t('Browse accommodation', 'تصفح السكن')}</Link>} />
          : l.length
            ? <div className="stack" style={gap('12px')}>{l.map((r) => <ReqCard key={r.id} r={r} />)}</div>
            : <EmptyState title={t('No requests match', 'مفيش طلبات مطابقة')} body={t('Try another tab or clear the search.', 'جرب تاب تاني أو امسح البحث.')}
                action={<button type="button" className="btn btn-outline" onClick={() => setF({ ...RF0 })}>{t('Clear filters', 'امسح الفلاتر')}</button>} />}
      </div>
    </>
  );
}

export function RequestDetail({ id }: { id: string }) {
  const { t, lt, num, href } = useI18n();
  const { toast } = useApp();
  const { api, demo, fmt, p, actions, confirm } = usePortal();
  const statusText = useReqStatusText();
  const base = api.request(id);
  // Booking detail (`GET /tenant/bookings/{id}`) adds the status history and the rental created from it.
  const [detail, setDetail] = useState<{ r: PortalRequest | null; error: boolean; attempt: number }>({ r: null, error: false, attempt: 0 });
  useEffect(() => {
    if (!id.startsWith('b-')) return;
    let live = true;
    tenantBooking(Number(id.slice(2))).then((b) => live && setDetail((d) => ({ ...d, r: bookingRequest(b), error: false })), () => live && setDetail((d) => ({ ...d, error: true })));
    return () => { live = false; };
  }, [id, base?.status, detail.attempt]);
  const r = base && detail.r?.id === base.id ? { ...base, ...detail.r, propertyId: base.propertyId } : base;
  const back = <BackLink href={p('requests')}>{t('Back to requests', 'رجوع للطلبات')}</BackLink>;

  if (!r) return (
    <>
      {back}
      <EmptyState title={t('Request not found', 'الطلب مش موجود')} body={t('This request doesn’t exist or is no longer available.', 'الطلب ده مش موجود أو مبقاش متاح.')}
        action={<Link href={p('requests')} className="btn btn-outline"><Icon name="inbox" size="sm" />{t('My requests', 'طلباتي')}</Link>} />
    </>
  );

  const pr = api.property(r.propertyId);
  const ll = api.landlord(pr?.ownerId);
  const ownerName = ll ? lt(ll.name) : t('Owner', 'المالك');
  const steps = ['new', 'under_review', 'accepted'];
  const reached = new Set(r.history.map((h) => h[0]));
  const bad = ['rejected', 'cancelled', 'expired', 'no_show'].includes(r.status);
  const note = statusText(r);
  const rental = r.rentalLink && demo !== 'none' ? api.rental(r.rentalLink) : null;

  const cancel = () => {
    const nameEn = pr?.name.en ?? '', nameAr = pr?.name.ar ?? '';
    confirm({
      title: t('Cancel this request?', 'تلغي الطلب ده؟'),
      body: t(`Your ${r.kind === 'viewing' ? 'viewing' : 'booking'} request for “${nameEn}” will be withdrawn and the owner will be notified. This can’t be undone.`,
        `طلب ${r.kind === 'viewing' ? 'المعاينة' : 'الحجز'} لـ«${nameAr}» هيتلغي والمالك هيتبلغ. مينفعش ترجّعه.`),
      label: t('Cancel request', 'الغي الطلب'), danger: true,
      onOk: () => {
        actions.cancelRequest(r.id).then(
          () => toast(t('Request cancelled', 'الطلب اتلغى'), 'close'),
          (e: unknown) => toast(e instanceof ApiError ? e.field() ?? e.message : t('This request can no longer be cancelled', 'الطلب ده مينفعش يتلغي'), 'alert'),
        );
      },
    });
  };

  const confirmViewing = () => actions.confirmViewing(r.id).then(
    () => toast(t('Viewing confirmed', 'المعاينة اتأكدت')),
    (e: unknown) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not confirm the viewing', 'مقدرناش نأكد المعاينة'), 'alert'),
  );

  const rows: [string, string][] = [
    [t('Request type', 'نوع الطلب'), lt(REQUEST_KIND[r.kind])],
    [t('Submitted', 'اتبعت'), fmt.fdate(r.submittedAt)],
    [r.kind === 'viewing' ? t('Preferred viewing date', 'موعد المعاينة') : t('Preferred move-in date', 'تاريخ السكن'),
      fmt.fdate(r.preferredDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + (r.preferredTime ? ' · ' + r.preferredTime : '')],
    ...(r.unit ? [[t('Room / bed', 'الأوضة / السرير'), r.unit] as [string, string]] : []),
    ...(r.durationMonths ? [[t('Duration', 'المدة'), t(`${r.durationMonths} months`, `${num(r.durationMonths)} شهور`)] as [string, string]] : []),
    [t('Occupants', 'الأفراد'), num(r.occupants)],
  ];

  return (
    <>
      {back}
      <PageHead
        title={<>{lt(REQUEST_KIND[r.kind])} <span className="num muted" style={{ fontSize: '.6em' }}>{r.id.toUpperCase()}</span></>}
        actions={<>
          <StatusPill map={REQUEST_STATUS} k={r.status} />
          {api.canConfirm(r) && <button type="button" className="btn btn-primary btn-sm" onClick={confirmViewing}><Icon name="check" size="sm" />{t('Confirm viewing', 'أكد المعاينة')}</button>}
          {api.canCancel(r) && <button type="button" className="btn btn-danger btn-sm" onClick={cancel}><Icon name="close" size="sm" />{t('Cancel request', 'الغي الطلب')}</button>}
        </>}
      />
      <div className="grid-2 grid-side-r">
        <div className="stack" style={gap('20px')}>
          <section className="c"><div className="c-b">
            <PropCell p={pr} sub={[lt(AREA[pr?.area ?? '']), ll ? lt(ll.name) : ''].filter(Boolean).join(' · ')} />
            {pr?.listingId && (
              <div style={{ marginTop: 10 }}>
                <Link className="link" href={href(`/property/${pr.listingId}`)} style={{ fontSize: 14 }}>
                  <Icon name="external" size="xs" />{t('View listing', 'شوف الإعلان')}
                </Link>
              </div>
            )}
            <KV rows={rows} style={{ marginTop: 14 }} />
            {lt(r.message) && (
              <div className="notice cedar" style={{ marginTop: 14 }}>
                <Icon name="chat" /><span><b>{t('Your message', 'رسالتك')}:</b> “{lt(r.message)}”</span>
              </div>
            )}
          </div></section>
          <section className="c">
            <div className="c-h"><h2>{t('Owner response', 'رد المالك')}</h2></div>
            <div className="c-b">
              {api.canConfirm(r) && <div className="notice" style={{ marginBottom: 12 }}><Icon name="info" /><span>{t('The owner proposed this viewing time — confirm it if it suits you.', 'المالك اقترح ميعاد المعاينة ده — أكده لو مناسبك.')}</span></div>}
              {r.cancelNote && lt(r.cancelNote) && <p className="muted-s" style={{ marginBottom: 10 }}><b>{t('Cancellation note', 'سبب الإلغاء')}:</b> {lt(r.cancelNote)}</p>}
              {detail.error && (
                <p className="muted-s" role="alert" style={{ marginBottom: 10 }}>{t('The full history of this request could not be loaded.', 'معرفناش نحمّل تاريخ الطلب كامل.')}{' '}
                  <button type="button" className="link" onClick={() => setDetail((d) => ({ ...d, attempt: d.attempt + 1 }))}>{t('Try again', 'حاول تاني')}</button></p>
              )}
              {r.ownerResponse
                ? <div className="rv-resp" style={{ margin: 0 }}><b style={{ color: 'var(--cedar)', fontSize: 13 }}>{ownerName} · {fmt.fdate(r.ownerResponse.at)}</b><p style={{ marginTop: 4 }}>{lt(r.ownerResponse.text)}</p></div>
                : <p className="muted-s">{t('No response yet. Owners usually reply within 1–2 days.', 'لسه مفيش رد. الملاك عادةً بيردوا خلال ١–٢ يوم.')}</p>}
              {note && (
                <div className="notice" style={{ marginTop: 12 }}>
                  <Icon name="info" />
                  <span>{note}{rental && <> <Link className="link" href={p('rental-history/' + rental.id)}>{t('View rental', 'شوف الإيجار')}</Link></>}</span>
                </div>
              )}
            </div>
          </section>
        </div>
        <section className="c">
          <div className="c-h"><h2>{t('Progress', 'المراحل')}</h2></div>
          <div className="c-b"><div className="timeline">
            {steps.map((s, i) => {
              const h = r.history.find((x) => x[0] === s);
              const done = !!h;
              const cur = !done && !bad && (i === 0 || reached.has(steps[i - 1] as PortalRequest['status']));
              return (
                <div key={s} className={`tl ${done ? 'done' : ''} ${cur ? 'cur' : ''}`}>
                  <span className="dot">{done ? <Icon name="check" size="xs" /> : num(i + 1)}</span>
                  <div><b>{lt(REQUEST_STATUS[s].label)}</b><small>{h ? fmt.fdate(h[1]) : cur ? t('Waiting', 'مستني') : ''}</small></div>
                </div>
              );
            })}
            {bad
              ? <div className="tl"><span className="dot" style={{ borderColor: 'var(--rust)', color: 'var(--rust)' }}><Icon name="close" size="xs" /></span>
                  <div><b>{lt(REQUEST_STATUS[r.status].label)}</b><small>{fmt.fdate(r.history.find((x) => x[0] === r.status)?.[1])}</small></div></div>
              : <div className={`tl ${r.status === 'completed' && r.kind === 'booking' ? 'done' : ''}`}><span className="dot"><Icon name={r.status === 'completed' && r.kind === 'booking' ? 'check' : 'doc'} size="xs" /></span>
                  <div><b>{t('Confirmed rental', 'إيجار مؤكد')}</b><small>{r.kind === 'booking' ? t('Only after signing — recorded by the landlord', 'بس بعد الإمضاء — المالك بيسجله') : t('Viewings don’t create rentals', 'المعاينة مش بتعمل إيجار')}</small></div></div>}
          </div></div>
        </section>
      </div>
    </>
  );
}
