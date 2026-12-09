'use client';

/* ==========================================================
   Help & support (2.3 / D70, matrix 6.17) — shared by the student and owner portals.
   API: GET/POST /support-cases, GET /support-cases/{id}, POST …/messages, POST …/attachments, POST …/reopen,
   GET /support-attachments/{id}/download. Staff-only internal notes are never returned to users.
   ========================================================== */
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { EmptyState, Field, PageHead, StatusPill } from '@/components/portal/ui';
import { ApiError, openPrivateFile } from '@/lib/api/client';
import { MAINT_FILE_MAX_BYTES, MAINT_FILE_TYPES } from '@/lib/api/portal';
import {
  attachSupportCase, openSupportCase, reopenSupportCase, replySupportCase, supportAttachmentPath, supportCase, supportCases,
  type ApiSupportCase, type SupportType,
} from '@/lib/api/support';
import type { StatusDef } from '@/lib/portal/labels';

const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.field() ?? e.message : fallback);
const L = (en: string, ar: string) => ({ en, ar });
const STATUS: Record<string, StatusDef> = {
  open: { label: L('Open', 'مفتوحة'), tone: 'info' },
  in_progress: { label: L('In progress', 'جاري العمل عليها'), tone: 'warning' },
  resolved: { label: L('Resolved', 'اتحلّت'), tone: 'success' },
  closed: { label: L('Closed', 'مقفولة'), tone: 'muted' },
};
const TYPES: Record<SupportType, { en: string; ar: string; hint: { en: string; ar: string } }> = {
  ticket: { ...L('Question or problem', 'سؤال أو مشكلة'), hint: L('Anything about your account or the website.', 'أي حاجة عن حسابك أو الموقع.') },
  complaint: { ...L('Complaint', 'شكوى'), hint: L('Report behaviour or a service problem to MAKANZA.', 'بلّغ مكانزا عن تصرف أو مشكلة في الخدمة.') },
  dispute: { ...L('Rental dispute', 'نزاع على إيجار'), hint: L('A disagreement with the other side of one of your rentals.', 'خلاف مع الطرف التاني في إيجار من إيجاراتك.') },
};

export interface SupportRental { id: number; label: string }

export function Support({ rentals }: { rentals: SupportRental[] }) {
  const { t, lt } = useI18n();
  const [list, setList] = useState<ApiSupportCase[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'new' | number>('list');
  const load = useCallback(() => { setErr(null); supportCases().then(setList, (e) => setErr(errText(e, t('Your cases could not be loaded.', 'معرفناش نحمّل طلباتك.')))); }, [t]);
  useEffect(() => { load(); }, [load]);

  if (view === 'new') return <NewCase rentals={rentals} onDone={(id) => { load(); setView(id ?? 'list'); }} />;
  if (typeof view === 'number') return <CaseView id={view} onBack={() => { load(); setView('list'); }} />;

  return (
    <>
      <PageHead title={t('Help & support', 'المساعدة والدعم')} sub={t('Ask MAKANZA for help, file a complaint or open a rental dispute, and follow the replies here.', 'اطلب مساعدة من مكانزا، أو قدّم شكوى، أو افتح نزاع على إيجار، وتابع الردود هنا.')}
        actions={<button type="button" className="btn btn-primary" onClick={() => setView('new')}><Icon name="plus" size="sm" />{t('New request', 'طلب جديد')}</button>} />
      {err ? (
        <div className="notice" role="alert"><Icon name="alert" /><span style={{ flex: 1 }}>{err}</span><button type="button" className="btn btn-outline btn-sm" onClick={load}>{t('Try again', 'حاول تاني')}</button></div>
      ) : list === null ? (
        <p className="muted-s" role="status">{t('Loading…', 'جاري التحميل…')}</p>
      ) : !list.length ? (
        <EmptyState title={t('No support requests', 'مفيش طلبات دعم')} body={t('When you contact MAKANZA support, your requests and replies appear here.', 'لما تتواصل مع دعم مكانزا، طلباتك والردود هتظهر هنا.')}
          action={<button type="button" className="btn btn-outline" onClick={() => setView('new')}><Icon name="plus" size="sm" />{t('New request', 'طلب جديد')}</button>} />
      ) : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>{t('Reference', 'المرجع')}</th><th>{t('Subject', 'الموضوع')}</th><th>{t('Type', 'النوع')}</th><th>{t('Status', 'الحالة')}</th><th>{t('Updated', 'آخر تحديث')}</th><th><span className="sr-only">{t('Actions', 'إجراءات')}</span></th></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c.id}>
              <td className="num nowrap">{c.reference}</td>
              <td>{c.subject}</td>
              <td className="nowrap">{lt(TYPES[c.type])}</td>
              <td><StatusPill map={STATUS} k={c.status} /></td>
              <td className="nowrap muted-s">{c.updated_at.slice(0, 10)}</td>
              <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setView(c.id)}><Icon name="eye" size="sm" />{t('Open', 'افتح')}</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

function NewCase({ rentals, onDone }: { rentals: SupportRental[]; onDone: (id?: number) => void }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const [f, setF] = useState<{ type: SupportType; subject: string; description: string; rental: string }>({ type: 'ticket', subject: '', description: '', rental: '' });
  const [er, setEr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => { setF((v) => ({ ...v, ...p })); setEr({}); };
  const submit = () => {
    if (busy) return;
    const e: Record<string, string> = {};
    if (!f.subject.trim()) e.subject = t('Required.', 'مطلوب.');
    if (!f.description.trim()) e.description = t('Required.', 'مطلوب.');
    if (f.type === 'dispute' && !f.rental) e.rental = t('Choose the rental.', 'اختار الإيجار.');
    setEr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    openSupportCase({ type: f.type, subject: f.subject.trim(), description: f.description.trim(), ...(f.type === 'dispute' ? { rental_id: Number(f.rental) } : {}) }).then(
      (c) => { setBusy(false); toast(t(`Request ${c.reference} sent to MAKANZA`, `الطلب ${c.reference} اتبعت لمكانزا`)); onDone(c.id); },
      (x) => { setBusy(false); if (x instanceof ApiError && Object.keys(x.errors).length) setEr(Object.fromEntries(Object.entries(x.errors).map(([k, v]) => [k === 'rental_id' ? 'rental' : k, v[0]]))); toast(errText(x, t('Could not send the request', 'مقدرناش نبعت الطلب')), 'alert'); },
    );
  };
  return (
    <>
      <PageHead title={t('New support request', 'طلب دعم جديد')} actions={<button type="button" className="btn btn-ghost" onClick={() => onDone()}><Icon name="arrowL" size="sm" />{t('Back', 'رجوع')}</button>} />
      <section className="c"><div className="c-b">
        <form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field className="full" label={t('Type', 'النوع')} htmlFor="sc-type" req hint={lt(TYPES[f.type].hint)}>
            <select id="sc-type" className="select" value={f.type} onChange={(e) => set({ type: e.target.value as SupportType })}>
              {(Object.keys(TYPES) as SupportType[]).map((k) => <option key={k} value={k}>{lt(TYPES[k])}</option>)}
            </select>
          </Field>
          {f.type === 'dispute' && (
            <Field className="full" label={t('Rental', 'الإيجار')} htmlFor="sc-rental" req error={er.rental}
              hint={rentals.length ? t('The other side of this rental is notified.', 'الطرف التاني في الإيجار ده هيتبلّغ.') : t('You have no rentals to dispute.', 'معندكش إيجارات تفتح عليها نزاع.')}>
              <select id="sc-rental" className="select" value={f.rental} onChange={(e) => set({ rental: e.target.value })}>
                <option value="">{t('Choose…', 'اختار…')}</option>
                {rentals.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </Field>
          )}
          <Field className="full" label={t('Subject', 'الموضوع')} htmlFor="sc-subject" req error={er.subject}>
            <input id="sc-subject" className="input" maxLength={190} value={f.subject} onChange={(e) => set({ subject: e.target.value })} />
          </Field>
          <Field className="full" label={t('Describe the problem', 'اوصف المشكلة')} htmlFor="sc-desc" req error={er.description}>
            <textarea id="sc-desc" className="textarea" rows={5} maxLength={5000} value={f.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <div className="full row" style={{ ['--gap' as string]: '8px' }}>
            <button type="submit" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}><Icon name="send" size="sm" />{t('Send request', 'ابعت الطلب')}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => onDone()}>{t('Cancel', 'إلغاء')}</button>
          </div>
        </form>
      </div></section>
    </>
  );
}

function CaseView({ id, onBack }: { id: number; onBack: () => void }) {
  const { t, lt, num } = useI18n();
  const { toast, user } = useApp();
  const [c, setC] = useState<ApiSupportCase | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'' | 'reply' | 'file' | 'reopen' | number>('');
  const load = useCallback(() => { setErr(null); supportCase(id).then(setC, (e) => setErr(errText(e, t('This request could not be loaded.', 'معرفناش نحمّل الطلب ده.')))); }, [id, t]);
  useEffect(() => { load(); }, [load]);

  const back = <button type="button" className="btn btn-ghost" onClick={onBack}><Icon name="arrowL" size="sm" />{t('All requests', 'كل الطلبات')}</button>;
  if (err) return <><PageHead title={t('Support request', 'طلب دعم')} actions={back} /><div className="notice" role="alert"><Icon name="alert" /><span style={{ flex: 1 }}>{err}</span><button type="button" className="btn btn-outline btn-sm" onClick={load}>{t('Try again', 'حاول تاني')}</button></div></>;
  if (!c) return <><PageHead title={t('Support request', 'طلب دعم')} actions={back} /><p className="muted-s" role="status">{t('Loading…', 'جاري التحميل…')}</p></>;

  const reply = () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy('reply');
    replySupportCase(c.id, body).then(() => { setBusy(''); setText(''); load(); }, (e) => { setBusy(''); toast(errText(e, t('Could not send the reply', 'مقدرناش نبعت الرد')), 'alert'); });
  };
  const upload = (file: File | undefined) => {
    if (!file || busy) return;
    if (!MAINT_FILE_TYPES.includes(file.type)) { toast(t('Use a JPG, PNG, WEBP or PDF file.', 'استخدم ملف JPG أو PNG أو WEBP أو PDF.'), 'alert'); return; }
    if (file.size > MAINT_FILE_MAX_BYTES) { toast(t('The file is larger than 5 MB.', 'الملف أكبر من ٥ ميجا.'), 'alert'); return; }
    setBusy('file');
    attachSupportCase(c.id, file).then(() => { setBusy(''); toast(t('File attached', 'الملف اتضاف')); load(); }, (e) => { setBusy(''); toast(errText(e, t('Could not attach the file', 'مقدرناش نضيف الملف')), 'alert'); });
  };
  const reopen = () => {
    setBusy('reopen');
    reopenSupportCase(c.id).then((x) => { setBusy(''); setC({ ...c, ...x }); toast(t('Request reopened', 'الطلب اتفتح تاني')); load(); }, (e) => { setBusy(''); toast(errText(e, t('Could not reopen the request', 'مقدرناش نفتح الطلب تاني')), 'alert'); });
  };
  const openFile = (aid: number) => {
    setBusy(aid);
    openPrivateFile(supportAttachmentPath(aid)).catch((e: unknown) => toast(errText(e, t('Could not open the file', 'مقدرناش نفتح الملف')), 'alert')).finally(() => setBusy(''));
  };
  const closed = c.status === 'closed';
  const size = (b: number) => (b >= 1048576 ? `${num(Math.round(b / 104857.6) / 10)} MB` : `${num(Math.max(1, Math.round(b / 1024)))} KB`);

  return (
    <>
      <PageHead title={<>{c.subject} <span className="num muted-s">{c.reference}</span></>} sub={lt(TYPES[c.type])} actions={<>{back}<StatusPill map={STATUS} k={c.status} /></>} />
      <div className="grid-2 grid-side-r">
        <section className="c">
          <div className="c-h"><h2>{t('Conversation', 'المحادثة')}</h2></div>
          <div className="c-b feed">
            <div className="feed-i" style={{ display: 'block' }}><b>{c.opened_by?.name ?? '—'}</b><small>{c.created_at.slice(0, 10)}</small><p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>{c.description}</p></div>
            {(c.messages ?? []).map((m) => (
              <div key={m.id} className="feed-i" style={{ display: 'block' }}>
                <b>{m.author ? (String(m.author.id) === user?.id ? t('You', 'إنت') : m.author.name) : '—'}</b><small>{m.created_at.slice(0, 16).replace('T', ' ')}</small>
                <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>{m.body}</p>
              </div>
            ))}
            {c.resolution_note && <div className="notice" style={{ marginTop: 10 }}><Icon name="check" /><span><b>{t('Resolution: ', 'الحل: ')}</b>{c.resolution_note}</span></div>}
          </div>
          {closed ? <div className="c-b"><p className="muted-s"><Icon name="lock" size="xs" /> {t('This request is closed.', 'الطلب ده مقفول.')}</p></div> : (
            <div className="c-b">
              <form noValidate onSubmit={(e) => { e.preventDefault(); reply(); }}>
                <label className="label" htmlFor="sc-reply">{t('Reply', 'رد')}</label>
                <textarea id="sc-reply" className="textarea" rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
                <div className="row" style={{ ['--gap' as string]: '8px', marginTop: 8, justifyContent: 'flex-end' }}>
                  <button type="submit" className={`btn btn-primary ${busy === 'reply' ? 'is-loading' : ''}`} disabled={!!busy || !text.trim()}><Icon name="send" size="sm" />{t('Send', 'ابعت')}</button>
                </div>
              </form>
            </div>
          )}
        </section>
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          {c.status === 'resolved' && c.opened_by && String(c.opened_by.id) === user?.id && (
            <section className="c"><div className="c-b">
              <p className="muted-s">{t('Not solved? You can reopen this request.', 'المشكلة متحلّتش؟ تقدر تفتح الطلب تاني.')}</p>
              <button type="button" className={`btn btn-outline btn-block ${busy === 'reopen' ? 'is-loading' : ''}`} disabled={!!busy} onClick={reopen}><Icon name="refresh" size="sm" />{t('Reopen', 'افتح تاني')}</button>
            </div></section>
          )}
          <section className="c">
            <div className="c-h"><h2>{t('Files', 'الملفات')}</h2></div>
            <div className="c-b">
              {(c.attachments ?? []).length ? (
                <ul className="stack" style={{ ['--gap' as string]: '6px', listStyle: 'none', padding: 0, margin: 0 }}>
                  {(c.attachments ?? []).map((a) => (
                    <li key={a.id} className="row" style={{ ['--gap' as string]: '8px' }}>
                      <Icon name={a.mime_type === 'application/pdf' ? 'doc' : 'camera'} size="sm" />
                      <button type="button" className="link" onClick={() => openFile(a.id)} disabled={busy === a.id} style={{ textAlign: 'start', overflowWrap: 'anywhere' }}>{busy === a.id ? t('Opening…', 'جاري الفتح…') : a.original_name}</button>
                      <small className="muted-s">{size(a.size_bytes)}</small>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted-s">{t('No files yet.', 'مفيش ملفات.')}</p>}
              {!closed && (
                <label className={`btn btn-ghost btn-sm ${busy === 'file' ? 'is-loading' : ''}`} style={{ marginTop: 10 }}>
                  <Icon name="upload" size="sm" />{t('Attach a file (JPG, PNG, WEBP, PDF · 5 MB)', 'ضيف ملف (JPG, PNG, WEBP, PDF · ٥ ميجا)')}
                  <input type="file" hidden accept={MAINT_FILE_TYPES.join(',')} disabled={!!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
