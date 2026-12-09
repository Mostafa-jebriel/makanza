'use client';

/* ==========================================================
   Payments & Transactions · Revenue & Commissions (design a-money.js).
   Money rules: A) rent student → owner is the owner's money, never MAKANZA revenue;
   B) one commission per confirmed rental record, revenue = collected commissions only;
   C) refunds / adjustments / expenses are proposed only — no payment gateway.
   ========================================================== */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { EmptyState, PageHead, StatCard } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { TODAY, diffD } from '@/lib/admin/dates';
import { prevRange, sum } from '@/lib/admin/api';
import { useAdmin } from '../AdminPortal';
import { C, HBars } from '../charts';
import { Delta, MockTag, PeriodBar, PropTag, Section } from '../ui';
import { FinGuard, useMoneyOverlays } from '../money/common';
import { ComTable, RentTable, RevenueCard } from '../money/tables';

/** Opens `?open=<id>` once on load (design UI.openers). */
function useOpenParam(open: (id: string) => void) {
  const sp = useSearchParams();
  const id = sp.get('open');
  const done = useRef<string | null>(null);
  useEffect(() => { if (id && done.current !== id) { done.current = id; open(id); } }, [id, open]);
}

/* ---------- payments ---------- */
type PayTab = 'rent' | 'com' | 'other';
let lastPayTab: PayTab = 'rent'; // design UI.payTab survives navigation

export function AdminPayments() {
  return <Suspense fallback={null}><Payments /></Suspense>;
}

function Payments() {
  const { t, num, money } = useI18n();
  const { db, api, canFinance, p } = useAdmin();
  const router = useRouter();
  const sp = useSearchParams();
  const ov = useMoneyOverlays();
  const [payTab, setPayTab] = useState<PayTab>(lastPayTab);
  useOpenParam(ov.openPay);

  const title = t('Payments & transactions', 'المدفوعات والمعاملات');
  if (!canFinance()) return <><PageHead title={title} /><FinGuard /></>;

  const q = sp.get('tab') as PayTab | null;
  const tab: PayTab = q === 'rent' || q === 'com' || q === 'other' ? q : payTab;
  const pick = (k: PayTab) => { lastPayTab = k; setPayTab(k); if (q) router.replace(p('payments')); };
  const rt = api.rentTotals(), ct = api.commissionTotals();
  const card = (k: PayTab, n: string, ttl: string, sub: string, big: ReactNode, tone: string) => (
    <button type="button" className={`fx ${tab === k ? 'is-on' : ''} fx-${tone}`} aria-pressed={tab === k} onClick={() => pick(k)}>
      <span className="fx-n">{n}</span>
      <span className="fx-t"><b>{ttl}</b><small>{sub}</small></span>
      <span className="fx-v num">{big}</span>
    </button>
  );

  return <>
    <PageHead title={title}
      sub={t('Three kinds of money, kept strictly apart. No payment gateway is connected — all records are mock data.', 'تلات أنواع فلوس منفصلين تماماً. مفيش بوابة دفع متوصلة — كل السجلات تجريبية.')}
      actions={<MockTag>{t('Mock records · no gateway', 'سجلات تجريبية · مفيش بوابة دفع')}</MockTag>} />
    <div className="fx3">
      {card('rent', 'A', t('Rent · student → owner', 'إيجار · طالب ← مالك'), t('Owners’ money, recorded by owners. Not MAKANZA revenue.', 'فلوس الملاك وهم اللي بيسجلوها. مش إيرادات مكانزا.'), money(rt.paid), 'rent')}
      {card('com', 'B', t('MAKANZA commissions', 'عمولات مكانزا'), t('Owed to MAKANZA per qualifying rental record.', 'مستحقة لمكانزا عن كل عقد إيجار مؤهل.'), money(ct.total), 'com')}
      {card('other', 'C', t('Other platform records', 'سجلات تانية للمنصة'), t('Refunds, adjustments, expenses — proposed.', 'استرداد، تسويات، مصاريف — مقترح.'), '—', 'other')}
    </div>
    {tab === 'rent' ? <>
      <div className="stats">
        <StatCard icon="wallet" tone="t-succ" value={money(rt.paid)} label={t('Recorded as paid', 'متسجّل مدفوع')} />
        <StatCard icon="doc" tone="t-cedar" value={money(rt.due)} label={t('Total due to date', 'إجمالي المستحق لحد النهارده')} />
        <StatCard icon="alert" tone="t-terra" value={money(rt.outstanding)} label={t('Outstanding to owners', 'باقي للملاك')} />
        <StatCard icon="clock" tone="t-saff" value={num(db.rentPayments.filter(x => x.status === 'overdue').length)} label={t('Overdue records', 'سجلات متأخرة')} />
      </div>
      <RentTable onOpen={ov.openPay} onRental={ov.openRental} />
    </> : tab === 'com' ? <>
      <div className="stats">
        <StatCard icon="coins" tone="t-cedar" value={money(ct.total)} label={t('Total commissions', 'إجمالي العمولات')} />
        <StatCard icon="check" tone="t-succ" value={money(ct.collected)} label={t('Collected', 'المحصّل')} />
        <StatCard icon="clock" tone="t-saff" value={money(ct.pending)} label={t('Pending', 'مستحق')} />
        <StatCard icon="alert" tone="t-terra" value={money(ct.overdue)} label={t('Overdue', 'متأخر')} />
      </div>
      <ComTable onOpen={ov.openCom} onRental={ov.openRental} />
    </> : (
      <div className="c" style={{ padding: 8 }}>
        <EmptyState title={t('No other financial records', 'مفيش سجلات مالية تانية')}
          body={t('Refunds, adjustments and operational expenses aren’t part of the current roadmap, and MAKANZA doesn’t process payments. This area is reserved so it can be added later without changing the structure.', 'الاسترداد والتسويات والمصاريف التشغيلية مش جزء من الرود ماب الحالي، ومكانزا مش بتعالج مدفوعات. المكان ده محجوز عشان يتضاف بعدين من غير ما الهيكل يتغير.')}
          action={<PropTag />} />
      </div>
    )}
    {ov.node}
  </>;
}

/* ---------- revenue ---------- */
export function Revenue() {
  return <Suspense fallback={null}><RevenueInner /></Suspense>;
}

function RevenueInner() {
  const { t, lt, num, money } = useI18n();
  const { db, api, canFinance, p, fmt, range } = useAdmin();
  const sp = useSearchParams();
  const ov = useMoneyOverlays();
  useOpenParam(ov.openCom);

  const title = t('Revenue & commissions', 'الإيرادات والعمولات');
  if (!canFinance()) return <><PageHead title={title} /><FinGuard /></>;

  const qTab = sp.get('tab') ?? undefined;
  const ct = api.commissionTotals(), rg = range, s = db.settings.commission;
  const open = db.commissions.filter(c => c.status === 'pending' || c.status === 'overdue');
  const aging: [string, (d: string) => boolean, string][] = [
    [t('Not yet due', 'لسه ما استحقتش'), d => d >= TODAY, C.sage],
    [t('1–15 days late', '١–١٥ يوم تأخير'), d => d < TODAY && diffD(d, TODAY) <= 15, C.saff],
    [t('16–30 days late', '١٦–٣٠ يوم'), d => diffD(d, TODAY) > 15 && diffD(d, TODAY) <= 30, C.terra],
    [t('30+ days late', 'أكتر من ٣٠ يوم'), d => diffD(d, TODAY) > 30, C.rust],
  ];
  const paidBy: Record<string, number> = {};
  db.commissions.filter(c => c.status === 'collected').forEach(c => { paidBy[c.ownerId] = (paidBy[c.ownerId] || 0) + c.amount; });
  const top = Object.entries(paidBy).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => ({ label: lt(api.own(id)?.name), v, color: C.saff }));

  return <>
    <PageHead title={title}
      sub={t('MAKANZA’s platform income. Revenue = commissions actually collected. Rent between students and owners is never counted here.', 'دخل منصة مكانزا. الإيرادات = العمولات المحصّلة فعلاً. الإيجار بين الطلاب والملاك عمره ما بيتحسب هنا.')}
      actions={<><MockTag /><Link href={p('settings')} className="btn btn-ghost btn-sm"><Icon name="gear" size="sm" />{t('Commission model', 'نموذج العمولة')}</Link></>} />
    <div className="rule-b"><Icon name="info" /><div>
      <b>{t('Demo commission model:', 'نموذج العمولة التجريبي:')}</b>{' '}
      {t(`${fmt.pct(s.rate)} of the first month’s rent, charged once per confirmed rental record, due ${s.dueDays} days after the record is created. The real model isn’t defined in the roadmap yet — change it in Settings.`,
        `${fmt.pct(s.rate)} من إيجار أول شهر، مرة واحدة لكل عقد إيجار مؤكد، ومستحقة بعد ${num(s.dueDays)} يوم من تسجيل العقد. النموذج الحقيقي لسه مش متحدد في الرود ماب — غيّره من الإعدادات.`)}{' '}
      {t('Requests and viewings never generate commission.', 'الطلبات والمعاينات عمرها ما بتعمل عمولة.')}
    </div></div>
    <div className="stats">
      <StatCard icon="coins" tone="t-cedar" value={money(ct.collected)} label={t('Revenue · collected', 'الإيرادات · المحصّل')}
        hint={<><Delta cur={api.revenue(rg)} prev={api.revenue(prevRange(rg))} /> {t('in selected period', 'في الفترة')}</>} />
      <StatCard icon="percent" tone="t-saff" value={money(ct.total)} label={t('Commissions earned', 'العمولات المستحقة')} />
      <StatCard icon="clock" tone="t-succ" value={money(ct.pending)} label={t('Pending · not yet due', 'مستحقة · لسه وقتها')} />
      <StatCard icon="alert" tone="t-terra" value={money(ct.overdue)} label={t('Overdue', 'متأخرة')} href={p('revenue?tab=overdue')} />
    </div>
    <PeriodBar />
    <div className="ogrid">
      <RevenueCard />
      <Section title={t('Open commissions by age', 'العمولات المفتوحة حسب المدة')} sub={t(`${num(open.length)} records · ${money(ct.pending + ct.overdue)}`, `${num(open.length)} سجل · ${money(ct.pending + ct.overdue)}`)}>
        <HBars money items={aging.map(([label, f, color]) => ({ label, v: sum(open.filter(c => f(c.due)), c => c.amount), color }))} />
      </Section>
      <Section title={t('Top owners by commission paid', 'أكتر ملاك دفعوا عمولة')} sub={t('All time', 'كل الوقت')}>
        <HBars money items={top} />
      </Section>
    </div>
    <h2 className="h-sec">{t('Commission records', 'سجلات العمولات')}</h2>
    <ComTable tab={qTab} onOpen={ov.openCom} onRental={ov.openRental} />
    {ov.node}
  </>;
}
