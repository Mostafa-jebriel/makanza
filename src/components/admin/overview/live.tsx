'use client';

/* Live overview block (roadmap 7.1, Stage D): figures from `GET /admin/dashboard` and
   `GET /admin/dashboard/growth`. Only what the API returns is shown here; the design cards
   below it on the Overview stay mock and keep their label (D71). Revenue appears only with
   `dashboard.financial`, recent activity only with `audit_logs.view` (D77) — the API decides. */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';
import { adminDashboard, adminGrowth, type ApiAdminDashboard, type ApiGrowth, type GrowthInterval } from '@/lib/api/admin';
import { Icon, type IconName } from '@/components/Icon';
import { LoadState } from '@/components/dashboard/LoadState';
import { useI18n } from '@/components/providers/AppProvider';
import { Section, Seg } from '../ui';
import { BarChart, C } from '../charts';

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Range sent to the growth endpoint for each view (UTC dates, like the server). */
function growthRange(interval: GrowthInterval): { from: string; to: string } {
  const now = new Date();
  const to = isoDay(now);
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (interval === 'day') from.setUTCDate(from.getUTCDate() - 29);
  else if (interval === 'week') from.setUTCDate(from.getUTCDate() - 7 * 12 + 1);
  else { from.setUTCDate(1); from.setUTCMonth(from.getUTCMonth() - 11); }
  return { from: isoDay(from), to };
}

function useRemote<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const reload = useCallback(() => {
    setLoading(true);
    load()
      .then((d) => { setData(d); setError(null); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e : new ApiError(0, 'unknown_error', String(e))))
      .finally(() => setLoading(false));
  }, [load]);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload };
}

function Tile({ icon, label, value, hint, alert }: { icon: IconName; label: string; value: string; hint?: string; alert?: boolean }) {
  return (
    <div className={`kp ${alert ? 'is-alert' : ''}`}>
      <span className="kp-ic"><Icon name={icon} /></span>
      <span className="kp-m"><span className="kp-l">{label}</span><b className="kp-v num">{value}</b>{hint && <small className="kp-h">{hint}</small>}</span>
    </div>
  );
}
function Group({ title, icon, children }: { title: string; icon: 'users' | 'building' | 'inbox' | 'coins'; children: ReactNode }) {
  return <section className="c kg"><div className="kg-h"><Icon name={icon} size="sm" /><span>{title}</span></div>{children}</section>;
}

export function LiveOverview() {
  const { t } = useI18n();
  const dash = useRemote(adminDashboard);
  if (dash.error?.status === 403) return null; // no dashboard.view: nothing live to show
  return (
    <div className="live-ov">
      <div className="row between">
        <span className="eyebrow">{t('Live platform figures', 'أرقام المنصة الحقيقية')}</span>
        <small className="muted-s">{t('From the API · updated up to every minute', 'من الـ API · بتتحدّث كل دقيقة تقريبًا')}</small>
      </div>
      <LoadState loading={dash.loading} loaded={!!dash.data} error={!!dash.error} errorCode={dash.error?.code ?? null} failures={[]} onRetry={dash.reload}>
        {dash.data && <LiveBody d={dash.data} />}
      </LoadState>
    </div>
  );
}

function LiveBody({ d }: { d: ApiAdminDashboard }) {
  const { t, num, fdate, fmoney } = useLiveFormat();
  const places = (['unit', 'room', 'bed'] as const).reduce((s, k) => ({
    total: s.total + d.rentables[k].total, available: s.available + d.rentables[k].available,
    reserved: s.reserved + d.rentables[k].reserved, occupied: s.occupied + d.rentables[k].occupied,
  }), { total: 0, available: 0, reserved: 0, occupied: 0 });
  const ds = d.properties.by_display_status;
  return (
    <>
      {d.warnings?.includes('commission_settings_unset') && (
        <p className="m-note"><Icon name="info" size="xs" />{t('Commission settings are not configured, so no commissions are being created.', 'إعدادات العمولة مش متظبطة، فمفيش عمولات بتتسجّل.')}</p>
      )}
      <div className="kgrid">
        <Group title={t('People', 'الناس')} icon="users">
          <Tile icon="cap" label={t('Students', 'الطلاب')} value={num(d.users.students)} />
          <Tile icon="key" label={t('Owners', 'الملاك')} value={num(d.users.owners)} />
        </Group>
        <Group title={t('Supply', 'العرض')} icon="building">
          <Tile icon="building" label={t('Properties', 'العقارات')} value={num(d.properties.total)}
            hint={`${num(ds.available)} ${t('available', 'متاح')} · ${num(ds.rented)} ${t('rented', 'مؤجّر')} · ${num(ds.inactive)} ${t('inactive', 'غير نشط')}`} />
          <Tile icon="clock" label={t('Properties awaiting approval', 'عقارات مستنية موافقة')} value={num(ds.pending)} alert={ds.pending > 0}
            hint={`${num(ds.rejected)} ${t('rejected', 'مرفوض')}`} />
          <Tile icon="verified" label={t('Published listings', 'إعلانات منشورة')} value={num(d.listings.published)}
            hint={`${num(d.listings.pending_review)} ${t('awaiting review', 'مستنية مراجعة')}`} />
          <Tile icon="bed" label={t('Places', 'الأماكن')} value={num(places.total)}
            hint={`${num(places.available)} ${t('available', 'متاح')} · ${num(places.reserved)} ${t('reserved', 'محجوز')} · ${num(places.occupied)} ${t('occupied', 'مشغول')}`} />
        </Group>
        <Group title={t('Bookings', 'الحجوزات')} icon="inbox">
          <Tile icon="inbox" label={t('Pending', 'جديدة')} value={num(d.bookings.pending)} alert={d.bookings.pending > 0} />
          <Tile icon="verified" label={t('Accepted', 'مقبولة')} value={num(d.bookings.accepted)} />
          <Tile icon="close" label={t('Rejected / cancelled', 'مرفوضة / ملغية')} value={`${num(d.bookings.rejected)} / ${num(d.bookings.cancelled)}`} />
          <Tile icon="check" label={t('Completed', 'مكتملة')} value={num(d.bookings.completed)} />
        </Group>
        {d.revenue && (
          <Group title={t('Collected commissions', 'العمولات المحصّلة')} icon="coins">
            {d.revenue.by_currency.length
              ? d.revenue.by_currency.map((r) => <Tile key={r.currency} icon="coins" label={r.currency} value={fmoney(r.collected, r.currency)} hint={`${num(r.count)} ${t('commissions', 'عمولة')}`} />)
              : <p className="muted-s">{t('No collected commissions yet.', 'مفيش عمولات اتحصّلت لسه.')}</p>}
          </Group>
        )}
      </div>
      <div className="ogrid">
        <LiveGrowth />
        {d.recent_activity && (
          <Section title={t('Recent activity', 'آخر نشاط')} sub={t('Latest audit log entries', 'آخر عمليات في سجل التدقيق')}>
            <div className="afeed">
              {d.recent_activity.length ? d.recent_activity.map((a) => (
                <div key={a.id} className="af-i">
                  <span className="feed-ic t-cedar"><Icon name="info" /></span>
                  <span className="af-t"><b>{a.action}</b><small>{[a.actor?.name ?? t('System', 'النظام'), a.auditable_type && (a.auditable_id ? `${a.auditable_type} #${a.auditable_id}` : a.auditable_type), a.created_at && fdate(a.created_at)].filter(Boolean).join(' · ')}</small></span>
                </div>
              )) : <p className="muted-s">{t('No activity.', 'مفيش نشاط.')}</p>}
            </div>
          </Section>
        )}
      </div>
    </>
  );
}

type GrowthView = 'people' | 'supply';

function LiveGrowth() {
  const { t, fdate } = useLiveFormat();
  const [interval, setGrowthInterval] = useState<GrowthInterval>('day');
  const [view, setView] = useState<GrowthView>('people');
  const load = useCallback(() => { const r = growthRange(interval); return adminGrowth(interval, r.from, r.to); }, [interval]);
  const g = useRemote<ApiGrowth>(load);
  const s = g.data?.series ?? [];
  const labels = s.map((x) => fdate(x.period, interval === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }));
  const series = view === 'people'
    ? [{ name: t('New students', 'طلاب جدد'), color: C.cedar, values: s.map((x) => x.students) }, { name: t('New owners', 'ملاك جدد'), color: C.saff, values: s.map((x) => x.owners) }]
    : [{ name: t('New properties', 'عقارات جديدة'), color: C.terra, values: s.map((x) => x.properties) }, { name: t('New bookings', 'حجوزات جديدة'), color: C.cedar, values: s.map((x) => x.bookings) }];
  return (
    <Section title={t('Platform growth', 'نمو المنصة')} sub={g.data ? `${fdate(g.data.from)} – ${fdate(g.data.to)}` : undefined}
      actions={<>
        <Seg<GrowthView> value={view} onChange={setView} label={t('Growth view', 'عرض النمو')} items={[['people', t('Registrations', 'التسجيلات')], ['supply', t('Properties & bookings', 'عقارات وحجوزات')]]} />
        <Seg<GrowthInterval> value={interval} onChange={setGrowthInterval} label={t('Interval', 'الفترة')} items={[['day', t('30 days', '٣٠ يوم')], ['week', t('12 weeks', '١٢ أسبوع')], ['month', t('12 months', '١٢ شهر')]]} />
      </>}>
      <LoadState loading={g.loading} loaded={!!g.data} error={!!g.error} errorCode={g.error?.code ?? null} failures={[]} onRetry={g.reload}>
        {g.data && <BarChart h={230} labels={labels} series={series} />}
      </LoadState>
    </Section>
  );
}

/** Formatting helpers for API values (ISO dates, string decimals). */
function useLiveFormat() {
  const i = useI18n();
  return {
    t: i.t,
    num: i.num,
    fdate: (iso: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => i.fdate(iso.slice(0, 10), o),
    fmoney: (amount: string, currency: string) => `${i.num(Math.round(Number(amount)))} ${currency}`,
  };
}
