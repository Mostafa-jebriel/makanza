'use client';

/* Content management — live (roadmap 8.1, D84). Same layout as the design; each section needs its permission:
   pages GET/POST/PATCH/DELETE /admin/cms-pages (`cms_pages.manage`; system pages cannot be deleted, publishing needs text),
   FAQs /admin/faqs + PUT /admin/faqs/order (`faqs.manage`; the design's "audience" is stored as the FAQ category),
   banners /admin/banners (+ multipart image, `banners.manage`), contact messages /admin/contact-messages
   (`contact_messages.manage`). Bodies are Markdown; the website shows them rendered by Laravel (raw HTML escaped). */
import { useCallback, useEffect, useState } from 'react';
import {
  adminBanners, adminCmsPages, adminContactMessages, adminFaqs, createBanner, createCmsPage, createFaq, deleteBanner,
  deleteCmsPage, deleteFaq, openContactMessage, orderFaqs, replaceBannerImage, setContactMessageStatus, updateBanner,
  updateCmsPage, updateFaq,
  type ApiAdminFaq, type ApiBanner, type ApiCmsPage, type ApiContactMessage,
} from '@/lib/api/admin';
import { CNT_ST, CONTACT_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, Pill, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, Section } from '../ui';
import { LiveState, apiErrText, day, useLive, useStaff } from '../ops/live';
import { ModalFoot, SwitchRow } from './shared';

const FAQ_CATS = ['general', 'students', 'owners'] as const;

function useFail() {
  const { toastMsg } = useAdmin();
  return (e: unknown, f: string) => toastMsg(apiErrText(e, f), 'alert');
}
const ErrLine = ({ err }: { err: string | null }) => (err ? <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p> : null);

/* ---------------- pages ---------------- */
function PageModal({ page, onClose, onSaved }: { page: ApiCmsPage | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const [f, setF] = useState({
    slug: page?.slug ?? '', title: page?.title ?? '', body: page?.body ?? '', titleAr: page?.translations?.ar?.title ?? '', bodyAr: page?.translations?.ar?.body ?? '',
    status: page?.status ?? 'draft', seoTitle: page?.seo_title ?? '', seoDesc: page?.seo_description ?? '',
  });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.title.trim()) return setErr(t('Add a title.', 'اكتب عنوان.'));
    if (!page && !f.slug.trim()) return setErr(t('Add a page address.', 'اكتب عنوان الصفحة في الرابط.'));
    setBusy(true); setErr(null);
    const body = {
      title: f.title.trim(), body: f.body || null, status: f.status as ApiCmsPage['status'],
      translations: { ar: { title: f.titleAr.trim() || null, body: f.bodyAr || null } },
      seo_title: f.seoTitle.trim() || null, seo_description: f.seoDesc.trim() || null,
      ...(!page || page.type === 'custom' ? { slug: f.slug.trim() } : {}),
    };
    try {
      if (page) await updateCmsPage(page.id, body); else await createCmsPage(body);
      toastMsg(f.status === 'published' ? t('Page saved and published', 'الصفحة اتحفظت واتنشرت') : t('Saved as draft', 'اتحفظ مسودة'));
      onSaved(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not save the page', 'معرفناش نحفظ الصفحة'))); }
    finally { setBusy(false); }
  };
  const remove = () => page && confirm({
    title: t('Delete this page?', 'تمسح الصفحة دي؟'), body: t('It disappears from the website. This cannot be undone.', 'هتختفي من الموقع. ده مينفعش يترجع.'), label: t('Delete', 'امسح'), danger: true,
    onOk: async () => {
      try { await deleteCmsPage(page.id); toastMsg(t('Page deleted', 'الصفحة اتمسحت')); onSaved(); onClose(); }
      catch (e) { setErr(apiErrText(e, t('Could not delete the page', 'معرفناش نمسح الصفحة'))); }
    },
  });
  const legal = page?.key === 'privacy' || page?.key === 'terms';
  return (
    <Overlay size="lg" title={page ? page.title : t('New page', 'صفحة جديدة')} onClose={onClose}
      sub={t('Text uses Markdown: # heading, **bold**, - list, [link](https://…). HTML is not allowed.', 'النص بـ Markdown: # عنوان، **عريض**، - قايمة، [لينك](https://…). مفيش HTML.')}
      body={
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          {(!page || page.type === 'custom')
            ? <Field label={t('Page address', 'عنوان الصفحة في الرابط')} htmlFor="pg-slug" req hint={t('Lowercase letters, digits and dashes, e.g. how-to-pay', 'حروف صغيرة وأرقام وشرطة، مثلاً how-to-pay')}><input id="pg-slug" className="input" dir="ltr" value={f.slug} onChange={set('slug')} /></Field>
            : <Field label={t('Page', 'الصفحة')}><input className="input" disabled value={`/${page.slug} · ${t('system page', 'صفحة نظام')}`} /></Field>}
          <Field label={t('Title (English)', 'العنوان (إنجليزي)')} htmlFor="pg-t" req><input id="pg-t" className="input" maxLength={190} value={f.title} onChange={set('title')} /></Field>
          <Field label={t('Title (Arabic)', 'العنوان (عربي)')} htmlFor="pg-ta"><input id="pg-ta" className="input" dir="rtl" maxLength={190} value={f.titleAr} onChange={set('titleAr')} /></Field>
          <Field label={t('Text (English)', 'النص (إنجليزي)')} htmlFor="pg-b"><textarea id="pg-b" className="textarea" rows={8} value={f.body} onChange={set('body')} /></Field>
          <Field label={t('Text (Arabic)', 'النص (عربي)')} htmlFor="pg-ba" hint={t('Empty Arabic fields fall back to English.', 'الخانات العربي الفاضية بتاخد الإنجليزي.')}><textarea id="pg-ba" className="textarea" dir="rtl" rows={8} value={f.bodyAr} onChange={set('bodyAr')} /></Field>
          <Field label={t('Search title (optional)', 'عنوان البحث (اختياري)')} htmlFor="pg-st"><input id="pg-st" className="input" maxLength={190} value={f.seoTitle} onChange={set('seoTitle')} /></Field>
          <Field label={t('Search description (optional)', 'وصف البحث (اختياري)')} htmlFor="pg-sd"><input id="pg-sd" className="input" maxLength={300} value={f.seoDesc} onChange={set('seoDesc')} /></Field>
          <Field label={t('Status', 'الحالة')} htmlFor="pg-s">
            <select id="pg-s" className="select" value={f.status} onChange={set('status')}><option value="draft">{t('Draft', 'مسودة')}</option><option value="published">{t('Published', 'منشور')}</option></select>
          </Field>
          {legal && <div className="rule-b sm warn"><Icon name="alert" size="sm" /><span>{t('Legal pages should be reviewed by a lawyer before publishing.', 'الصفحات القانونية لازم محامي يراجعها قبل النشر.')}</span></div>}
          <ErrLine err={err} />
        </form>
      }
      foot={<>
        {page?.type === 'custom' && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)', marginInlineEnd: 'auto' }} onClick={remove}>{t('Delete', 'امسح')}</button>}
        <ModalFoot onCancel={onClose} onOk={() => { void save(); }} loading={busy} label={t('Save', 'احفظ')} />
      </>} />
  );
}

/* ---------------- banners ---------------- */
function BannerModal({ banner, onClose, onSaved }: { banner: ApiBanner | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const local = (iso: string | null) => (iso ? iso.slice(0, 16) : '');
  const [f, setF] = useState({
    type: banner?.type ?? 'banner', title: banner?.title ?? '', titleAr: banner?.translations?.ar?.title ?? '', alt: banner?.alt_text ?? '', altAr: banner?.translations?.ar?.alt_text ?? '',
    link: banner?.link_url ?? '', placement: banner?.placement ?? 'home', starts: local(banner?.starts_at ?? null), ends: local(banner?.ends_at ?? null),
  });
  const [active, setActive] = useState(banner?.is_active ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  const save = async () => {
    if (!f.title.trim()) return setErr(t('Add a title.', 'اكتب عنوان.'));
    if (!banner && !file) return setErr(t('Choose an image (at least 800×600).', 'اختار صورة (على الأقل ٨٠٠×٦٠٠).'));
    setBusy(true); setErr(null);
    const fields = {
      type: f.type as ApiBanner['type'], title: f.title.trim(), alt_text: f.alt.trim() || null, link_url: f.link.trim() || null, placement: f.placement.trim(),
      starts_at: iso(f.starts), ends_at: iso(f.ends), is_active: active, translations: { ar: { title: f.titleAr.trim() || null, alt_text: f.altAr.trim() || null } },
    };
    try {
      if (banner) {
        await updateBanner(banner.id, fields);
        if (file) { const fd = new FormData(); fd.append('image', file); await replaceBannerImage(banner.id, fd); }
      } else {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => {
          if (v == null) return;
          if (k === 'translations') { if (fields.translations.ar.title) fd.append('translations[ar][title]', fields.translations.ar.title); if (fields.translations.ar.alt_text) fd.append('translations[ar][alt_text]', fields.translations.ar.alt_text); return; }
          fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
        });
        fd.append('image', file!);
        await createBanner(fd);
      }
      toastMsg(t('Banner saved', 'البانر اتحفظ')); onSaved(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not save the banner', 'معرفناش نحفظ البانر'))); }
    finally { setBusy(false); }
  };
  const remove = () => banner && confirm({
    title: t('Delete this banner?', 'تمسح البانر ده؟'), body: t('The banner and its image are removed.', 'البانر وصورته هيتمسحوا.'), label: t('Delete', 'امسح'), danger: true,
    onOk: async () => {
      try { await deleteBanner(banner.id); toastMsg(t('Banner deleted', 'البانر اتمسح')); onSaved(); onClose(); }
      catch (e) { setErr(apiErrText(e, t('Could not delete the banner', 'معرفناش نمسح البانر'))); }
    },
  });
  return (
    <Overlay size="lg" title={banner ? banner.title : t('New banner', 'بانر جديد')} onClose={onClose}
      sub={t('The website does not show banners yet (no banner area in the design); they are served by the API for when one is added.', 'الموقع لسه مبيعرضش بانرات (مفيش مكان ليها في التصميم)؛ الـ API بيقدّمها لما يتضاف مكان.')}
      body={
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          {banner && <img src={banner.image_url} alt={banner.alt_text ?? ''} style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 12, marginBottom: 12 }} />}
          <Field label={banner ? t('Replace image (optional)', 'غيّر الصورة (اختياري)') : t('Image', 'الصورة')} htmlFor="bn-img" req={!banner} hint={t('JPEG, PNG or WebP, at least 800×600, up to 5 MB.', 'JPEG أو PNG أو WebP، على الأقل ٨٠٠×٦٠٠، لحد ٥ ميجا.')}>
            <input id="bn-img" className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label={t('Kind', 'النوع')} htmlFor="bn-type"><select id="bn-type" className="select" value={f.type} onChange={set('type')}><option value="banner">{t('Banner', 'بانر')}</option><option value="promo">{t('Promotion', 'عرض')}</option></select></Field>
          <Field label={t('Title (English)', 'العنوان (إنجليزي)')} htmlFor="bn-t" req><input id="bn-t" className="input" maxLength={190} value={f.title} onChange={set('title')} /></Field>
          <Field label={t('Title (Arabic)', 'العنوان (عربي)')} htmlFor="bn-ta"><input id="bn-ta" className="input" dir="rtl" maxLength={190} value={f.titleAr} onChange={set('titleAr')} /></Field>
          <Field label={t('Image description (English)', 'وصف الصورة (إنجليزي)')} htmlFor="bn-a"><input id="bn-a" className="input" maxLength={190} value={f.alt} onChange={set('alt')} /></Field>
          <Field label={t('Image description (Arabic)', 'وصف الصورة (عربي)')} htmlFor="bn-aa"><input id="bn-aa" className="input" dir="rtl" maxLength={190} value={f.altAr} onChange={set('altAr')} /></Field>
          <Field label={t('Link (optional)', 'لينك (اختياري)')} htmlFor="bn-l" hint={t('https://… or a site path like /en/search', 'https://… أو مسار في الموقع زي /ar/search')}><input id="bn-l" className="input" dir="ltr" maxLength={500} value={f.link} onChange={set('link')} /></Field>
          <Field label={t('Placement', 'المكان')} htmlFor="bn-p" req hint={t('Lowercase key, e.g. home', 'مفتاح بحروف صغيرة، مثلاً home')}><input id="bn-p" className="input" dir="ltr" maxLength={30} value={f.placement} onChange={set('placement')} /></Field>
          <div className="row" style={{ ['--gap' as string]: '12px' }}>
            <Field label={t('Starts (optional)', 'يبدأ (اختياري)')} htmlFor="bn-s"><input id="bn-s" className="input" type="datetime-local" value={f.starts} onChange={set('starts')} /></Field>
            <Field label={t('Ends (optional)', 'ينتهي (اختياري)')} htmlFor="bn-e"><input id="bn-e" className="input" type="datetime-local" value={f.ends} onChange={set('ends')} /></Field>
          </div>
          <SwitchRow on={active} onChange={setActive} label={t('Active', 'مفعّل')} />
          <ErrLine err={err} />
        </form>
      }
      foot={<>
        {banner && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)', marginInlineEnd: 'auto' }} onClick={remove}>{t('Delete', 'امسح')}</button>}
        <ModalFoot onCancel={onClose} onOk={() => { void save(); }} loading={busy} label={t('Save', 'احفظ')} />
      </>} />
  );
}

/* ---------------- FAQs ---------------- */
function FaqModal({ faq, onClose, onSaved }: { faq: ApiAdminFaq | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const [f, setF] = useState({ q: faq?.question ?? '', a: faq?.answer ?? '', qAr: faq?.translations?.ar?.question ?? '', aAr: faq?.translations?.ar?.answer ?? '', cat: faq?.category ?? 'general' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const audName = useAudience();
  const save = async () => {
    if (f.q.trim().length < 5 || f.a.trim().length < 2) return setErr(t('Write the English question and answer.', 'اكتب السؤال والإجابة بالإنجليزي.'));
    setBusy(true); setErr(null);
    const body = { question: f.q.trim(), answer: f.a.trim(), category: f.cat, translations: { ar: { question: f.qAr.trim() || null, answer: f.aAr.trim() || null } }, ...(faq ? {} : { is_active: false }) };
    try {
      if (faq) await updateFaq(faq.id, body); else await createFaq(body);
      toastMsg(faq ? t('FAQ saved', 'السؤال اتحفظ') : t('FAQ added as draft', 'السؤال اتضاف مسودة')); onSaved(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not save the FAQ', 'معرفناش نحفظ السؤال'))); }
    finally { setBusy(false); }
  };
  const remove = () => faq && confirm({
    title: t('Delete this FAQ?', 'تمسح السؤال ده؟'), body: t('This cannot be undone.', 'ده مينفعش يترجع.'), label: t('Delete', 'امسح'), danger: true,
    onOk: async () => {
      try { await deleteFaq(faq.id); toastMsg(t('FAQ deleted', 'السؤال اتمسح')); onSaved(); onClose(); }
      catch (e) { setErr(apiErrText(e, t('Could not delete the FAQ', 'معرفناش نمسح السؤال'))); }
    },
  });
  return (
    <Overlay title={faq ? t('Edit FAQ', 'عدّل السؤال') : t('Add FAQ', 'ضيف سؤال')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          <Field label={t('Question (English)', 'السؤال (إنجليزي)')} htmlFor="faq-en" req><input id="faq-en" className="input" maxLength={300} value={f.q} onChange={set('q')} /></Field>
          <Field label={t('Answer (English)', 'الإجابة (إنجليزي)')} htmlFor="faq-aen" req><textarea id="faq-aen" className="textarea" maxLength={5000} value={f.a} onChange={set('a')} /></Field>
          <Field label={t('Question (Arabic)', 'السؤال (عربي)')} htmlFor="faq-ar"><input id="faq-ar" className="input" dir="rtl" maxLength={300} value={f.qAr} onChange={set('qAr')} /></Field>
          <Field label={t('Answer (Arabic)', 'الإجابة (عربي)')} htmlFor="faq-aar"><textarea id="faq-aar" className="textarea" dir="rtl" maxLength={5000} value={f.aAr} onChange={set('aAr')} /></Field>
          <Field label={t('Audience', 'الجمهور')} htmlFor="faq-aud">
            <select id="faq-aud" className="select" value={f.cat} onChange={set('cat')}>{FAQ_CATS.map((k) => <option key={k} value={k}>{audName(k)}</option>)}</select>
          </Field>
          <ErrLine err={err} />
        </form>
      }
      foot={<>
        {faq && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)', marginInlineEnd: 'auto' }} onClick={remove}>{t('Delete', 'امسح')}</button>}
        <ModalFoot onCancel={onClose} onOk={() => { void save(); }} loading={busy} label={faq ? t('Save', 'احفظ') : t('Add as draft', 'ضيف كمسودة')} />
      </>} />
  );
}

function useAudience() {
  const { t } = useI18n();
  const m: Record<string, string> = { general: t('All users', 'كل المستخدمين'), students: t('Students', 'الطلاب'), owners: t('Owners', 'الملاك') };
  return (k: string | null) => m[k ?? 'general'] ?? k ?? '';
}

/* ---------------- contact messages ---------------- */
function MessageDrawer({ m, onClose, onChanged }: { m: ApiContactMessage; onClose: () => void; onChanged: () => void }) {
  const { t } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const fail = useFail();
  const [x, setX] = useState(m);
  const [opening, setOpening] = useState(m.status === 'new');
  // Opening a `new` message marks it read on the server (GET show); refresh the list afterwards.
  useEffect(() => {
    let live = true;
    openContactMessage(m.id).then((r) => { if (live) { setX(r); if (m.status === 'new') onChanged(); } })
      .catch((e) => fail(e, t('Could not open the message', 'معرفناش نفتح الرسالة'))).finally(() => live && setOpening(false));
    return () => { live = false; };
  }, [m.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const setStatus = async (s: 'replied' | 'spam' | 'read') => {
    try { setX(await setContactMessageStatus(m.id, s)); toastMsg(t('Message updated', 'الرسالة اتحدّثت')); onChanged(); }
    catch (e) { fail(e, t('Could not update the message', 'معرفناش نحدّث الرسالة')); }
  };
  return (
    <Overlay kind="drawer" onClose={onClose} title={x.subject || t('Contact message', 'رسالة تواصل')}
      body={<>
        <div className="dw-sec">{opening && <span className="muted-s">{t('Opening…', 'بيفتح…')} </span>}<StatusPill map={CONTACT_API_ST} k={x.status} /></div>
        <KV rows={[
          [t('From', 'من'), x.name],
          [t('Email', 'الإيميل'), <a key="e" href={`mailto:${x.email}`}>{x.email}</a>],
          !!x.phone && [t('Mobile', 'الموبايل'), <span key="p" dir="ltr">{x.phone}</span>],
          [t('Received', 'وصلت'), `${fmt.fdate(day(x.created_at))} ${x.created_at.slice(11, 16)}`],
          !!x.handled_by && [t('Handled by', 'اتعامل معاها'), x.handled_by.name],
        ]} />
        <h4 style={{ margin: '20px 0 8px' }}>{t('Message', 'الرسالة')}</h4>
        <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{x.message}</p>
        <p className="muted-s">{t('Reply from your email app; then mark it replied.', 'رد من برنامج الإيميل؛ وبعدين علّمها إنه اترد عليها.')}</p>
      </>}
      foot={<>
        {x.status !== 'spam' && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => { void setStatus('spam'); }}>{t('Mark as spam', 'علّمها سبام')}</button>}
        {x.status === 'spam' && <button type="button" className="btn btn-ghost" onClick={() => { void setStatus('read'); }}>{t('Not spam', 'مش سبام')}</button>}
        {x.status !== 'replied' && <button type="button" className="btn btn-primary" onClick={() => { void setStatus('replied'); }}>{t('Mark replied', 'علّمها اترد عليها')}</button>}
      </>} />
  );
}

/* ---------------- screen ---------------- */
export function LiveContentScreen() {
  const { t, lt, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has } = useStaff();
  const fail = useFail();
  const audName = useAudience();
  const can = { pages: has('cms_pages.manage'), faqs: has('faqs.manage'), banners: has('banners.manage'), msgs: has('contact_messages.manage') };
  const pages = useLive<ApiCmsPage>(useCallback(async () => (can.pages ? adminCmsPages() : []), [can.pages]));
  const banners = useLive<ApiBanner>(useCallback(async () => (can.banners ? adminBanners() : []), [can.banners]));
  const faqs = useLive<ApiAdminFaq>(useCallback(async () => (can.faqs ? adminFaqs() : []), [can.faqs]));
  const msgs = useLive<ApiContactMessage>(useCallback(async () => (can.msgs ? adminContactMessages() : []), [can.msgs]));
  const [page, setPage] = useState<ApiCmsPage | null | 'new'>(null);
  const [banner, setBanner] = useState<ApiBanner | null | 'new'>(null);
  const [faq, setFaq] = useState<ApiAdminFaq | null | 'new'>(null);
  const [msg, setMsg] = useState<ApiContactMessage | null>(null);

  const move = async (i: number, dir: number) => {
    const ids = faqs.rows.map((f) => f.id), j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try { await orderFaqs(ids); void faqs.reload(); } catch (e) { fail(e, t('Could not reorder', 'معرفناش نغيّر الترتيب')); }
  };
  const toggle = async (f: ApiAdminFaq) => {
    try {
      await updateFaq(f.id, { is_active: !f.is_active }); void faqs.reload();
      toastMsg(f.is_active ? t('FAQ hidden', 'السؤال اتخفى') : t('FAQ published', 'السؤال اتنشر'), f.is_active ? 'eyeOff' : 'eye');
    } catch (e) { fail(e, t('Could not update the FAQ', 'معرفناش نحدّث السؤال')); }
  };
  const newCount = msgs.rows.filter((m) => m.status === 'new').length;

  return (
    <>
      <PageHead title={t('Content management', 'إدارة المحتوى')} sub={t('Static pages, banners, FAQ and contact messages of the public website.', 'الصفحات الثابتة والبانرات والأسئلة الشائعة ورسايل التواصل بتاعة الموقع.')} />
      <div className="ogrid">
        {can.pages && (
          <Section title={t('Pages', 'الصفحات')} className="span-2"
            actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setPage('new')}><Icon name="plus" size="sm" />{t('New page', 'صفحة جديدة')}</button>}>
            <LiveState live={pages}>
              <div className="mini-list">
                {pages.rows.map((c) => (
                  <button type="button" key={c.id} className="ml-i" onClick={() => setPage(c)}>
                    <span className="feed-ic t-cedar" style={{ flex: 'none' }}><Icon name="fileText" /></span>
                    <span className="cell-sub" style={{ flex: 1, minWidth: 0 }}><b>{c.title}</b><small>/{c.slug}{c.type === 'system' ? ` · ${t('system', 'نظام')}` : ''} · {t('Updated', 'اتعدّل')} {c.updated_at ? fmt.fdate(day(c.updated_at)) : '—'}</small></span>
                    <span className="ml-r"><StatusPill map={CNT_ST} k={c.status} /></span>
                  </button>
                ))}
              </div>
            </LiveState>
          </Section>
        )}
        {can.banners && (
          <Section title={t('Banners & promotions', 'البانرات والعروض')} className="span-2"
            actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setBanner('new')}><Icon name="plus" size="sm" />{t('New banner', 'بانر جديد')}</button>}>
            <LiveState live={banners}>
              {banners.rows.length ? <div className="mini-list">
                {banners.rows.map((b) => (
                  <button type="button" key={b.id} className="ml-i" onClick={() => setBanner(b)}>
                    <img src={b.image_url} alt="" style={{ width: 56, height: 36, objectFit: 'cover', borderRadius: 8, flex: 'none' }} />
                    <span className="cell-sub" style={{ flex: 1, minWidth: 0 }}><b>{b.title}</b><small>{b.type === 'promo' ? t('Promotion', 'عرض') : t('Banner', 'بانر')} · {b.placement}{b.ends_at ? ` · ${t('until', 'لحد')} ${fmt.fdate(day(b.ends_at))}` : ''}</small></span>
                    <span className="ml-r">{b.is_active ? <Pill tone="success">{t('Active', 'مفعّل')}</Pill> : <Pill tone="muted">{t('Off', 'مقفول')}</Pill>}</span>
                  </button>
                ))}
              </div> : <p className="muted-s">{t('No banners yet.', 'لسه مفيش بانرات.')}</p>}
            </LiveState>
          </Section>
        )}
        {can.faqs && (
          <Section title={t('FAQ', 'الأسئلة الشائعة')} sub={t('Shown on the home page in this order', 'بتظهر في الصفحة الرئيسية بالترتيب ده')} className="span-2"
            actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setFaq('new')}><Icon name="plus" size="sm" />{t('Add', 'ضيف')}</button>}>
            <LiveState live={faqs}>
              <div className="faq-l">
                {faqs.rows.map((f, i) => (
                  <div className="faq-r" key={f.id}>
                    <span className="num faq-n">{num(i + 1)}</span>
                    <button type="button" className="cell-sub" style={{ background: 'none', border: 0, padding: 0, textAlign: 'start', cursor: 'pointer', font: 'inherit' }} onClick={() => setFaq(f)}><b>{f.question}</b><small>{audName(f.category)}</small></button>
                    <StatusPill map={CNT_ST} k={f.is_active ? 'published' : 'draft'} />
                    <span className="row" style={{ ['--gap' as string]: '2px' }}>
                      <button type="button" className="icon-btn" disabled={i === 0} aria-label={t('Move up', 'لفوق')} onClick={() => { void move(i, -1); }}><Icon name="chevD" size="sm" className="rot" /></button>
                      <button type="button" className="icon-btn" disabled={i === faqs.rows.length - 1} aria-label={t('Move down', 'لتحت')} onClick={() => { void move(i, 1); }}><Icon name="chevD" size="sm" /></button>
                      <button type="button" className="icon-btn" aria-label={t('Publish / unpublish', 'انشر / اخفي')} onClick={() => { void toggle(f); }}><Icon name={f.is_active ? 'eyeOff' : 'eye'} size="sm" /></button>
                    </span>
                  </div>
                ))}
              </div>
            </LiveState>
          </Section>
        )}
      </div>
      {can.msgs && <>
        <h2 className="h-sec">{t('Contact messages', 'رسايل التواصل')}{newCount > 0 && <> <Pill tone="warning">{t(`${newCount} new`, `${newCount} جديدة`)}</Pill></>}</h2>
        <LiveState live={msgs}>
          <DataTable<ApiContactMessage>
            id="contact-msgs" rows={msgs.rows} rowKey={(m) => String(m.id)} exportName="contact-messages"
            placeholder={t('Search messages…', 'دوّر في الرسايل…')} search={(m) => `${m.name} ${m.email} ${m.subject ?? ''} ${m.message}`}
            tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...(['new', 'read', 'replied', 'spam'] as const).map((s) => ({ value: s, label: lt(CONTACT_API_ST[s].label), test: (m: ApiContactMessage) => m.status === s }))]}
            onRowClick={(m) => setMsg(m)}
            columns={[
              { key: 'f', header: t('From', 'من'), render: (m) => <span><b>{m.name}</b><small className="muted-s" style={{ display: 'block' }}>{m.email}</small></span>, sortValue: (m) => m.name, csv: (m) => `${m.name} <${m.email}>` },
              { key: 's', header: t('Subject', 'الموضوع'), render: (m) => <span><b>{m.subject ?? '—'}</b><small className="muted-s" style={{ display: 'block' }}>{m.message.length > 70 ? `${m.message.slice(0, 70)}…` : m.message}</small></span>, csv: (m) => m.subject ?? '' },
              { key: 'st', header: t('Status', 'الحالة'), render: (m) => <StatusPill map={CONTACT_API_ST} k={m.status} />, sortValue: (m) => m.status, csv: (m) => m.status },
              { key: 'd', header: t('Received', 'وصلت'), render: (m) => <span className="muted-s">{fmt.fdate(day(m.created_at))}</span>, sortValue: (m) => m.created_at, csv: (m) => m.created_at },
            ]} />
        </LiveState>
      </>}
      {page && <PageModal page={page === 'new' ? null : page} onClose={() => setPage(null)} onSaved={() => { void pages.reload(); }} />}
      {banner && <BannerModal banner={banner === 'new' ? null : banner} onClose={() => setBanner(null)} onSaved={() => { void banners.reload(); }} />}
      {faq && <FaqModal faq={faq === 'new' ? null : faq} onClose={() => setFaq(null)} onSaved={() => { void faqs.reload(); }} />}
      {msg && <MessageDrawer m={msg} onClose={() => setMsg(null)} onChanged={() => { void msgs.reload(); }} />}
    </>
  );
}
