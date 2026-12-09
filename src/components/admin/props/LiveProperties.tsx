'use client';

/* Admin Properties — live (roadmap 7.3, matrix 3.14). API:
   GET /admin/properties, GET /admin/properties/{id} (`properties.view_all`);
   POST …/approve · /reject {reason} · /revoke {reason} (`properties.approve`);
   POST …/feature {featured_until?, campaign_id?} · /unfeature (`properties.feature`; 8.2 placements end on their date or with their campaign); ownership proofs via the verification queue (`properties.verify`).
   Occupancy, prices per room/bed and related requests have no admin property API yet, so the design's extra
   columns and detail sections are not shown here. */
import { Suspense, useCallback, useState } from 'react';
import {
  adminCampaigns, adminProperties, adminProperty, propertyApproval, propertyFeature, verificationsOf,
  type ApiAdminProperty, type ApiCampaign, type ApiVerificationRequest,
} from '@/lib/api/admin';
import { PROP_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from '../ops/shared';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from '../ops/live';
import { VerificationList, saveDecision, type VerificationAsk } from '../verify/VerificationList';
import { LiveOwnershipQueue } from './LiveOwnership';

type Prompt = { kind: 'reject' | 'revoke'; id: number } | { kind: VerificationAsk; id: number; requestId: number } | null;

export function LivePropertiesScreen({ openId }: { openId?: number }) {
  return <Suspense fallback={null}><LiveProperties initialOpen={openId} /></Suspense>;
}

function LiveProperties({ initialOpen }: { initialOpen?: number }) {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const q = useOpsQuery();
  const live = useLive<ApiAdminProperty>(adminProperties);
  const [openId, setOpenId] = useState<number | null>(initialOpen ?? null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const R = live.rows;
  const n = (f: (x: ApiAdminProperty) => boolean) => num(R.filter(f).length);

  return (
    <>
      <PageHead title={t('Properties', 'العقارات')} sub={t('Review, approve and monitor every property. Hierarchy: Property → Units → Rooms → Beds.', 'راجع ووافق وتابع كل عقار. الترتيب: عقار ← وحدات ← أوض ← سراير.')} />
      <LiveOwnershipQueue />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="building" tone="t-cedar" value={num(R.length)} label={t('All properties', 'كل العقارات')} />
          <StatCard icon="clock" tone="t-saff" value={n((x) => x.display_status === 'pending')} label={t('Pending approval', 'مستنية موافقة')} />
          <StatCard icon="verified" tone="t-succ" value={n((x) => x.display_status === 'available' || x.display_status === 'rented')} label={t('Approved & active', 'موافق عليها ونشطة')} />
          <StatCard icon="star" tone="t-terra" value={n((x) => x.is_featured)} label={t('Featured', 'مميّزة')} />
        </div>
        <DataTable<ApiAdminProperty>
          id="live-properties" rows={R} rowKey={(x) => String(x.id)} exportName="properties" tab={q.tab}
          placeholder={t('Search property, owner or ID…', 'دوّر بالعقار أو المالك أو الكود…')}
          search={(x) => `${x.id} ${x.title} ${x.landlord?.name ?? ''} ${x.location.name ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            ...Object.entries(PROP_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (x: ApiAdminProperty) => x.display_status === k })),
            { value: 'featured', label: t('Featured', 'مميّزة'), test: (x: ApiAdminProperty) => x.is_featured },
          ]}
          dateFilter={{ label: t('Created', 'اتعمل'), get: (x) => day(x.created_at) }}
          columns={[
            { key: 'name', header: t('Property', 'العقار'), render: (x) => <span><b>{x.title}</b>{x.is_featured && <> <Icon name="star" size="xs" /></>}<small className="muted-s" style={{ display: 'block' }}>{[x.property_type.name, x.location.name].filter(Boolean).join(' · ')}</small></span>, sortValue: (x) => x.title, csv: (x) => x.title },
            { key: 'owner', header: t('Owner', 'المالك'), render: (x) => x.landlord?.name ?? '—', sortValue: (x) => x.landlord?.name ?? '', csv: (x) => x.landlord?.name ?? '' },
            { key: 'units', header: t('Units', 'الوحدات'), render: (x) => <span className="num">{num(x.units_count ?? 0)}</span>, sortValue: (x) => x.units_count ?? 0, csv: (x) => x.units_count ?? 0 },
            { key: 'status', header: t('Status', 'الحالة'), render: (x) => (x.display_status ? <StatusPill map={PROP_API_ST} k={x.display_status} /> : '—'), sortValue: (x) => x.display_status ?? '', csv: (x) => x.display_status ?? '' },
            { key: 'date', header: t('Created', 'اتعمل'), render: (x) => <span className="muted-s">{x.created_at ? fmt.fdate(day(x.created_at)) : '—'}</span>, sortValue: (x) => x.created_at ?? '', csv: (x) => x.created_at ?? '' },
            { key: 'id', header: 'ID', render: (x) => <code>{x.id}</code>, sortValue: (x) => x.id, csv: (x) => x.id },
          ]}
          onRowClick={(x) => setOpenId(x.id)}
        />
      </LiveState>
      {openId != null && <PropertyDrawer id={openId} onClose={() => setOpenId(null)} onChanged={live.replace} />}
    </>
  );
}

function PropertyDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: (x: ApiAdminProperty) => void }) {
  const { t, num } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const load = useCallback(async () => [await adminProperty(id)], [id]);
  const live = useLive<ApiAdminProperty>(load);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [busy, setBusy] = useState(false);
  const [vKey, setVKey] = useState(0);
  const [featuring, setFeaturing] = useState(false);
  const x = live.rows[0];
  const keep = (p: ApiAdminProperty) => { void live.reload(); onChanged(p); };
  const canApprove = has('properties.approve'), canFeature = has('properties.feature'), canVerify = has('properties.verify');

  const approve = () => confirm({
    title: t('Approve this property?', 'توافق على العقار ده؟'),
    body: t('Its listings can go live once they are approved too. This is recorded in the audit log.', 'إعلاناته تقدر تتنشر لما تتوافق هي كمان. ده بيتسجّل في سجل النشاط.'),
    label: t('Approve', 'وافق'),
    onOk: async () => {
      setBusy(true);
      try { keep(await propertyApproval(id, 'approve')); toastMsg(t('Property approved', 'العقار اتوافق عليه')); }
      catch (e) { toastMsg(apiErrText(e, t('Could not approve the property', 'معرفناش نوافق على العقار')), 'alert'); }
      finally { setBusy(false); }
    },
  });
  const feature = (on: boolean) => async () => {
    setBusy(true);
    try { keep(await propertyFeature(id, on)); toastMsg(on ? t('Property featured', 'العقار اتميّز') : t('Feature removed', 'التمييز اتشال')); }
    catch (e) { toastMsg(apiErrText(e, t('Could not change featuring', 'معرفناش نغيّر التمييز')), 'alert'); }
    finally { setBusy(false); }
  };
  const approveOwnership = (requestId: number) => confirm({
    title: t('Approve this ownership proof?', 'توافق على إثبات الملكية ده؟'),
    body: t('The property counts as verified. This is recorded in the audit log.', 'العقار هيتحسب موثّق. ده بيتسجّل في سجل النشاط.'),
    label: t('Approve', 'وافق'),
    onOk: async () => {
      const e = await saveDecision(requestId, 'approve', null, t('Could not approve', 'معرفناش نوافق'));
      if (e) toastMsg(e, 'alert'); else { toastMsg(t('Ownership approved', 'الملكية اتقبلت')); setVKey((k) => k + 1); }
    },
  });

  const cover = x?.images?.find((i) => i.is_cover) ?? x?.images?.[0];
  const st = x?.approval_status;
  const hasActions = x && ((canApprove && (st === 'pending' || st === 'approved')) || canFeature);
  return (
    <>
      {prompt == null && (
        <Overlay kind="drawer" onClose={onClose} title={x ? x.title : `#${id}`}
          body={<LiveState live={live}>{x && <>
            {cover && <img src={cover.url} alt={cover.alt_text ?? ''} style={{ width: '100%', borderRadius: 12, aspectRatio: '16/9', objectFit: 'cover', marginBottom: 12 }} />}
            <div className="dw-sec">{x.display_status && <StatusPill map={PROP_API_ST} k={x.display_status} />} {x.is_featured && <span className="badge badge-soft"><Icon name="star" size="xs" />{t('Featured', 'مميّز')}{x.featured_until ? ` · ${t('until', 'لحد')} ${fmt.fdate(day(x.featured_until))}` : ''}</span>}</div>
            <KV rows={[
              [t('Owner', 'المالك'), x.landlord ? `${x.landlord.name} · #${x.landlord.id}` : '—'],
              [t('Type', 'النوع'), x.property_type.name ?? '—'],
              [t('Area', 'المنطقة'), x.location.name ?? '—'],
              [t('Address', 'العنوان'), x.address_line ?? '—'],
              [t('Created', 'اتعمل'), x.created_at ? fmt.fdate(day(x.created_at)) : '—'],
              !!x.approval_reviewed_at && [t('Reviewed', 'اتراجع'), fmt.fdate(day(x.approval_reviewed_at))],
              !!x.approval_rejection_reason && [t('Rejection reason', 'سبب الرفض'), `“${x.approval_rejection_reason}”`],
            ]} />
            {x.description && <p className="muted" style={{ marginTop: 12 }}>{x.description}</p>}
            <h4 style={{ margin: '20px 0 8px' }}>{t('Units', 'الوحدات')} <small className="muted-s num">({num(x.units?.length ?? 0)})</small></h4>
            {x.units?.length ? (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                {x.units.map((u) => (
                  <li key={u.id}><b>{u.name}</b> <small className="muted-s">· {[t(`${num(u.bedrooms)} bedrooms`, `${num(u.bedrooms)} أوض نوم`), u.rental_mode.replace(/_/g, ' '), u.status].join(' · ')}</small></li>
                ))}
              </ul>
            ) : <p className="muted-s">{t('No units yet.', 'مفيش وحدات لسه.')}</p>}
            {x.amenities?.length ? <>
              <h4 style={{ margin: '20px 0 8px' }}>{t('Amenities', 'المميزات')}</h4>
              <div className="row wrap" style={{ ['--gap' as string]: '6px' }}>{x.amenities.map((a) => <span key={a.id} className="badge badge-soft">{a.name}</span>)}</div>
            </> : null}
            {canVerify && <OwnershipPanel key={vKey} propertyId={x.id} onApprove={approveOwnership} onAsk={(kind, requestId) => setPrompt({ kind, id, requestId })} />}
            {!hasActions && <p className="muted-s" style={{ marginTop: 16 }}>{t('Your role can view properties but not change them.', 'دورك يقدر يشوف العقارات بس مايقدرش يغيّرها.')}</p>}
          </>}</LiveState>}
          foot={hasActions ? <>
            {canFeature && <button type="button" className="btn btn-ghost" disabled={busy} onClick={x.is_featured ? feature(false) : () => setFeaturing(true)}><Icon name="star" size="sm" />{x.is_featured ? t('Remove feature', 'شيل التمييز') : t('Feature', 'ميّز')}</button>}
            {canApprove && st === 'approved' && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setPrompt({ kind: 'revoke', id })}>{t('Revoke approval', 'اسحب الموافقة')}</button>}
            {canApprove && st === 'pending' && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setPrompt({ kind: 'reject', id })}>{t('Reject', 'ارفض')}</button>}
            {canApprove && st === 'pending' && <button type="button" className="btn btn-primary" disabled={busy} onClick={approve}><Icon name="check" size="sm" />{t('Approve', 'وافق')}</button>}
          </> : undefined}
        />
      )}
      {featuring && <FeatureModal id={id} onClose={() => setFeaturing(false)} onDone={(p) => { keep(p); toastMsg(t('Property featured', 'العقار اتميّز')); }} />}
      {prompt && (prompt.kind === 'reject' || prompt.kind === 'revoke') && (
        <TextPrompt
          title={prompt.kind === 'reject' ? t('Reject this property?', 'ترفض العقار ده؟') : t('Revoke the approval?', 'تسحب الموافقة؟')}
          body={prompt.kind === 'reject'
            ? t('The owner sees the reason and can fix the property and send it again.', 'المالك هيشوف السبب ويقدر يعدّل العقار ويبعته تاني.')
            : t('The property stops being approved and its listings stop showing. The owner sees the reason.', 'العقار مش هيبقى موافق عليه وإعلاناته هتختفي. المالك هيشوف السبب.')}
          label={t('Reason', 'السبب')} required max={500} okLabel={prompt.kind === 'reject' ? t('Reject', 'ارفض') : t('Revoke', 'اسحب')} danger
          onClose={() => setPrompt(null)}
          onSubmit={async (reason) => {
            try {
              keep(await propertyApproval(prompt.id, prompt.kind, reason));
              toastMsg(prompt.kind === 'reject' ? t('Property rejected', 'العقار اترفض') : t('Approval revoked', 'الموافقة اتسحبت'));
              return null;
            } catch (e) { return apiErrText(e, t('Could not save the decision', 'معرفناش نحفظ القرار')); }
          }}
        />
      )}
      {prompt && (prompt.kind === 'vreject' || prompt.kind === 'vinfo') && (
        <TextPrompt
          title={prompt.kind === 'vreject' ? t('Reject this ownership proof?', 'ترفض إثبات الملكية ده؟') : t('Ask for more information?', 'تطلب معلومات زيادة؟')}
          body={t('The owner sees your note and can send a new request.', 'المالك هيشوف ملاحظتك ويقدر يبعت طلب جديد.')}
          label={t('Note to the owner', 'ملاحظة للمالك')} required max={500}
          okLabel={prompt.kind === 'vreject' ? t('Reject', 'ارفض') : t('Ask', 'اطلب')} danger={prompt.kind === 'vreject'}
          onClose={() => setPrompt(null)}
          onSubmit={async (note) => {
            const e = await saveDecision(prompt.requestId, prompt.kind, note, t('Could not save the decision', 'معرفناش نحفظ القرار'));
            if (!e) { toastMsg(t('Decision saved', 'القرار اتحفظ')); setVKey((k) => k + 1); }
            return e;
          }}
        />
      )}
    </>
  );
}

/** 8.2: feature with an optional end date and an active featured campaign (campaign list needs `campaigns.manage`). */
function FeatureModal({ id, onClose, onDone }: { id: number; onClose: () => void; onDone: (p: ApiAdminProperty) => void }) {
  const { t } = useI18n();
  const { has } = useStaff();
  const canCampaigns = has('campaigns.manage');
  const camps = useLive<ApiCampaign>(useCallback(async () => (canCampaigns ? adminCampaigns({ type: 'featured', status: 'active' }) : []), [canCampaigns]));
  const [until, setUntil] = useState('');
  const [cid, setCid] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = async () => {
    setBusy(true); setErr(null);
    try {
      onDone(await propertyFeature(id, true, { featured_until: until ? new Date(`${until}T23:59:00`).toISOString() : null, campaign_id: cid ? Number(cid) : null }));
      onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not feature the property', 'معرفناش نميّز العقار'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay title={t('Feature this property', 'ميّز العقار ده')} sub={t('Featured properties rank first in search.', 'العقارات المميّزة بتظهر الأول في البحث.')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); void ok(); }} noValidate>
          {canCampaigns && (
            <Field label={t('Campaign (optional)', 'الحملة (اختياري)')} htmlFor="ft-c" hint={t('Only running featured campaigns. The placement ends with the campaign.', 'الحملات المميّزة الشغالة بس. التمييز بيخلص مع الحملة.')}>
              <select id="ft-c" className="select" value={cid} onChange={(e) => setCid(e.target.value)}>
                <option value="">{t('No campaign', 'من غير حملة')}</option>
                {camps.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={t('Featured until (optional)', 'مميّز لحد (اختياري)')} htmlFor="ft-u" hint={t('Empty = until removed (or the campaign ends).', 'فاضي = لحد ما يتشال (أو الحملة تخلص).')}>
            <input id="ft-u" className="input" type="date" min={new Date().toISOString().slice(0, 10)} value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy} onClick={() => { void ok(); }}><Icon name="star" size="sm" />{t('Feature', 'ميّز')}</button>
      </>} />
  );
}

function OwnershipPanel({ propertyId, onApprove, onAsk }: { propertyId: number; onApprove: (id: number) => void; onAsk: (kind: VerificationAsk, id: number) => void }) {
  const { t } = useI18n();
  const load = useCallback(() => verificationsOf('property', propertyId), [propertyId]);
  const live = useLive<ApiVerificationRequest>(load);
  return (
    <>
      <h4 style={{ margin: '20px 0 8px' }}>{t('Ownership verification', 'توثيق الملكية')}</h4>
      <LiveState live={live}>
        <VerificationList rows={live.rows} onApprove={onApprove} onAsk={onAsk} empty={t('No ownership proof sent yet.', 'المالك لسه مابعتش إثبات ملكية.')} />
      </LiveState>
    </>
  );
}
