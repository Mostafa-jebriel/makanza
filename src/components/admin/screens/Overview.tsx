'use client';

/* ==========================================================
   Founder Overview — the 10-second health check (design ROUTES.overview, a-overview.js).
   Interactions from a-main.js: revGran / revBreak / growth / raTab / feed / geo toggles,
   showFlags drawer (also opened by `?flags=1`) and flagResolve (logged).
   ========================================================== */
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { diffD } from '@/lib/admin/dates';
import { prevRange, sumIn } from '@/lib/admin/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { Delta, MockTag, PeriodBar, useRangeText } from '../ui';
import { Sparkline } from '../charts';
import { activityFeed, kpis } from '../overview/data';
import { LiveOverview } from '../overview/live';
import { FeedCard, FlagsDrawer, GeoCard, GrowthCard, KpiGroup, ListingsHealth, PendingActions, RentalActivity, RevenueCard } from '../overview/parts';

export function AdminOverview() {
  return <Suspense fallback={null}><OverviewInner /></Suspense>;
}

function OverviewInner() {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, range: rg, me, p, fmt } = useAdmin();
  const rangeText = useRangeText();
  const router = useRouter();
  const sp = useSearchParams();
  const flagsQ = sp.get('flags') === '1';
  const [flagsOpen, setFlagsOpen] = useState(flagsQ);
  useEffect(() => { if (flagsQ) setFlagsOpen(true); }, [flagsQ]);
  const closeFlags = () => { setFlagsOpen(false); if (flagsQ) router.replace(p()); };

  const K = useMemo(() => kpis(db, api, i18n, rg, fmt.pct), [db, api, i18n, rg, fmt]);
  const feed = useMemo(() => activityFeed(db, api, i18n), [db, api, i18n]);
  const ct = api.commissionTotals(), rt = api.rentTotals(), pr = prevRange(rg);
  const revIn = api.revenue(rg), revPrev = api.revenue(pr);
  const rentIn = sumIn(db.rentPayments, x => x.paidAt, x => x.amountPaid, rg), rentPrev = sumIn(db.rentPayments, x => x.paidAt, x => x.amountPaid, pr);
  const hour = 11, greet = hour < 12 ? t('Good morning', 'صباح الخير') : t('Good afternoon', 'مساء الخير');

  return (
    <>
      <div className="ov-head">
        <div>
          <span className="eyebrow">{t('Founder overview', 'نظرة المؤسس')}</span>
          <h1>{greet}, {lt(me?.name).split(' ')[0]}.</h1>
          <p>{t('Here’s how MAKANZA is doing', 'ده وضع مكانزا')} · <b>{rangeText(rg)}</b> {t('compared with the previous', 'مقارنةً بالفترة اللي قبلها')} {num(diffD(rg.from, rg.to) + 1)} {t('days', 'يوم')}.</p>
        </div>
      </div>
      <LiveOverview />
      <div className="row between">
        <span className="eyebrow">{t('Design preview', 'معاينة التصميم')}</span>
        <MockTag>{t('Everything below: mock data', 'كل اللي تحت: بيانات تجريبية')}</MockTag>
      </div>
      <PeriodBar />
      <div className="money2">
        <Link className="m-rev" href={p('revenue')}>
          <div className="m-h"><span><Icon name="coins" size="sm" />{t('MAKANZA platform revenue', 'إيرادات منصة مكانزا')}</span><i>{t('Our money', 'فلوسنا')}</i></div>
          <div className="m-row"><div><small>{t('Collected in period', 'المحصّل في الفترة')}</small><b className="num">{money(revIn)}</b><Delta cur={revIn} prev={revPrev} /></div><Sparkline values={K.money[0].spark ?? []} color="#E8A33D" w={150} h={46} /></div>
          <div className="m-split">
            <div><small>{t('Collected (all time)', 'المحصّل (كل الوقت)')}</small><b className="num">{money(ct.collected)}</b></div>
            <div><small>{t('Pending', 'مستحق')}</small><b className="num">{money(ct.pending)}</b></div>
            <div><small>{t('Overdue', 'متأخر')}</small><b className="num" style={{ color: '#f3b8a2' }}>{money(ct.overdue)}</b></div>
          </div>
        </Link>
        <Link className="m-rent" href={p('payments')}>
          <div className="m-h"><span><Icon name="wallet" size="sm" />{t('Rent recorded · student → owner', 'إيجار متسجّل · من الطالب للمالك')}</span><i>{t('Not MAKANZA revenue', 'مش إيرادات مكانزا')}</i></div>
          <div className="m-row"><div><small>{t('Recorded in period', 'المتسجّل في الفترة')}</small><b className="num">{money(rentIn)}</b><Delta cur={rentIn} prev={rentPrev} /></div></div>
          <div className="m-split">
            <div><small>{t('Total recorded', 'إجمالي المتسجّل')}</small><b className="num">{money(rt.paid)}</b></div>
            <div><small>{t('Outstanding to owners', 'باقي للملاك')}</small><b className="num">{money(rt.outstanding)}</b></div>
          </div>
          <p className="m-note"><Icon name="info" size="xs" />{t('Owners record these payments; the money goes to owners, not MAKANZA. Shown for monitoring only.', 'الملاك بيسجّلوا الدفعات دي؛ الفلوس للمالك مش لمكانزا. معروضة للمتابعة بس.')}</p>
        </Link>
      </div>
      <div className="kgrid">
        <KpiGroup title={t('People', 'الناس')} icon="users" list={K.people} />
        <KpiGroup title={t('Supply', 'العرض')} icon="building" list={K.supply} />
        <KpiGroup title={t('Demand & rentals', 'الطلب والإيجارات')} icon="inbox" list={K.demand} />
        <KpiGroup title={t('Platform money', 'فلوس المنصة')} icon="coins" list={K.money} />
      </div>
      <div className="ogrid">
        <PendingActions onFlags={() => setFlagsOpen(true)} />
        <FeedCard feed={feed} />
        <RevenueCard />
        <GrowthCard />
        <ListingsHealth />
        <RentalActivity />
        <GeoCard />
      </div>
      {flagsOpen && <FlagsDrawer onClose={closeFlags} />}
    </>
  );
}
