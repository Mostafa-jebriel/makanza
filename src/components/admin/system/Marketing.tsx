'use client';

/* Marketing & promotions (design ROUTES.marketing + ACT cmpNew/cmpOk/cmpStatus). No discounts (not in the roadmap). */
import { useState } from 'react';
import { L } from '@/lib/i18n';
import { TODAY, addD } from '@/lib/admin/dates';
import { sum, uid } from '@/lib/admin/api';
import { AUD, CMP_ST } from '@/lib/admin/labels';
import type { Audience, CampaignStatus } from '@/lib/admin/types';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { shortNum } from '../charts';
import { ModalFoot, hasErrs, type Errs } from './shared';

export function MarketingScreen() {
  const { t, lt, num, isAr } = useI18n();
  const { db, actions, fmt, p, confirm, toastMsg } = useAdmin();
  const [creating, setCreating] = useState(false);
  const C_ = db.campaigns;

  const setStatus = (id: string, v: CampaignStatus) => confirm({
    title: v === 'running' ? t('Launch campaign?', 'تبدأ الحملة؟') : t('End campaign?', 'تنهي الحملة؟'),
    body: v === 'running' ? t('Its banner (if any) goes live. Tracking isn’t connected yet.', 'البانر بتاعها (لو موجود) هيتنشر. التتبع لسه مش متوصل.') : t('The campaign stops and its record is kept.', 'الحملة هتقف وسجلها هيفضل.'),
    label: v === 'running' ? t('Launch', 'ابدأ') : t('End', 'أنهي'),
    onOk: () => {
      actions.mutate((d, { log }) => {
        const c = d.campaigns.find((x) => x.id === id);
        if (c) c.status = v;
        log('update_campaign', L('Updated campaign', 'حدّث حملة'), id);
      });
      toastMsg(v === 'running' ? t('Campaign launched', 'الحملة بدأت') : t('Campaign ended', 'الحملة خلصت'), 'megaphone');
    },
  });

  return (
    <>
      <PageHead title={t('Marketing & promotions', 'التسويق والعروض')}
        sub={t('Simple campaign records. Discounts aren’t part of the roadmap, so none are offered here.', 'سجلات حملات بسيطة. الخصومات مش في الرود ماب، فمفيش خصومات هنا.')}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}><Icon name="plus" size="sm" />{t('New campaign', 'حملة جديدة')}</button>} />
      <div className="stats">
        <StatCard icon="megaphone" tone="t-cedar" value={num(C_.length)} label={t('Campaigns', 'حملات')} />
        <StatCard icon="play" tone="t-succ" value={num(C_.filter((c) => c.status === 'running').length)} label={t('Running', 'شغالة')} />
        <StatCard icon="users" tone="t-saff" value={num(sum(C_.filter((c) => c.signups), (c) => c.signups ?? 0))} label={t('Sign-ups attributed (mock)', 'تسجيلات منسوبة (تجريبي)')} />
        <StatCard icon="image" tone="t-terra" value={num(db.content.filter((c) => c.kind === 'banner' && c.status === 'published').length)} label={t('Live banners', 'بانرات منشورة')} href={p('content')} />
      </div>
      <div className="cmp-grid">
        {C_.map((c) => (
          <section className="c cmp" key={c.id}>
            <div className="row between"><span className="eyebrow">{lt(AUD[c.audience])}</span><StatusPill map={CMP_ST} k={c.status} /></div>
            <h3>{lt(c.name)}</h3>
            <p className="muted-s">{lt(c.channel)} · {fmt.fdate(c.start, { day: 'numeric', month: 'short' })} → {fmt.fdate(c.end, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            {c.tracked ? (
              <>
                <div className="cmp-m">
                  <div><small>{t('Reach', 'الوصول')}</small><b className="num">{c.reach ? shortNum(c.reach, isAr) : '—'}</b></div>
                  <div><small>{t('Clicks', 'ضغطات')}</small><b className="num">{c.clicks ? shortNum(c.clicks, isAr) : '—'}</b></div>
                  <div><small>{t('Sign-ups', 'تسجيلات')}</small><b className="num">{num(c.signups ?? 0)}</b></div>
                </div>
                <small className="muted-s">{t('Performance figures are mock — no analytics connected.', 'أرقام الأداء تجريبية — مفيش أدوات تحليل متوصلة.')}</small>
              </>
            ) : (
              <div className="na sm"><Icon name="info" size="sm" /><p>{t('No tracking data — not launched yet.', 'مفيش بيانات تتبع — لسه ما بدأتش.')}</p></div>
            )}
            <div className="row" style={{ ['--gap' as string]: '8px', marginTop: 12 }}>
              {c.status === 'running' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(c.id, 'ended')}><Icon name="pause" size="sm" />{t('End', 'أنهي')}</button>}
              {c.status === 'draft' && <button type="button" className="btn btn-outline btn-sm" onClick={() => setStatus(c.id, 'running')}><Icon name="play" size="sm" />{t('Launch', 'ابدأ')}</button>}
            </div>
          </section>
        ))}
      </div>
      {creating && <CampaignModal onClose={() => setCreating(false)} />}
    </>
  );
}

function CampaignModal({ onClose }: { onClose: () => void }) {
  const { t, lt } = useI18n();
  const { actions, toastMsg } = useAdmin();
  const [d, setD] = useState({ en: '', ar: '', ch: '', aud: 'students' as Audience, start: addD(TODAY, 7), end: addD(TODAY, 37) });
  const [er, setEr] = useState<Errs>({});
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const ok = () => {
    const e: Errs = {};
    (['en', 'ar', 'ch'] as const).forEach((k) => { if (d[k].trim().length < 2) e[k] = t('Required', 'مطلوب'); });
    if (d.end <= d.start) e.end = t('End must be after start.', 'النهاية لازم بعد البداية.');
    setEr(e);
    if (hasErrs(e)) return;
    actions.mutate((db, { log }) => {
      db.campaigns.push({ id: uid('cmp'), name: L(d.en.trim(), d.ar.trim()), channel: L(d.ch.trim(), d.ch.trim()), start: d.start, end: d.end, status: 'draft', audience: d.aud, tracked: false });
      log('create_campaign', L('Created campaign', 'عمل حملة'), d.en.trim().slice(0, 30));
    });
    onClose();
    toastMsg(t('Campaign saved as draft', 'الحملة اتحفظت مسودة'), 'megaphone');
  };
  return (
    <Overlay title={t('New campaign', 'حملة جديدة')} sub={t('A simple record — tracking can be connected later.', 'سجل بسيط — التتبع ممكن يتوصل بعدين.')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); ok(); }} noValidate>
          <Field label={t('Name (English)', 'الاسم (إنجليزي)')} htmlFor="cmp-en" req error={er.en}><input id="cmp-en" className="input" value={d.en} onChange={set('en')} /></Field>
          <Field label={t('Name (Arabic)', 'الاسم (عربي)')} htmlFor="cmp-ar" req error={er.ar}><input id="cmp-ar" className="input" dir="rtl" value={d.ar} onChange={set('ar')} /></Field>
          <Field label={t('Channel', 'القناة')} htmlFor="cmp-ch" req error={er.ch}><input id="cmp-ch" className="input" placeholder={t('e.g. Instagram', 'مثلاً: إنستجرام')} value={d.ch} onChange={set('ch')} /></Field>
          <Field label={t('Audience', 'الجمهور')} htmlFor="cmp-aud">
            <select id="cmp-aud" className="select" value={d.aud} onChange={set('aud')}>
              {(['students', 'owners', 'all'] as const).map((k) => <option key={k} value={k}>{lt(AUD[k])}</option>)}
            </select>
          </Field>
          <div className="fg">
            <Field label={t('Start', 'البداية')} htmlFor="cmp-start" error={er.start}><input id="cmp-start" className="input" type="date" min={TODAY} value={d.start} onChange={set('start')} /></Field>
            <Field label={t('End', 'النهاية')} htmlFor="cmp-end" error={er.end}><input id="cmp-end" className="input" type="date" min={TODAY} value={d.end} onChange={set('end')} /></Field>
          </div>
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={ok} label={t('Save as draft', 'احفظ مسودة')} />} />
  );
}
