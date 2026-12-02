'use client';

/* Notifications center — broadcasts list + composer (design ROUTES.notifications, composeBody(),
   ACT.compose / ncAud / ncCh / ncPick / ncUnsel / ncSend / bcOpen / bcCancel). Demo-only sending. */
import { useEffect, useState } from 'react';
import { sum, uid } from '@/lib/admin/api';
import { AUD, BC_ST, CHANNEL, USER_TYPE } from '@/lib/admin/labels';
import type { AdminDB, Audience, Broadcast, Channel } from '@/lib/admin/types';
import { L } from '@/lib/i18n';
import { Icon } from '@/components/Icon';
import { Avatar, Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from './shared';

const audCount = (db: AdminDB, a: Audience, sel: string[]) => {
  const s = db.students.filter((x) => x.status === 'active').length, o = db.owners.filter((x) => x.status === 'verified').length;
  return a === 'students' ? s : a === 'owners' ? o : a === 'all' ? s + o : sel.length;
};

type Errs = Partial<Record<'titleEn' | 'titleAr' | 'body' | 'sel', string>>;

function Composer({ onClose }: { onClose: () => void }) {
  const { t, lt, num } = useI18n();
  const { db, api, actions, confirm, toastMsg } = useAdmin();
  const [aud, setAud] = useState<Audience>('all');
  const [ch, setCh] = useState<Channel>('in_app');
  const [sel, setSel] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [f, setF] = useState({ titleEn: '', titleAr: '', body: '', when: 'now' as 'now' | 'later' });
  const [er, setEr] = useState<Errs>({});
  const set = (k: keyof typeof f, v: string) => { setF((x) => ({ ...x, [k]: v })); if (er[k as keyof Errs]) setEr((e) => ({ ...e, [k]: undefined })); };
  const n = audCount(db, aud, sel);

  const ql = search.trim().toLowerCase();
  const hits = ql.length < 2 ? [] : [...db.students, ...db.owners]
    .filter((u) => !sel.includes(u.id) && (u.name.en.toLowerCase().includes(ql) || u.name.ar.includes(search.trim()) || u.id.includes(ql))).slice(0, 6);

  const send = () => {
    const e: Errs = {};
    if (f.titleEn.trim().length < 4) e.titleEn = t('Add an English title.', 'اكتب عنوان إنجليزي.');
    if (f.titleAr.trim().length < 4) e.titleAr = t('Add an Arabic title.', 'اكتب عنوان عربي.');
    if (f.body.trim().length < 10) e.body = t('Write at least 10 characters.', 'اكتب ١٠ حروف على الأقل.');
    if (aud === 'selected' && !sel.length) e.sel = t('Pick at least one user.', 'اختار مستخدم واحد على الأقل.');
    setEr(e);
    if (Object.keys(e).length) return;
    const now = f.when === 'now', d = { ...f }, a = aud, c = ch;
    onClose();
    confirm({
      title: now ? t('Send this notification?', 'تبعت الإشعار ده؟') : t('Schedule this notification?', 'تجدول الإشعار ده؟'),
      body: t(`It will be recorded for ${n} user(s) via ${lt(CHANNEL[c])}. Demo: nothing is actually delivered.`, `هيتسجّل لـ ${num(n)} مستخدم عن طريق ${lt(CHANNEL[c])}. تجريبي: مفيش حاجة هتوصل فعلاً.`),
      label: now ? t('Send', 'ابعت') : t('Schedule', 'جدول'),
      onOk: () => {
        actions.mutate((db2, { log }) => {
          db2.broadcasts.unshift({ id: uid('bc'), title: L(d.titleEn.trim(), d.titleAr.trim()), body: L(d.body, d.body), audience: a, channel: c, at: now ? '2026-11-28T11:30:00' : '2026-11-29T10:00:00', by: db2.admins[0].id, status: now ? 'sent' : 'scheduled', recipients: n, readRate: now ? 0 : null });
          log('send_broadcast', L('Sent notification', 'بعت إشعار'), d.titleEn.trim().slice(0, 30));
        });
        toastMsg(now ? t(`Recorded as sent to ${n} users (demo)`, `اتسجّل إنه اتبعت لـ ${num(n)} مستخدم (تجريبي)`) : t('Scheduled for tomorrow 10:00', 'اتجدول بكرة ١٠ الصبح'), 'send');
      },
    });
  };

  return (
    <Overlay kind="modal" size="lg" onClose={onClose} title={t('Compose notification', 'اكتب إشعار')} sub={t('Demo — no delivery service is connected.', 'تجريبي — مفيش خدمة توصيل متوصلة.')}
      body={
        <form id="ncForm" noValidate onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="field"><span className="label" id="ncAudL">{t('Audience', 'الجمهور')}</span>
            <div className="seg2 wide" role="group" aria-labelledby="ncAudL">
              {(Object.entries(AUD) as [Audience, typeof AUD[Audience]][]).map(([k, v]) => <button key={k} type="button" className={aud === k ? 'is-on' : ''} aria-pressed={aud === k} onClick={() => { setAud(k); setEr((e) => ({ ...e, sel: undefined })); }}>{lt(v)}</button>)}
            </div>
            <span className="hint" aria-live="polite">{t('Will reach', 'هيوصل لـ')} <b className="num">{num(n)}</b> {t('users', 'مستخدم')}</span>
          </div>
          {aud === 'selected' && (
            <Field label={t('Pick users', 'اختار المستخدمين')} htmlFor="ncSearch" error={er.sel}>
              <input className="input" id="ncSearch" placeholder={t('Type a name…', 'اكتب اسم…')} autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="nc-pick">
                {hits.map((u) => (
                  <button key={u.id} type="button" onClick={() => { setSel((s) => [...s, u.id]); setEr((e) => ({ ...e, sel: undefined })); }}>
                    <Avatar initials={u.initials} size={26} i={1} /><span>{lt(u.name)}</span><small>{lt(USER_TYPE[u.id.startsWith('stu') ? 'student' : 'owner'])}</small>
                  </button>
                ))}
              </div>
              <div className="chips-s">
                {sel.map((id) => <span key={id}>{lt(api.anyUser(id)?.name)}<button type="button" aria-label={t('Remove', 'شيل')} onClick={() => setSel((s) => s.filter((x) => x !== id))}><Icon name="close" size="xs" /></button></span>)}
              </div>
            </Field>
          )}
          <div className="field"><span className="label" id="ncChL">{t('Channel', 'القناة')}</span>
            <div className="seg2" role="group" aria-labelledby="ncChL">
              {(Object.entries(CHANNEL) as [Channel, typeof CHANNEL[Channel]][]).map(([k, v]) => <button key={k} type="button" className={ch === k ? 'is-on' : ''} aria-pressed={ch === k} onClick={() => setCh(k)}>{lt(v)}</button>)}
            </div>
          </div>
          <Field label={t('Title (English)', 'العنوان (إنجليزي)')} htmlFor="ncTitleEn" req error={er.titleEn}>
            <input className="input" id="ncTitleEn" name="titleEn" maxLength={80} value={f.titleEn} onChange={(e) => set('titleEn', e.target.value)} />
          </Field>
          <Field label={t('Title (Arabic)', 'العنوان (عربي)')} htmlFor="ncTitleAr" req error={er.titleAr}>
            <input className="input" id="ncTitleAr" name="titleAr" dir="rtl" maxLength={80} value={f.titleAr} onChange={(e) => set('titleAr', e.target.value)} />
          </Field>
          <Field label={t('Message', 'الرسالة')} htmlFor="ncBody" req error={er.body} hint={t('Up to 500 characters. Don’t include personal data.', 'لحد ٥٠٠ حرف. متحطش بيانات شخصية.')}>
            <textarea className="textarea" id="ncBody" name="body" maxLength={500} value={f.body} onChange={(e) => set('body', e.target.value)} />
          </Field>
          <Field label={t('When', 'إمتى')} htmlFor="ncWhen">
            <select className="select" id="ncWhen" name="when" value={f.when} onChange={(e) => set('when', e.target.value)}>
              <option value="now">{t('Send now (demo)', 'ابعت دلوقتي (تجريبي)')}</option>
              <option value="later">{t('Schedule for tomorrow 10:00', 'جدوله بكرة ١٠ الصبح')}</option>
            </select>
          </Field>
        </form>
      }
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className="btn btn-primary" onClick={send}><Icon name="send" size="sm" />{t('Send', 'ابعت')}</button>
      </>}
    />
  );
}

export function NotificationsScreen() {
  const { t, lt, num } = useI18n();
  const { db, api, fmt, actions, confirm, toastMsg } = useAdmin();
  const q = useOpsQuery();
  const [openId, setOpenId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  useOpenParam(q.open, setOpenId);
  useEffect(() => { if (q.compose) setComposing(true); }, [q.compose]);
  const B = db.broadcasts;
  const x = openId ? B.find((y) => y.id === openId) : undefined;
  const sent = B.filter((b) => b.status === 'sent'), read = B.filter((b) => b.readRate !== null);

  const cancelSend = (id: string) => {
    setOpenId(null);
    confirm({
      title: t('Cancel scheduled notification?', 'تلغي الإشعار المجدول؟'), body: t('It moves back to drafts.', 'هيرجع للمسودات.'), label: t('Cancel send', 'الغي'), danger: true,
      onOk: () => {
        actions.mutate((d, { log }) => { d.broadcasts.find((b) => b.id === id)!.status = 'draft'; log('cancel_broadcast', L('Cancelled scheduled notification', 'لغى إشعار مجدول'), id); });
        toastMsg(t('Moved to drafts', 'رجع للمسودات'));
      },
    });
  };

  return (
    <>
      <PageHead title={t('Notifications center', 'مركز الإشعارات')} sub={t('Compose announcements and review what was sent.', 'اكتب إعلانات وراجع اللي اتبعت.')}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => setComposing(true)}><Icon name="send" size="sm" />{t('Compose', 'اكتب إشعار')}</button>} />
      <div className="rule-b"><Icon name="info" /><div><b>{t('Demo sending.', 'إرسال تجريبي.')}</b> {t('No delivery service (push, SMS or email) is connected yet. Sending records the notification here and shows the audience size, but nothing reaches real users.', 'مفيش خدمة توصيل (إشعارات أو SMS أو إيميل) متوصلة لسه. الإرسال بيسجّل الإشعار هنا ويوضّح عدد المستلمين، بس مش بيوصل لمستخدمين حقيقيين.')}</div></div>
      <div className="stats">
        <StatCard icon="send" tone="t-cedar" value={num(sent.length)} label={t('Sent', 'اتبعتت')} />
        <StatCard icon="calendar" tone="t-saff" value={num(B.filter((b) => b.status === 'scheduled').length)} label={t('Scheduled', 'مجدولة')} />
        <StatCard icon="users" tone="t-succ" value={num(sum(sent, (b) => b.recipients))} label={t('Recipients (total)', 'المستلمين (إجمالي)')} />
        <StatCard icon="eye" tone="t-terra" value={read.length ? fmt.pct(sum(read, (b) => b.readRate!) / read.length) : '—'} label={t('Avg. read rate (in-app, mock)', 'متوسط القراءة (تجريبي)')} />
      </div>
      <DataTable<Broadcast>
        id="bcs" rows={B} rowKey={(b) => b.id} exportName="notifications" tab={q.tab}
        placeholder={t('Search notifications…', 'دوّر في الإشعارات…')} search={(b) => `${b.title.en} ${b.title.ar}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          ...Object.entries(BC_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (b: Broadcast) => b.status === k })),
        ]}
        filters={[{ key: 'aud', label: t('Any audience', 'أي جمهور'), options: Object.entries(AUD).map(([k, v]) => [k, lt(v)] as [string, string]), test: (b, v) => b.audience === v }]}
        columns={[
          { key: 't', header: t('Notification', 'الإشعار'), render: (b) => <div className="cell-sub"><b>{lt(b.title)}</b><small>{lt(CHANNEL[b.channel])} · {t('by', 'من')} {lt(api.adm(b.by)?.name)}</small></div>, sortValue: (b) => lt(b.title) },
          { key: 'a', header: t('Audience', 'الجمهور'), render: (b) => <>{lt(AUD[b.audience])} <small className="muted-s num">· {num(b.recipients)}</small></>, sortValue: (b) => b.recipients, csv: (b) => b.recipients },
          { key: 'at', header: t('Date', 'التاريخ'), render: (b) => fmt.fdate(b.at.slice(0, 10)), sortValue: (b) => b.at, csv: (b) => b.at },
          { key: 'r', header: t('Read', 'اتقرا'), render: (b) => (b.readRate === null ? <span className="muted-s">—</span> : <><div className="occ-mini"><i style={{ width: `${b.readRate * 100}%` }} /></div><small className="muted-s num">{fmt.pct(b.readRate)}</small></>), sortValue: (b) => b.readRate || 0, csv: (b) => (b.readRate === null ? '' : `${Math.round(b.readRate * 100)}%`) },
          { key: 'st', header: t('Status', 'الحالة'), render: (b) => <StatusPill map={BC_ST} k={b.status} />, sortValue: (b) => b.status, csv: (b) => lt(BC_ST[b.status].label) },
        ]}
        onRowClick={(b) => setOpenId(b.id)}
      />
      {x && (
        <Overlay kind="drawer" onClose={() => setOpenId(null)} title={lt(x.title)} sub={lt(BC_ST[x.status].label)}
          body={<>
            <KV rows={[
              [t('Audience', 'الجمهور'), `${lt(AUD[x.audience])} · ${num(x.recipients)}`],
              [t('Channel', 'القناة'), lt(CHANNEL[x.channel])],
              [t('Date', 'التاريخ'), fmt.fdate(x.at.slice(0, 10))],
              [t('Created by', 'عمله'), lt(api.adm(x.by)?.name)],
              [t('Read rate', 'نسبة القراءة'), x.readRate === null ? '—' : `${fmt.pct(x.readRate)} ${t('(mock)', '(تجريبي)')}`],
            ]} />
            <h3 className="h-s">{t('Message', 'الرسالة')}</h3><p>{lt(x.body)}</p>
          </>}
          foot={x.status === 'scheduled' ? <button type="button" className="btn btn-danger" onClick={() => cancelSend(x.id)}>{t('Cancel scheduled send', 'الغي الجدولة')}</button> : undefined}
        />
      )}
      {composing && <Composer onClose={() => setComposing(false)} />}
    </>
  );
}
