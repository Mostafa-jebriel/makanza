'use client';

/* Property status workflow + edit / preview overlays (design p-properties.js propAction, editPropModal,
   saveProp, previewProp). Submit ≠ Approve ≠ Publish: the owner submits, MAKANZA approves, the owner publishes. */
import { useCallback, useState, type ReactNode } from 'react';
import { FACILITY, FURNISHING, PROPERTY_TYPE, AREA, UNIVERSITY } from '@/lib/portal/labels';
import { OWNER_TODAY, priceUnit as priceUnitOf } from '@/lib/owner/api';
import type { OwnerProperty } from '@/lib/owner/types';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useOwner } from '@/components/owner/OwnerPortal';
import { Field, Overlay, useFakeLoad } from '@/components/portal/ui';

export type PropAct = 'unpublish' | 'publish' | 'submit' | 'archive' | 'delete';
export interface PropActions { action: (id: string, v: PropAct) => void; edit: (id: string) => void; preview: (id: string) => void; modal: ReactNode }

export function usePropActions(): PropActions {
  const { t, lt, num, money } = useI18n();
  const i18n = useI18n();
  const { toast } = useApp();
  const { api, db, actions, confirm, openOverlay, closeOverlay } = useOwner();
  const [editId, setEditId] = useState<string | null>(null);
  const closeEdit = useCallback(() => setEditId(null), []);

  const action = (id: string, v: PropAct) => {
    const p = api.prop(id);
    if (!p) return;
    const run = (fn: (x: OwnerProperty, c: Parameters<Parameters<typeof actions.mutate>[0]>[1]) => void, msg: string) => {
      actions.mutate((d, c) => { const x = d.properties.find((q) => q.id === id); if (!x) return; fn(x, c); x.updatedAt = OWNER_TODAY; });
      closeOverlay();
      toast(msg);
    };
    if (v === 'unpublish') confirm({
      title: t('Unpublish this property?', 'توقف نشر العقار؟'),
      body: t('Students won’t see it anymore. It stays approved, so you can publish it again anytime.', 'الطلبة مش هيشوفوه. هيفضل متقبل وتقدر تنشره تاني في أي وقت.'),
      label: t('Unpublish', 'إيقاف النشر'),
      onOk: () => run((x) => { x.status = 'unpublished'; }, t('Property unpublished', 'العقار اتوقف نشره')),
    });
    if (v === 'publish') run((x) => { x.status = 'published'; x.publishedAt = OWNER_TODAY; }, t('Property is visible to students again', 'العقار ظاهر للطلبة تاني'));
    if (v === 'submit') {
      if (!p.photos.length || !api.roomsOf(id).length) { toast(t('Add at least one photo and one room before submitting', 'ضيف صورة وأوضة على الأقل قبل الإرسال'), 'alert'); return; }
      confirm({
        title: t('Submit for approval?', 'تبعته للمراجعة؟'),
        body: t('The MAKANZA team will review your listing (usually within 1–2 working days). It will not be visible to students until it’s approved.', 'فريق مكانزا هيراجع الإعلان (عادةً خلال ١–٢ يوم عمل). مش هيظهر للطلبة غير بعد الموافقة.'),
        label: t('Submit', 'ابعت'),
        onOk: () => run((x, { logAct, notify }) => {
          x.status = 'pending_approval'; x.submittedAt = OWNER_TODAY; x.rejectionReason = undefined;
          logAct('approval', `“${x.name.en}” submitted for approval`, `«${x.name.ar}» اتبعت للمراجعة`);
          notify('approval', { en: 'Property submitted for approval', ar: 'العقار اتبعت للمراجعة' }, { en: `“${x.name.en}” is pending review.`, ar: `«${x.name.ar}» مستني المراجعة.` }, `/owner/properties/${x.id}`);
        }, t('Submitted — pending approval', 'اتبعت — مستني الموافقة')),
      });
    }
    if (v === 'archive') {
      const active = db.rentals.some((r) => r.propertyId === id && ['active', 'upcoming'].includes(r.status));
      confirm({
        title: t('Archive this property?', 'تأرشف العقار؟'),
        body: active
          ? t('This property has active or upcoming rentals. Archiving hides the listing but keeps all rental and payment records.', 'العقار ده عليه إيجارات حالية أو قادمة. الأرشفة بتخفي الإعلان بس بتحتفظ بكل السجلات.')
          : t('It will be hidden from students and moved to Archived. Records are kept.', 'هيختفي من الطلبة ويتنقل للأرشيف. السجلات محفوظة.'),
        label: t('Archive', 'أرشفة'),
        onOk: () => run((x) => { x.status = 'archived'; }, t('Property archived', 'العقار اتأرشف')),
      });
    }
    if (v === 'delete') confirm({
      title: t('Request deletion?', 'طلب حذف العقار؟'),
      body: t('Deletion is reviewed by the MAKANZA team to protect rental and payment history. You’ll be notified when it’s processed.', 'الحذف بيتراجع من فريق مكانزا عشان نحافظ على سجل الإيجارات والمدفوعات. هيوصلك إشعار لما يتنفذ.'),
      label: t('Request deletion', 'اطلب الحذف'), danger: true,
      onOk: () => run((x) => { x.deletionRequested = true; }, t('Deletion request sent to MAKANZA (demo)', 'طلب الحذف اتبعت لمكانزا (تجريبي)')),
    });
  };

  const preview = (id: string) => {
    const p = api.prop(id);
    if (!p) return;
    const o = api.occ(id);
    openOverlay({
      title: t('Student preview', 'معاينة الطالب'), sub: t('How this listing appears on the MAKANZA website', 'الإعلان هيظهر إزاي على موقع مكانزا'), size: 'lg',
      body: <>
        {p.status !== 'published' && <div className="notice" style={{ marginBottom: 14 }}><Icon name="info" /><span>{t('Not live — students can’t see this listing until it’s approved and published.', 'مش ظاهر — الطلبة مش هيشوفوه غير بعد الموافقة والنشر.')}</span></div>}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gridTemplateRows: '150px 150px', gap: 8, borderRadius: 16, overflow: 'hidden', marginBottom: 18 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={(p.photos[i] ?? p.photos[0])?.src || imgSrc('hero')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', ...(i === 0 ? { gridRow: 'span 2' } : {}) }} />
          ))}
        </div>
        <div className="row wrap" style={{ ['--gap' as string]: '6px', marginBottom: 10 }}>
          {p.status === 'published' && <span className="badge badge-verified"><Icon name="verified" />{t('Verified', 'متوثق')}</span>}
          <span className="badge badge-soft">{lt(PROPERTY_TYPE[p.type])}</span>
        </div>
        <h2 className="h2" style={{ fontSize: 28 }}>{lt(p.name)}</h2>
        <p className="row muted" style={{ ['--gap' as string]: '6px', margin: '8px 0 14px' }}><Icon name="pin" size="sm" />{lt(AREA[p.area])} · {lt(UNIVERSITY[p.university])}</p>
        <div className="row wrap" style={{ ['--gap' as string]: '10px', marginBottom: 16 }}>
          <span className="price" style={{ fontSize: 24 }}>{money(api.priceFrom(p))}</span>
          <span className="muted-s">{priceUnitOf(i18n, p)}</span>
          <span className="pill tone-success dot">{t(`${o.available} beds available`, `${num(o.available)} سراير متاحة`)}</span>
        </div>
        <p style={{ lineHeight: 1.7 }}>{lt(p.description)}</p>
        <div className="row wrap" style={{ ['--gap' as string]: '8px', marginTop: 14 }}>
          {p.facilities.map((f) => <span key={f} className="chip chip-sm" style={{ pointerEvents: 'none' }}>{lt(FACILITY[f])}</span>)}
        </div>
      </>,
      foot: <button type="button" className="btn btn-ghost" onClick={closeOverlay}>{t('Close', 'إغلاق')}</button>,
    });
  };

  const modal = editId && api.prop(editId) ? <EditPropModal key={editId} p={api.prop(editId)!} onClose={closeEdit} /> : null;
  return { action, edit: setEditId, preview, modal };
}

function EditPropModal({ p, onClose }: { p: OwnerProperty; onClose: () => void }) {
  const { t, lt, isAr } = useI18n();
  const { toast } = useApp();
  const { actions } = useOwner();
  const [loading, fake] = useFakeLoad();
  const [f, setF] = useState({
    nameEn: p.name.en, nameAr: p.name.ar, desc: lt(p.description), type: p.type, phone: p.contactPhone,
    address: lt(p.address), furnishing: p.furnishing, availableFrom: p.pricing.availableFrom,
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setF((s) => ({ ...s, [k]: v }));
    if (err[k]) setErr((s) => { const n = { ...s }; delete n[k]; return n; });
  };

  const save = () => {
    const e: Record<string, string> = {};
    if (!f.nameEn.trim() || f.nameEn.trim().length < 4) e.nameEn = t('Enter a name (4+ characters).', 'اكتب اسم (٤ حروف أو أكتر).');
    if (!f.desc.trim() || f.desc.trim().length < 20) e.desc = t('Describe the place in at least 20 characters.', 'اوصف المكان في ٢٠ حرف على الأقل.');
    if (!/^\+?[\d\s]{10,16}$/.test(f.phone.trim())) e.phone = t('Enter a valid phone number.', 'اكتب رقم صحيح.');
    if (!f.address.trim()) e.address = t('Address is required.', 'العنوان مطلوب.');
    setErr(e);
    const first = ['nameEn', 'desc', 'phone', 'address'].find((k) => e[k]);
    if (first) { setTimeout(() => (document.getElementById('ep-' + first) as HTMLElement | null)?.focus(), 30); return; }
    fake(() => {
      actions.mutate((d) => {
        const x = d.properties.find((q) => q.id === p.id);
        if (!x) return;
        x.name = { en: f.nameEn.trim(), ar: f.nameAr.trim() || f.nameEn.trim() };
        x.description = isAr ? { ...x.description, ar: f.desc } : { ...x.description, en: f.desc };
        x.address = isAr ? { ...x.address, ar: f.address } : { ...x.address, en: f.address };
        Object.assign(x, { type: f.type, contactPhone: f.phone.trim(), furnishing: f.furnishing, updatedAt: OWNER_TODAY });
        x.pricing.availableFrom = f.availableFrom;
      });
      onClose();
      toast(t('Property updated', 'البيانات اتحفظت'));
    });
  };

  return (
    <Overlay
      title={t('Edit property information', 'تعديل بيانات العقار')} size="lg" onClose={onClose}
      sub={p.status === 'published' ? t('Changes to a published listing are visible immediately (demo).', 'التعديلات على إعلان منشور بتظهر على طول (تجريبي).') : ''}
      body={
        <form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field label={t('Property name (English)', 'اسم العقار (إنجليزي)')} htmlFor="ep-nameEn" req error={err.nameEn}>
            <input className="input" id="ep-nameEn" value={f.nameEn} onChange={set('nameEn')} />
          </Field>
          <Field label={t('Property name (Arabic)', 'اسم العقار (عربي)')} htmlFor="ep-nameAr">
            <input className="input" id="ep-nameAr" dir="rtl" value={f.nameAr} onChange={set('nameAr')} />
          </Field>
          <Field label={t('Description', 'الوصف')} htmlFor="ep-desc" req error={err.desc} className="full">
            <textarea className="textarea" id="ep-desc" value={f.desc} onChange={set('desc')} />
          </Field>
          <Field label={t('Type', 'النوع')} htmlFor="ep-type">
            <select className="select" id="ep-type" value={f.type} onChange={set('type')}>
              {Object.entries(PROPERTY_TYPE).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
            </select>
          </Field>
          <Field label={t('Contact phone', 'رقم التواصل')} htmlFor="ep-phone" req error={err.phone}>
            <input className="input" id="ep-phone" dir="ltr" value={f.phone} onChange={set('phone')} />
          </Field>
          <Field label={t('Address', 'العنوان')} htmlFor="ep-address" req error={err.address} className="full">
            <input className="input" id="ep-address" value={f.address} onChange={set('address')} />
          </Field>
          <Field label={t('Furnishing', 'الفرش')} htmlFor="ep-furn">
            <select className="select" id="ep-furn" value={f.furnishing} onChange={set('furnishing')}>
              {Object.entries(FURNISHING).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
            </select>
          </Field>
          <Field label={t('Available from', 'متاح من')} htmlFor="ep-avail">
            <input className="input" id="ep-avail" type="date" value={f.availableFrom} onChange={set('availableFrom')} />
          </Field>
          <button type="submit" hidden />
        </form>
      }
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={save}><Icon name="save" size="sm" />{t('Save changes', 'احفظ')}</button>
      </>}
    />
  );
}
