'use client';

/* Marketing & promotions — live (roadmap 8.2+, D84). Campaigns: GET/POST/PATCH /admin/campaigns, POST …/{id}/start|end
   (`campaigns.manage`). Lifecycle draft → scheduled|running → ended; ending a draft/scheduled campaign cancels it; the
   server starts/ends campaigns on their dates. Featured campaigns hold property placements (set from the property drawer).
   Reach, clicks, channel and audience are in the design but not tracked (Q32): shown disabled as "not available yet". */
import { useCallback, useState } from 'react';
import {
  adminCampaigns, adminCoupon, campaignAnalytics, type ApiCampaignAnalytics, adminCoupons, adminReferrals, type ApiReferral, createCampaign, createCoupon, disableCoupon, endCampaign, startCampaign, updateCampaign, updateCoupon,
  type ApiCampaign, type ApiCoupon, type CampaignType,
} from '@/lib/api/admin';
import { apiAll } from '@/lib/api/client';
import { CMP_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, Pill, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, Seg } from '../ui';
import { LiveState, apiErrText, day, useLive, useStaff } from '../ops/live';
import { ModalFoot } from './shared';
import { GroupEditor } from './LiveSettings';

type Tab = 'campaigns' | 'coupons' | 'referrals';

function useTypeName() {
  const { t } = useI18n();
  const m: Record<CampaignType, string> = { featured: t('Featured listings', 'إعلانات مميّزة'), discount: t('Discount', 'خصم'), announcement: t('Announcement', 'إعلان') };
  return (k: CampaignType) => m[k];
}

const NotYet = () => {
  const { t } = useI18n();
  return <small className="muted-s">{t('Not available yet', 'مش متاح لسه')}</small>;
};

function CampaignModal({ c, onClose, onSaved }: { c: ApiCampaign | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const typeName = useTypeName();
  const local = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');
  const [d, setD] = useState({ name: c?.name ?? '', desc: c?.description ?? '', type: (c?.type ?? 'featured') as CampaignType, start: local(c?.starts_at), end: local(c?.ends_at) });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const started = !!c && c.status !== 'draft';
  const save = async () => {
    if (d.name.trim().length < 2) return setErr(t('Add a name.', 'اكتب اسم.'));
    if (d.start && d.end && d.end <= d.start) return setErr(t('End must be after start.', 'النهاية لازم بعد البداية.'));
    setBusy(true); setErr(null);
    const body = {
      name: d.name.trim(), description: d.desc.trim() || null,
      ...(started ? {} : { type: d.type, starts_at: d.start ? new Date(`${d.start}T00:00:00`).toISOString() : null }),
      ends_at: d.end ? new Date(`${d.end}T23:59:00`).toISOString() : null,
    };
    try {
      if (c) await updateCampaign(c.id, body); else await createCampaign(body);
      toastMsg(c ? t('Campaign saved', 'الحملة اتحفظت') : t('Campaign saved as draft', 'الحملة اتحفظت مسودة'), 'megaphone');
      onSaved(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not save the campaign', 'معرفناش نحفظ الحملة'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay title={c ? c.name : t('New campaign', 'حملة جديدة')} sub={t('Campaign records; reach and clicks are not tracked.', 'سجلات حملات؛ الوصول والضغطات مش بيتتبعوا.')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          <Field label={t('Name', 'الاسم')} htmlFor="cmp-n" req><input id="cmp-n" className="input" maxLength={150} value={d.name} onChange={set('name')} /></Field>
          <Field label={t('Kind', 'النوع')} htmlFor="cmp-t" hint={started ? t('Fixed once the campaign started.', 'مبيتغيّرش بعد ما الحملة تبدأ.') : t('Featured campaigns hold featured property placements.', 'الحملات المميّزة بتشيل تمييز العقارات.')}>
            <select id="cmp-t" className="select" disabled={started} value={d.type} onChange={set('type')}>
              {(['featured', 'discount', 'announcement'] as const).map((k) => <option key={k} value={k}>{typeName(k)}</option>)}
            </select>
          </Field>
          <Field label={t('Description (optional)', 'وصف (اختياري)')} htmlFor="cmp-d"><textarea id="cmp-d" className="textarea" maxLength={2000} value={d.desc} onChange={set('desc')} /></Field>
          <div className="fg">
            <Field label={t('Start (optional)', 'البداية (اختياري)')} htmlFor="cmp-start" hint={t('Empty = when you start it', 'فاضي = لما تبدأها')}><input id="cmp-start" className="input" type="date" disabled={started} value={d.start} onChange={set('start')} /></Field>
            <Field label={t('End (optional)', 'النهاية (اختياري)')} htmlFor="cmp-end"><input id="cmp-end" className="input" type="date" value={d.end} onChange={set('end')} /></Field>
          </div>
          <div className="fg">
            <Field label={t('Channel', 'القناة')} htmlFor="cmp-ch" hint={t('Not available yet', 'مش متاح لسه')}><input id="cmp-ch" className="input" disabled placeholder={t('e.g. Instagram', 'مثلاً: إنستجرام')} /></Field>
            <Field label={t('Audience', 'الجمهور')} htmlFor="cmp-aud" hint={t('Not available yet', 'مش متاح لسه')}><select id="cmp-aud" className="select" disabled><option>{t('All users', 'كل المستخدمين')}</option></select></Field>
          </div>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={() => { void save(); }} loading={busy} label={c ? t('Save', 'احفظ') : t('Save as draft', 'احفظ مسودة')} />} />
  );
}

/** 8.5: what MAKANZA records for one campaign. Per-currency totals are never summed together. */
function AnalyticsDrawer({ c, onClose }: { c: ApiCampaign; onClose: () => void }) {
  const { t, num } = useI18n();
  const live = useLive<ApiCampaignAnalytics & { id: number }>(useCallback(async () => [{ ...(await campaignAnalytics(c.id)), id: c.id }], [c.id]));
  const a = live.rows[0];
  const NA = () => <span className="muted-s" style={{ opacity: 0.6 }}>— · {t('Not available yet', 'مش متاح لسه')}</span>;
  return (
    <Overlay kind="drawer" onClose={onClose} title={c.name} sub={t('Campaign results', 'نتائج الحملة')}
      body={<LiveState live={live}>{a && <>
        <h4 style={{ margin: '0 0 8px' }}>{t('Coupons', 'الكوبونات')}</h4>
        <KV rows={[
          [t('Coupons in this campaign', 'كوبونات الحملة'), num(a.coupons.count)],
          [t('Times used', 'مرات الاستخدام'), num(a.coupons.redemptions)],
          ...(a.coupons.discounts.length
            ? a.coupons.discounts.map((d): [string, string] => [`${t('Discount given', 'خصم اتعمل')} (${d.currency})`, `${num(Number(d.amount))} ${d.currency} · ${t(`${d.redemptions} uses`, `${d.redemptions} استخدام`)}`])
            : [[t('Discount given', 'خصم اتعمل'), '—'] as [string, string]]),
          [t('Bookings / rentals with its coupons', 'حجوزات / إيجارات بكوبوناتها'), `${num(a.attributed.bookings)} / ${num(a.attributed.rentals)}`],
        ]} />
        {c.type === 'featured' && <>
          <h4 style={{ margin: '20px 0 8px' }}>{t('Featured placements', 'تمييز العقارات')}</h4>
          <KV rows={[
            [t('Properties featured', 'عقارات اتميّزت'), num(a.featured.properties)],
            [t('Bookings on them during the campaign', 'حجوزات عليها وقت الحملة'), num(a.featured.bookings_in_window)],
            [t('Rentals from those bookings', 'إيجارات من الحجوزات دي'), num(a.featured.rentals_from_those_bookings)],
          ]} />
        </>}
        <h4 style={{ margin: '20px 0 8px' }}>{t('Reach', 'الوصول')}</h4>
        <KV rows={[[t('Impressions', 'مرات الظهور'), <NA key="i" />], [t('Clicks', 'ضغطات'), <NA key="c" />], [t('Attributed sign-ups', 'تسجيلات منسوبة'), <NA key="s" />]]} />
        <p className="muted-s" style={{ marginTop: 12 }}>{t('Bookings on featured properties are counted by date; they were not necessarily caused by the campaign.', 'الحجوزات على العقارات المميّزة محسوبة بالتاريخ؛ مش شرط تكون بسبب الحملة.')}</p>
      </>}</LiveState>} />
  );
}

function CampaignsTab() {
  const { t, num } = useI18n();
  const { fmt, confirm, toastMsg } = useAdmin();
  const { has } = useStaff();
  const [stats, setStats] = useState<ApiCampaign | null>(null);
  const typeName = useTypeName();
  const live = useLive<ApiCampaign>(useCallback(() => adminCampaigns(), []));
  const [edit, setEdit] = useState<ApiCampaign | 'new' | null>(null);
  const C_ = live.rows;
  const range = (c: ApiCampaign) => `${c.starts_at ? fmt.fdate(day(c.starts_at), { day: 'numeric', month: 'short' }) : t('on start', 'عند البدء')} → ${c.ends_at ? fmt.fdate(day(c.ends_at), { day: 'numeric', month: 'short', year: 'numeric' }) : t('open-ended', 'من غير نهاية')}`;

  const act = (c: ApiCampaign, kind: 'start' | 'end') => confirm({
    title: kind === 'start' ? t('Start campaign?', 'تبدأ الحملة؟') : c.status === 'active' ? t('End campaign?', 'تنهي الحملة؟') : t('Cancel campaign?', 'تلغي الحملة؟'),
    body: kind === 'start'
      ? t('It runs now, or on its start date if that is later.', 'هتشتغل دلوقتي، أو في تاريخ بدايتها لو بعدين.')
      : t('The campaign stops and its record is kept. Featured placements it holds are removed.', 'الحملة هتقف وسجلها هيفضل. تمييز العقارات اللي تبعها هيتشال.'),
    label: kind === 'start' ? t('Start', 'ابدأ') : c.status === 'active' ? t('End', 'أنهي') : t('Cancel campaign', 'الغي الحملة'),
    danger: kind === 'end',
    onOk: async () => {
      try {
        const r = kind === 'start' ? await startCampaign(c.id) : await endCampaign(c.id);
        void live.reload();
        toastMsg(r.status === 'scheduled' ? t('Campaign scheduled', 'الحملة اتجدولت') : r.status === 'active' ? t('Campaign started', 'الحملة بدأت') : r.status === 'ended' ? t('Campaign ended', 'الحملة خلصت') : t('Campaign cancelled', 'الحملة اتلغت'), 'megaphone');
      } catch (e) { toastMsg(apiErrText(e, t('Could not update the campaign', 'معرفناش نحدّث الحملة')), 'alert'); }
    },
  });

  return (
    <LiveState live={live}>
      <div className="row between" style={{ marginBottom: 12 }}>
        <span />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEdit('new')}><Icon name="plus" size="sm" />{t('New campaign', 'حملة جديدة')}</button>
      </div>
      <div className="stats">
        <StatCard icon="megaphone" tone="t-cedar" value={num(C_.length)} label={t('Campaigns', 'حملات')} />
        <StatCard icon="play" tone="t-succ" value={num(C_.filter((c) => c.status === 'active').length)} label={t('Running', 'شغالة')} />
        <StatCard icon="star" tone="t-terra" value={num(C_.reduce((s, c) => s + (c.status === 'active' ? c.featured_properties_count ?? 0 : 0), 0))} label={t('Featured placements', 'عقارات مميّزة بحملات')} />
        <StatCard icon="users" tone="t-saff" value="—" label={t('Sign-ups attributed — not available yet', 'تسجيلات منسوبة — مش متاح لسه')} />
      </div>
      {C_.length === 0 ? <p className="muted-s">{t('No campaigns yet.', 'لسه مفيش حملات.')}</p> : (
        <div className="cmp-grid">
          {C_.map((c) => (
            <section className="c cmp" key={c.id}>
              <div className="row between"><span className="eyebrow">{typeName(c.type)}</span><StatusPill map={CMP_API_ST} k={c.status} /></div>
              <h3>{c.name}</h3>
              <p className="muted-s">{range(c)}{c.type === 'featured' && ` · ${t(`${c.featured_properties_count ?? 0} featured`, `${c.featured_properties_count ?? 0} مميّز`)}`}</p>
              {c.description && <p className="muted-s" style={{ whiteSpace: 'pre-wrap' }}>{c.description}</p>}
              <div className="cmp-m" aria-disabled="true" style={{ opacity: 0.55 }}>
                <div><small>{t('Reach', 'الوصول')}</small><b className="num">—</b></div>
                <div><small>{t('Clicks', 'ضغطات')}</small><b className="num">—</b></div>
                <div><small>{t('Channel', 'القناة')}</small><b className="num">—</b></div>
              </div>
              <NotYet />
              <div className="row" style={{ ['--gap' as string]: '8px', marginTop: 12 }}>
                {['draft', 'scheduled', 'active'].includes(c.status) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(c)}><Icon name="edit" size="sm" />{t('Edit', 'عدّل')}</button>}
                {has('marketing_analytics.view') && c.status !== 'draft' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStats(c)}><Icon name="chart" size="sm" />{t('Results', 'النتائج')}</button>}
                {c.status === 'draft' && <button type="button" className="btn btn-outline btn-sm" onClick={() => act(c, 'start')}><Icon name="play" size="sm" />{t('Start', 'ابدأ')}</button>}
                {['draft', 'scheduled', 'active'].includes(c.status) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(c, 'end')}><Icon name="pause" size="sm" />{c.status === 'active' ? t('End', 'أنهي') : t('Cancel', 'الغي')}</button>}
              </div>
            </section>
          ))}
        </div>
      )}
      {edit && <CampaignModal c={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { void live.reload(); }} />}
      {stats && <AnalyticsDrawer c={stats} onClose={() => setStats(null)} />}
    </LiveState>
  );
}

/* ---------------- coupons (8.3): GET/POST/PATCH /admin/coupons, POST …/{id}/disable ---------------- */
function useCouponText() {
  const { t, num } = useI18n();
  const { fmt } = useAdmin();
  return {
    discount: (c: ApiCoupon) => (c.discount_type === 'percent' ? `${num(Number(c.value))}%` : `${num(Number(c.value))} ${c.currency_code ?? ''}`),
    uses: (c: ApiCoupon) => (c.max_redemptions ? `${num(c.redemptions_count)} / ${num(c.max_redemptions)}` : num(c.redemptions_count)),
    validity: (c: ApiCoupon) => (c.valid_until ? `${t('until', 'لحد')} ${fmt.fdate(day(c.valid_until))}` : t('no end date', 'من غير نهاية')),
  };
}

function CouponModal({ c, onClose, onSaved }: { c: ApiCoupon | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const used = (c?.redemptions_count ?? 0) > 0;
  const curs = useLive<{ id: number; code: string; name: string }>(useCallback(async () => (await apiAll<{ code: string; name: string }>('/currencies')).map((x, i) => ({ ...x, id: i + 1 })), []));
  const camps = useLive<ApiCampaign>(useCallback(() => adminCampaigns({ type: 'discount' }).catch(() => [] as ApiCampaign[]), []));
  const [d, setD] = useState({
    code: c?.code ?? '', type: c?.discount_type ?? 'percent', value: c?.value ? String(Number(c.value)) : '', cur: c?.currency_code ?? 'EGP',
    max: c?.max_redemptions ? String(c.max_redemptions) : '', per: c?.per_user_limit ? String(c.per_user_limit) : '1',
    from: c?.valid_from?.slice(0, 10) ?? '', until: c?.valid_until?.slice(0, 10) ?? '', camp: c?.campaign?.id ? String(c.campaign.id) : '',
  });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(d.code.trim())) return setErr(t('Code: 3–40 letters, digits, - or _.', 'الكود: ٣–٤٠ حرف أو رقم أو - أو _.'));
    if (!(Number(d.value) > 0) || (d.type === 'percent' && Number(d.value) > 100)) return setErr(t('Enter a valid discount.', 'اكتب خصم صحيح.'));
    setBusy(true); setErr(null);
    const body = {
      ...(used ? {} : { code: d.code.trim(), discount_type: d.type as ApiCoupon['discount_type'], value: d.value, currency_code: d.type === 'fixed' ? d.cur : null }),
      max_redemptions: d.max ? Number(d.max) : null, per_user_limit: d.per ? Number(d.per) : null,
      valid_from: d.from ? new Date(`${d.from}T00:00:00`).toISOString() : null, valid_until: d.until ? new Date(`${d.until}T23:59:00`).toISOString() : null,
      campaign_id: d.camp ? Number(d.camp) : null,
    };
    try {
      if (c) await updateCoupon(c.id, body); else await createCoupon(body);
      toastMsg(t('Coupon saved', 'الكوبون اتحفظ'), 'tag'); onSaved(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not save the coupon', 'معرفناش نحفظ الكوبون'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay title={c ? c.code : t('New coupon', 'كوبون جديد')} sub={t('Coupons discount the platform commission a student pays — never the rent.', 'الكوبونات بتخصم من عمولة المنصة اللي الطالب بيدفعها — مش من الإيجار.')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          {used && <div className="rule-b sm warn"><Icon name="info" size="sm" /><span>{t('Already used: code and discount are locked.', 'اتستخدم قبل كده: الكود والخصم مقفولين.')}</span></div>}
          <Field label={t('Code', 'الكود')} htmlFor="cp-code" req hint={t('Students type it; saved in capitals.', 'الطالب بيكتبه؛ بيتحفظ بحروف كبيرة.')}><input id="cp-code" className="input" dir="ltr" disabled={used} maxLength={40} value={d.code} onChange={set('code')} /></Field>
          <div className="fg">
            <Field label={t('Discount type', 'نوع الخصم')} htmlFor="cp-type"><select id="cp-type" className="select" disabled={used} value={d.type} onChange={set('type')}><option value="percent">{t('Percent', 'نسبة')}</option><option value="fixed">{t('Fixed amount', 'مبلغ ثابت')}</option></select></Field>
            <Field label={d.type === 'percent' ? t('Percent (1–100)', 'النسبة (١–١٠٠)') : t('Amount', 'المبلغ')} htmlFor="cp-val" req><input id="cp-val" className="input" type="number" min="0" step="any" disabled={used} value={d.value} onChange={set('value')} /></Field>
          </div>
          {d.type === 'fixed' && (
            <Field label={t('Currency', 'العملة')} htmlFor="cp-cur" hint={t('Applies only to commissions in this currency.', 'بيتطبق بس على العمولات بالعملة دي.')}>
              <select id="cp-cur" className="select" disabled={used} value={d.cur} onChange={set('cur')}>{curs.rows.map((x) => <option key={x.code} value={x.code}>{x.code} — {x.name}</option>)}</select>
            </Field>
          )}
          <div className="fg">
            <Field label={t('Total uses (optional)', 'إجمالي الاستخدام (اختياري)')} htmlFor="cp-max" hint={t('Empty = unlimited', 'فاضي = من غير حد')}><input id="cp-max" className="input" type="number" min="1" value={d.max} onChange={set('max')} /></Field>
            <Field label={t('Uses per student (optional)', 'لكل طالب (اختياري)')} htmlFor="cp-per"><input id="cp-per" className="input" type="number" min="1" max="1000" value={d.per} onChange={set('per')} /></Field>
          </div>
          <div className="fg">
            <Field label={t('Valid from (optional)', 'صالح من (اختياري)')} htmlFor="cp-from"><input id="cp-from" className="input" type="date" value={d.from} onChange={set('from')} /></Field>
            <Field label={t('Valid until (optional)', 'صالح لحد (اختياري)')} htmlFor="cp-until"><input id="cp-until" className="input" type="date" value={d.until} onChange={set('until')} /></Field>
          </div>
          <Field label={t('Campaign (optional)', 'الحملة (اختياري)')} htmlFor="cp-camp" hint={t('Discount campaigns only. While linked, the coupon works only when the campaign is running.', 'حملات الخصم بس. طول ما هو مربوط، الكوبون بيشتغل بس والحملة شغالة.')}>
            <select id="cp-camp" className="select" value={d.camp} onChange={set('camp')}>
              <option value="">{t('No campaign', 'من غير حملة')}</option>
              {camps.rows.filter((x) => ['draft', 'scheduled', 'active'].includes(x.status) || String(x.id) === d.camp).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={() => { void save(); }} loading={busy} label={t('Save', 'احفظ')} />} />
  );
}

function CouponDrawer({ id, onClose, onEdit, onChanged }: { id: number; onClose: () => void; onEdit: (c: ApiCoupon) => void; onChanged: () => void }) {
  const { t, num } = useI18n();
  const { fmt, confirm, toastMsg } = useAdmin();
  const txt = useCouponText();
  const live = useLive<ApiCoupon>(useCallback(async () => [await adminCoupon(id)], [id]));
  const c = live.rows[0];
  const disable = () => confirm({
    title: t('Disable this coupon?', 'تقفل الكوبون ده؟'), body: t('Students can no longer use it. Discounts already given stay.', 'الطلاب مش هيقدروا يستخدموه. الخصومات اللي اتعملت بتفضل.'),
    label: t('Disable', 'اقفل'), danger: true,
    onOk: async () => {
      try { await disableCoupon(id); toastMsg(t('Coupon disabled', 'الكوبون اتقفل')); void live.reload(); onChanged(); }
      catch (e) { toastMsg(apiErrText(e, t('Could not disable the coupon', 'معرفناش نقفل الكوبون')), 'alert'); }
    },
  });
  return (
    <Overlay kind="drawer" onClose={onClose} title={c?.code ?? t('Coupon', 'كوبون')}
      body={<LiveState live={live}>{c && <>
        <div className="dw-sec">{c.status === 'active' ? <Pill tone="success">{t('Active', 'شغال')}</Pill> : <Pill tone="muted">{t('Disabled', 'مقفول')}</Pill>} {c.source === 'referral' && <Pill tone="neutral">{t('Referral reward', 'مكافأة دعوة')}</Pill>}</div>
        <KV rows={[
          [t('Discount', 'الخصم'), `${txt.discount(c)} ${t('off the commission', 'من العمولة')}`],
          [t('Used', 'اتستخدم'), txt.uses(c)],
          !!c.per_user_limit && [t('Per student', 'لكل طالب'), String(c.per_user_limit)],
          [t('Valid', 'صالح'), `${c.valid_from ? fmt.fdate(day(c.valid_from)) : t('now', 'من دلوقتي')} → ${c.valid_until ? fmt.fdate(day(c.valid_until)) : t('no end date', 'من غير نهاية')}`],
          !!c.campaign && [t('Campaign', 'الحملة'), c.campaign.name],
          !!c.issued_to && [t('Issued to', 'متاح لـ'), c.issued_to.name],
        ]} />
        <h4 style={{ margin: '20px 0 8px' }}>{t('Latest uses', 'آخر استخدامات')}</h4>
        {c.redemptions?.length ? (
          <div className="mini-list">{c.redemptions.map((r) => (
            <div key={r.id} className="ml-i"><span className="cell-sub" style={{ flex: 1 }}><b>{r.user?.name ?? '—'}</b><small>{t('Commission', 'عمولة')} #{r.commission_id}{r.created_at ? ` · ${fmt.fdate(day(r.created_at))}` : ''}</small></span><span className="ml-r num">−{num(Number(r.discount.amount))} {r.discount.currency}</span></div>
          ))}</div>
        ) : <p className="muted-s">{t('Not used yet.', 'لسه ما اتستخدمش.')}</p>}
      </>}</LiveState>}
      foot={c && c.status === 'active' ? <>
        {c.source === 'manual' && <button type="button" className="btn btn-ghost" onClick={() => onEdit(c)}><Icon name="edit" size="sm" />{t('Edit', 'عدّل')}</button>}
        <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={disable}>{t('Disable', 'اقفل')}</button>
      </> : undefined} />
  );
}

function CouponsTab() {
  const { t, num } = useI18n();
  const txt = useCouponText();
  const live = useLive<ApiCoupon>(useCallback(() => adminCoupons(), []));
  const [edit, setEdit] = useState<ApiCoupon | 'new' | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const C_ = live.rows;
  return (
    <LiveState live={live}>
      <div className="row between" style={{ marginBottom: 12 }}>
        <span />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEdit('new')}><Icon name="plus" size="sm" />{t('New coupon', 'كوبون جديد')}</button>
      </div>
      <div className="stats">
        <StatCard icon="tag" tone="t-cedar" value={num(C_.filter((c) => c.status === 'active').length)} label={t('Active coupons', 'كوبونات شغالة')} />
        <StatCard icon="check" tone="t-succ" value={num(C_.reduce((s, c) => s + c.redemptions_count, 0))} label={t('Times used', 'مرات الاستخدام')} />
        <StatCard icon="users" tone="t-saff" value={num(C_.filter((c) => c.source === 'referral').length)} label={t('Referral rewards issued', 'مكافآت دعوة اتصرفت')} />
      </div>
      <DataTable<ApiCoupon>
        id="coupons" rows={C_} rowKey={(c) => String(c.id)} exportName="coupons"
        placeholder={t('Search codes…', 'دوّر بالكود…')} search={(c) => `${c.code} ${c.campaign?.name ?? ''} ${c.issued_to?.name ?? ''}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'active', label: t('Active', 'شغالة'), test: (c: ApiCoupon) => c.status === 'active' },
          { value: 'disabled', label: t('Disabled', 'مقفولة'), test: (c: ApiCoupon) => c.status === 'disabled' },
          { value: 'referral', label: t('Referral rewards', 'مكافآت الدعوة'), test: (c: ApiCoupon) => c.source === 'referral' },
        ]}
        onRowClick={(c) => setOpen(c.id)}
        columns={[
          { key: 'code', header: t('Code', 'الكود'), render: (c) => <span><b dir="ltr">{c.code}</b>{c.issued_to && <small className="muted-s" style={{ display: 'block' }}>{t('for', 'لـ')} {c.issued_to.name}</small>}</span>, sortValue: (c) => c.code, csv: (c) => c.code },
          { key: 'd', header: t('Discount', 'الخصم'), render: (c) => <span className="num">{txt.discount(c)}</span>, csv: (c) => `${c.value} ${c.discount_type === 'percent' ? '%' : c.currency_code}` },
          { key: 'u', header: t('Used', 'اتستخدم'), render: (c) => <span className="num">{txt.uses(c)}</span>, sortValue: (c) => c.redemptions_count, csv: (c) => String(c.redemptions_count) },
          { key: 'v', header: t('Valid', 'الصلاحية'), render: (c) => <span className="muted-s">{txt.validity(c)}</span>, sortValue: (c) => c.valid_until ?? '9999', csv: (c) => c.valid_until ?? '' },
          { key: 's', header: t('Status', 'الحالة'), render: (c) => (c.status === 'active' ? <Pill tone="success">{t('Active', 'شغال')}</Pill> : <Pill tone="muted">{t('Disabled', 'مقفول')}</Pill>), sortValue: (c) => c.status, csv: (c) => c.status },
        ]} />
      {open !== null && <CouponDrawer id={open} onClose={() => setOpen(null)} onEdit={(c) => { setOpen(null); setEdit(c); }} onChanged={() => { void live.reload(); }} />}
      {edit && <CouponModal c={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { void live.reload(); }} />}
    </LiveState>
  );
}

/* ---------------- referrals (8.4): GET /admin/referrals (`referrals.view`); rules in settings group `referral` (`settings.manage`) ---------------- */
const REF_ST: Record<ApiReferral['status'], [string, string, 'warning' | 'neutral' | 'success' | 'danger']> = {
  pending: ['Signed up', 'سجّل', 'warning'], qualified: ['Qualified', 'اتأهل', 'neutral'], rewarded: ['Rewarded', 'اتكافأ', 'success'], rejected: ['Rejected', 'مرفوض', 'danger'],
};

function ReferralsTab() {
  const { t, num, isAr } = useI18n();
  const { fmt } = useAdmin();
  const { has } = useStaff();
  const live = useLive<ApiReferral>(useCallback(() => adminReferrals(), []));
  const R = live.rows;
  const st = (r: ApiReferral) => { const [en, ar, tone] = REF_ST[r.status]; return <Pill tone={tone}>{isAr ? ar : en}</Pill>; };
  return (
    <>
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="users" tone="t-cedar" value={num(R.length)} label={t('Referred sign-ups', 'تسجيلات بدعوة')} />
          <StatCard icon="check" tone="t-succ" value={num(R.filter((r) => r.status === 'qualified' || r.status === 'rewarded').length)} label={t('Qualified', 'اتأهلوا')} />
          <StatCard icon="tag" tone="t-saff" value={num(R.filter((r) => r.status === 'rewarded').length)} label={t('Rewards issued', 'مكافآت اتصرفت')} />
          <StatCard icon="ban" tone="t-terra" value={num(R.filter((r) => r.status === 'rejected').length)} label={t('Rejected (self-referral)', 'مرفوضة (دعوة لنفسه)')} />
        </div>
        <DataTable<ApiReferral>
          id="referrals" rows={R} rowKey={(r) => String(r.id)} exportName="referrals"
          placeholder={t('Search people…', 'دوّر بالاسم أو الإيميل…')} search={(r) => `${r.referrer?.name ?? ''} ${r.referrer?.email ?? ''} ${r.referred?.name ?? ''} ${r.referred?.email ?? ''} ${r.code ?? ''}`}
          tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...(['pending', 'qualified', 'rewarded', 'rejected'] as const).map((s) => ({ value: s, label: isAr ? REF_ST[s][1] : REF_ST[s][0], test: (r: ApiReferral) => r.status === s }))]}
          columns={[
            { key: 'by', header: t('Invited by', 'الداعي'), render: (r) => <span><b>{r.referrer?.name ?? '—'}</b><small className="muted-s" style={{ display: 'block' }} dir="ltr">{r.code}</small></span>, sortValue: (r) => r.referrer?.name ?? '', csv: (r) => `${r.referrer?.email ?? ''} (${r.code ?? ''})` },
            { key: 'who', header: t('New student', 'الطالب الجديد'), render: (r) => <span><b>{r.referred?.name ?? '—'}</b><small className="muted-s" style={{ display: 'block' }}>{r.referred?.email}</small></span>, sortValue: (r) => r.referred?.name ?? '', csv: (r) => r.referred?.email ?? '' },
            { key: 'st', header: t('Status', 'الحالة'), render: (r) => <span>{st(r)}{r.rejection_reason === 'self_referral' && <small className="muted-s" style={{ display: 'block' }}>{t('Same contact as the inviter', 'نفس بيانات الداعي')}</small>}</span>, sortValue: (r) => r.status, csv: (r) => r.status },
            { key: 'rw', header: t('Reward', 'المكافأة'), render: (r) => (r.reward_coupon ? <span><b dir="ltr">{r.reward_coupon.code}</b><small className="muted-s" style={{ display: 'block' }}>{r.reward_coupon.used ? t('used', 'اتستخدم') : t('not used yet', 'لسه ما اتستخدمش')}</small></span> : <span className="muted-s">{r.status === 'qualified' ? t('No reward set', 'مفيش مكافأة متحددة') : '—'}</span>), csv: (r) => r.reward_coupon?.code ?? '' },
            { key: 'd', header: t('Signed up', 'سجّل'), render: (r) => <span className="muted-s">{r.created_at ? fmt.fdate(day(r.created_at)) : '—'}</span>, sortValue: (r) => r.created_at ?? '', csv: (r) => r.created_at ?? '' },
          ]} />
      </LiveState>
      <div style={{ marginTop: 18 }}>
        {has('settings.manage')
          ? <GroupEditor scope="general" groups={['referral']} title={t('Referral rules', 'قواعد الدعوات')} sub={t('The reward is a single-use coupon on the inviter’s platform fee. Leave the reward type empty to give none.', 'المكافأة كوبون لمرة واحدة على رسوم المنصة للداعي. سيب نوع المكافأة فاضي عشان متديش مكافأة.')} />
          : <p className="muted-s">{t('Referral rules are edited by admins with settings access.', 'قواعد الدعوات بيعدّلها اللي عنده صلاحية الإعدادات.')}</p>}
      </div>
    </>
  );
}

export function LiveMarketingScreen() {
  const { t } = useI18n();
  const { has } = useStaff();
  const tabs: [Tab, string][] = [];
  if (has('campaigns.manage')) tabs.push(['campaigns', t('Campaigns', 'الحملات')]);
  if (has('coupons.manage')) tabs.push(['coupons', t('Coupons', 'الكوبونات')]);
  if (has('referrals.view')) tabs.push(['referrals', t('Referrals', 'الدعوات')]);
  const [tab, setTab] = useState<Tab>(tabs[0]?.[0] ?? 'campaigns');
  return (
    <>
      <PageHead title={t('Marketing & promotions', 'التسويق والعروض')} sub={t('Campaigns and featured placements. Reach and clicks are not tracked.', 'الحملات وتمييز العقارات. الوصول والضغطات مش بيتتبعوا.')} />
      {tabs.length > 1 && <div style={{ marginBottom: 16 }}><Seg value={tab} items={tabs} onChange={setTab} label={t('Marketing sections', 'أقسام التسويق')} /></div>}
      {tabs.length === 0 ? <p className="muted-s">{t('You do not have access to marketing.', 'معندكش صلاحية على التسويق.')}</p> : tab === 'campaigns' ? <CampaignsTab /> : tab === 'coupons' ? <CouponsTab /> : <ReferralsTab />}
    </>
  );
}
