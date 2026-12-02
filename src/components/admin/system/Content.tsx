'use client';

/* Content management (design ROUTES.content + ACT cntEdit/cntSave/faqMove/faqToggle/faqAdd/faqOk). */
import { useState } from 'react';
import { L } from '@/lib/i18n';
import { TODAY } from '@/lib/admin/dates';
import { uid } from '@/lib/admin/api';
import { AUD, CNT_ST } from '@/lib/admin/labels';
import type { Audience, ContentItem, ContentStatus } from '@/lib/admin/types';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { MockTag, Section } from '../ui';
import { ModalFoot, hasErrs, type Errs } from './shared';

export function ContentScreen() {
  const { t, lt, num } = useI18n();
  const { db, api, actions, fmt, toastMsg } = useAdmin();
  const [edit, setEdit] = useState<ContentItem | null>(null);
  const [adding, setAdding] = useState(false);
  const faqs = [...db.faqs].sort((a, b) => a.order - b.order);

  const faqMove = (id: string, dir: number) => actions.mutate((d) => {
    const list = [...d.faqs].sort((a, b) => a.order - b.order), i = list.findIndex((f) => f.id === id), j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
  });
  const faqToggle = (id: string) => {
    const st = actions.mutate((d, { log }) => {
      const f = d.faqs.find((x) => x.id === id)!;
      f.status = f.status === 'published' ? 'draft' : 'published';
      log('update_content', L('Updated FAQ', 'عدّل سؤال شائع'), f.id);
      return f.status;
    });
    toastMsg(st === 'published' ? t('FAQ published', 'السؤال اتنشر') : t('FAQ hidden', 'السؤال اتخفى'), st === 'published' ? 'eye' : 'eyeOff');
  };

  return (
    <>
      <PageHead title={t('Content management', 'إدارة المحتوى')} sub={t('Homepage, banners, FAQ and static pages of the public website.', 'الصفحة الرئيسية والبانرات والأسئلة الشائعة والصفحات الثابتة.')} actions={<MockTag />} />
      <div className="ogrid">
        <Section title={t('Pages & banners', 'الصفحات والبانرات')} className="span-2">
          <div className="mini-list">
            {db.content.map((c) => (
              <button type="button" key={c.id} className="ml-i" onClick={() => setEdit(c)}>
                <span className={`feed-ic ${c.kind === 'banner' ? 't-saff' : c.kind === 'section' ? 't-terra' : 't-cedar'}`}><Icon name={c.kind === 'banner' ? 'image' : c.kind === 'section' ? 'home' : 'fileText'} /></span>
                <span className="cell-sub"><b>{lt(c.title)}</b><small>{t('Updated', 'اتعدّل')} {fmt.fdate(c.updated)} · {lt(api.adm(c.by)?.name)}</small></span>
                <span className="ml-r"><StatusPill map={CNT_ST} k={c.status} /></span>
              </button>
            ))}
          </div>
        </Section>
        <Section title={t('FAQ', 'الأسئلة الشائعة')} sub={t('Shown on the help page in this order', 'بتظهر في صفحة المساعدة بالترتيب ده')} className="span-2"
          actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}><Icon name="plus" size="sm" />{t('Add', 'ضيف')}</button>}>
          <div className="faq-l">
            {faqs.map((f, i) => (
              <div className="faq-r" key={f.id}>
                <span className="num faq-n">{num(i + 1)}</span>
                <span className="cell-sub"><b>{lt(f.q)}</b><small>{lt(AUD[f.aud])}</small></span>
                <StatusPill map={CNT_ST} k={f.status} />
                <span className="row" style={{ ['--gap' as string]: '2px' }}>
                  <button type="button" className="icon-btn" disabled={i === 0} aria-label={t('Move up', 'لفوق')} onClick={() => faqMove(f.id, -1)}><Icon name="chevD" size="sm" className="rot" /></button>
                  <button type="button" className="icon-btn" disabled={i === faqs.length - 1} aria-label={t('Move down', 'لتحت')} onClick={() => faqMove(f.id, 1)}><Icon name="chevD" size="sm" /></button>
                  <button type="button" className="icon-btn" aria-label={t('Publish / unpublish', 'انشر / اخفي')} onClick={() => faqToggle(f.id)}><Icon name={f.status === 'published' ? 'eyeOff' : 'eye'} size="sm" /></button>
                </span>
              </div>
            ))}
          </div>
        </Section>
      </div>
      {edit && <ContentModal c={edit} onClose={() => setEdit(null)} />}
      {adding && <FaqModal onClose={() => setAdding(false)} />}
    </>
  );
}

function ContentModal({ c, onClose }: { c: ContentItem; onClose: () => void }) {
  const { t, lt } = useI18n();
  const { actions, me, toastMsg } = useAdmin();
  const [en, setEn] = useState(c.body.en);
  const [ar, setAr] = useState(c.body.ar);
  const [status, setStatus] = useState<ContentStatus>(c.status);
  const [er, setEr] = useState<Errs>({});
  const save = () => {
    const e: Errs = { en: en.trim().length < 3 ? t('Required', 'مطلوب') : undefined, ar: ar.trim().length < 3 ? t('Required', 'مطلوب') : undefined };
    setEr(e);
    if (hasErrs(e)) return;
    actions.mutate((d, { log }) => {
      const x = d.content.find((y) => y.id === c.id);
      if (x) Object.assign(x, { body: L(en, ar), status, updated: TODAY, by: me.id });
      log('update_content', L('Updated content', 'عدّل محتوى'), c.id);
    });
    onClose();
    toastMsg(status === 'published' ? t('Saved and published (demo)', 'اتحفظ واتنشر (تجريبي)') : t('Saved as draft', 'اتحفظ مسودة'));
  };
  return (
    <Overlay size="lg" title={lt(c.title)} onClose={onClose}
      body={
        <form onSubmit={(e) => e.preventDefault()} noValidate>
          <Field label={t('Text (English)', 'النص (إنجليزي)')} htmlFor="cnt-en" req error={er.en}><textarea id="cnt-en" className="textarea" value={en} onChange={(e) => setEn(e.target.value)} /></Field>
          <Field label={t('Text (Arabic)', 'النص (عربي)')} htmlFor="cnt-ar" req error={er.ar}><textarea id="cnt-ar" className="textarea" dir="rtl" value={ar} onChange={(e) => setAr(e.target.value)} /></Field>
          <Field label={t('Status', 'الحالة')} htmlFor="cnt-st">
            <select id="cnt-st" className="select" value={status} onChange={(e) => setStatus(e.target.value as ContentStatus)}>
              <option value="published">{t('Published', 'منشور')}</option><option value="draft">{t('Draft', 'مسودة')}</option>
            </select>
          </Field>
          {(c.id === 'terms' || c.id === 'privacy') && <div className="rule-b sm warn"><Icon name="alert" size="sm" /><span>{t('Legal pages should be reviewed by a lawyer before publishing.', 'الصفحات القانونية لازم محامي يراجعها قبل النشر.')}</span></div>}
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={save} label={t('Save', 'احفظ')} />} />
  );
}

function FaqModal({ onClose }: { onClose: () => void }) {
  const { t, lt } = useI18n();
  const { actions, toastMsg } = useAdmin();
  const [en, setEn] = useState('');
  const [ar, setAr] = useState('');
  const [aud, setAud] = useState<Audience>('all');
  const [er, setEr] = useState<Errs>({});
  const ok = () => {
    const e: Errs = { en: en.trim().length < 5 ? t('Required', 'مطلوب') : undefined, ar: ar.trim().length < 5 ? t('Required', 'مطلوب') : undefined };
    setEr(e);
    if (hasErrs(e)) return;
    actions.mutate((d, { log }) => {
      d.faqs.push({ id: uid('faq'), q: L(en.trim(), ar.trim()), aud, status: 'draft', order: d.faqs.length + 1 });
      log('update_content', L('Added FAQ', 'ضاف سؤال'), en.trim().slice(0, 30));
    });
    onClose();
    toastMsg(t('FAQ added as draft', 'السؤال اتضاف مسودة'));
  };
  return (
    <Overlay title={t('Add FAQ', 'ضيف سؤال')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); ok(); }} noValidate>
          <Field label={t('Question (English)', 'السؤال (إنجليزي)')} htmlFor="faq-en" req error={er.en}><input id="faq-en" className="input" value={en} onChange={(e) => setEn(e.target.value)} /></Field>
          <Field label={t('Question (Arabic)', 'السؤال (عربي)')} htmlFor="faq-ar" req error={er.ar}><input id="faq-ar" className="input" dir="rtl" value={ar} onChange={(e) => setAr(e.target.value)} /></Field>
          <Field label={t('Audience', 'الجمهور')} htmlFor="faq-aud">
            <select id="faq-aud" className="select" value={aud} onChange={(e) => setAud(e.target.value as Audience)}>
              {(['all', 'students', 'owners'] as const).map((k) => <option key={k} value={k}>{lt(AUD[k])}</option>)}
            </select>
          </Field>
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={ok} label={t('Add as draft', 'ضيف كمسودة')} />} />
  );
}
