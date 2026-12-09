'use client';

/* Marketing & promotions — live (roadmap 8.2+, D84). Campaigns: GET/POST/PATCH /admin/campaigns, POST …/{id}/start|end
   (`campaigns.manage`). Lifecycle draft → scheduled|running → ended; ending a draft/scheduled campaign cancels it; the
   server starts/ends campaigns on their dates. Featured campaigns hold property placements (set from the property drawer).
   Reach, clicks, channel and audience are in the design but not tracked (Q32): shown disabled as "not available yet". */
import { useCallback, useState } from 'react';
import { adminCampaigns, createCampaign, endCampaign, startCampaign, updateCampaign, type ApiCampaign, type CampaignType } from '@/lib/api/admin';
import { CMP_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { Seg } from '../ui';
import { LiveState, apiErrText, day, useLive, useStaff } from '../ops/live';
import { ModalFoot } from './shared';

type Tab = 'campaigns';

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

function CampaignsTab() {
  const { t, num } = useI18n();
  const { fmt, confirm, toastMsg } = useAdmin();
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
                {c.status === 'draft' && <button type="button" className="btn btn-outline btn-sm" onClick={() => act(c, 'start')}><Icon name="play" size="sm" />{t('Start', 'ابدأ')}</button>}
                {['draft', 'scheduled', 'active'].includes(c.status) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(c, 'end')}><Icon name="pause" size="sm" />{c.status === 'active' ? t('End', 'أنهي') : t('Cancel', 'الغي')}</button>}
              </div>
            </section>
          ))}
        </div>
      )}
      {edit && <CampaignModal c={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { void live.reload(); }} />}
    </LiveState>
  );
}

export function LiveMarketingScreen() {
  const { t } = useI18n();
  const { has } = useStaff();
  const tabs: [Tab, string][] = [];
  if (has('campaigns.manage')) tabs.push(['campaigns', t('Campaigns', 'الحملات')]);
  const [tab, setTab] = useState<Tab>(tabs[0]?.[0] ?? 'campaigns');
  return (
    <>
      <PageHead title={t('Marketing & promotions', 'التسويق والعروض')} sub={t('Campaigns and featured placements. Reach and clicks are not tracked.', 'الحملات وتمييز العقارات. الوصول والضغطات مش بيتتبعوا.')} />
      {tabs.length > 1 && <div style={{ marginBottom: 16 }}><Seg value={tab} items={tabs} onChange={setTab} label={t('Marketing sections', 'أقسام التسويق')} /></div>}
      {tabs.length === 0 ? <p className="muted-s">{t('You do not have access to marketing.', 'معندكش صلاحية على التسويق.')}</p> : tab === 'campaigns' && <CampaignsTab />}
    </>
  );
}
