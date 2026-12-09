'use client';

/* Notification templates — live (matrix 6.20, screen approved by the owner as D83). API: GET/POST
   /admin/notification-templates, PATCH …/{id} (`notification_templates.manage`). Templates cannot be deleted
   (turn them off instead); key/channel/locale are fixed after creation; email needs a subject; only the key's
   placeholders are accepted ({{ name }} …) — Laravel answers 422 otherwise. `TEMPLATE_KEYS` mirrors
   App\Support\NotificationPlaceholders::KEYS for the create form. */
import { useState, type ReactNode } from 'react';
import { TEMPLATE_KEYS, adminTemplates, createTemplate, updateTemplate, type ApiTemplate } from '@/lib/api/admin';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, Pill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { LiveState, apiErrText, day, useLive } from './live';
import { SwitchRow } from '../system/shared';

function useTplLabels() {
  const { t } = useI18n();
  const key: Record<string, string> = {
    'broadcast.announcement': t('Announcement', 'إعلان عام'), 'booking.requested': t('Booking requested', 'طلب حجز جديد'),
    'booking.accepted': t('Booking accepted', 'الحجز اتقبل'), 'payment.overdue': t('Rent overdue', 'إيجار متأخر'),
  };
  const ch: Record<string, string> = { database: t('In-app', 'داخل التطبيق'), email: t('Email', 'إيميل'), push: t('Push', 'إشعار موبايل') };
  const loc: Record<string, string> = { en: 'English', ar: 'العربية' };
  return { key: (k: string) => key[k] ?? k, ch: (c: string) => ch[c] ?? c, loc: (l: string) => loc[l] ?? l };
}

function TemplateForm({ tpl, onClose, onSaved }: { tpl: ApiTemplate | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const L = useTplLabels();
  const [key, setKey] = useState(tpl?.key ?? Object.keys(TEMPLATE_KEYS)[0]);
  const [channel, setChannel] = useState<string>(tpl?.channel ?? 'database');
  const [locale, setLocale] = useState<string>(tpl?.locale ?? 'ar');
  const [subject, setSubject] = useState(tpl?.subject ?? '');
  const [body, setBody] = useState(tpl?.body ?? '');
  const [active, setActive] = useState(tpl?.is_active ?? true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allowed = tpl?.allowed_placeholders ?? TEMPLATE_KEYS[key] ?? [];
  const save = async () => {
    if (!body.trim()) return setErr(t('Write the message.', 'اكتب الرسالة.'));
    if (channel === 'email' && !subject.trim()) return setErr(t('Email templates need a subject.', 'قوالب الإيميل محتاجة عنوان.'));
    setBusy(true); setErr(null);
    try {
      const fields = { subject: subject.trim() || null, body, is_active: active };
      if (tpl) await updateTemplate(tpl.id, fields); else await createTemplate({ key, channel, locale, ...fields });
      toastMsg(tpl ? t('Template saved', 'القالب اتحفظ') : t('Template created', 'القالب اتعمل'), 'bell');
      onSaved(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not save the template', 'معرفناش نحفظ القالب'))); }
    finally { setBusy(false); }
  };
  const fixed = (label: string, value: ReactNode) => <Field label={label}><input className="input" disabled value={String(value)} /></Field>;
  return (
    <Overlay kind="modal" size="lg" onClose={onClose} title={tpl ? t('Edit template', 'عدّل القالب') : t('New template', 'قالب جديد')}
      sub={t('Changes apply to notifications sent from now on and are recorded in the audit log.', 'التغييرات بتتطبّق على الإشعارات اللي هتتبعت من دلوقتي وبتتسجّل في سجل النشاط.')}
      body={
        <form id="tplForm" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
          {tpl ? <>
            {fixed(t('Event', 'الحدث'), L.key(tpl.key))}{fixed(t('Channel', 'القناة'), L.ch(tpl.channel))}{fixed(t('Language', 'اللغة'), L.loc(tpl.locale))}
          </> : <>
            <Field label={t('Event', 'الحدث')} htmlFor="tplKey" req><select id="tplKey" className="input" value={key} onChange={(e) => setKey(e.target.value)}>{Object.keys(TEMPLATE_KEYS).map((k) => <option key={k} value={k}>{L.key(k)}</option>)}</select></Field>
            <Field label={t('Channel', 'القناة')} htmlFor="tplCh" req><select id="tplCh" className="input" value={channel} onChange={(e) => setChannel(e.target.value)}>{['database', 'email', 'push'].map((c) => <option key={c} value={c}>{L.ch(c)}</option>)}</select></Field>
            <Field label={t('Language', 'اللغة')} htmlFor="tplLoc" req><select id="tplLoc" className="input" value={locale} onChange={(e) => setLocale(e.target.value)}><option value="ar">العربية</option><option value="en">English</option></select></Field>
          </>}
          <Field label={t('Subject / title', 'العنوان')} htmlFor="tplSub" req={channel === 'email'}><input id="tplSub" className="input" maxLength={190} dir={locale === 'ar' ? 'rtl' : 'ltr'} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label={t('Message', 'الرسالة')} htmlFor="tplBody" req hint={<>{t('Placeholders you can use:', 'المتغيّرات المسموحة:')} {allowed.map((p) => <code key={p} style={{ marginInlineEnd: 6 }}>{`{{ ${p} }}`}</code>)}</>}>
            <textarea id="tplBody" className="input" rows={6} maxLength={5000} dir={locale === 'ar' ? 'rtl' : 'ltr'} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <SwitchRow on={active} onChange={setActive} label={t('Active', 'مفعّل')} hint={t('Turned-off templates are not used. Templates cannot be deleted.', 'القالب المقفول مش بيتستخدم. القوالب مينفعش تتمسح.')} />
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<><button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button><button type="submit" form="tplForm" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}>{t('Save', 'احفظ')}</button></>}
    />
  );
}

export function TemplatesView({ switcher }: { switcher?: ReactNode }) {
  const { t } = useI18n();
  const { fmt } = useAdmin();
  const L = useTplLabels();
  const live = useLive<ApiTemplate>(adminTemplates);
  const [edit, setEdit] = useState<ApiTemplate | null | 'new'>(null);
  return <>
    <PageHead title={t('Notifications center', 'مركز الإشعارات')} sub={t('Wording of the automatic notifications, per event, channel and language.', 'صياغة الإشعارات التلقائية حسب الحدث والقناة واللغة.')}
      actions={<>{switcher}<button type="button" className="btn btn-primary btn-sm" onClick={() => setEdit('new')}><Icon name="plus" size="sm" />{t('New template', 'قالب جديد')}</button></>} />
    <LiveState live={live}>
      <DataTable<ApiTemplate>
        id="templates" rows={live.rows} rowKey={(x) => String(x.id)} exportName="notification-templates"
        placeholder={t('Search templates…', 'دوّر في القوالب…')} search={(x) => `${x.key} ${x.subject ?? ''} ${x.body}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.keys(TEMPLATE_KEYS).map((k) => ({ value: k, label: L.key(k), test: (x: ApiTemplate) => x.key === k }))]}
        onRowClick={(x) => setEdit(x)}
        columns={[
          { key: 'k', header: t('Event', 'الحدث'), render: (x) => <span><b>{L.key(x.key)}</b>{x.is_system && <> <Pill tone="muted">{t('System', 'نظام')}</Pill></>}<small className="muted-s" style={{ display: 'block' }}>{x.subject ?? (x.body.length > 60 ? `${x.body.slice(0, 60)}…` : x.body)}</small></span>, sortValue: (x) => x.key, csv: (x) => x.key },
          { key: 'c', header: t('Channel', 'القناة'), render: (x) => L.ch(x.channel), sortValue: (x) => x.channel, csv: (x) => x.channel },
          { key: 'l', header: t('Language', 'اللغة'), render: (x) => L.loc(x.locale), sortValue: (x) => x.locale, csv: (x) => x.locale },
          { key: 'a', header: t('Status', 'الحالة'), render: (x) => (x.is_active ? <Pill tone="success">{t('Active', 'مفعّل')}</Pill> : <Pill tone="muted">{t('Off', 'مقفول')}</Pill>), sortValue: (x) => String(x.is_active), csv: (x) => String(x.is_active) },
          { key: 'u', header: t('Updated', 'اتعدّل'), render: (x) => <span className="muted-s">{x.updated_at ? fmt.fdate(day(x.updated_at)) : '—'}</span>, sortValue: (x) => x.updated_at ?? '', csv: (x) => x.updated_at ?? '' },
        ]} />
    </LiveState>
    {edit && <TemplateForm tpl={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { void live.reload(); }} />}
  </>;
}
