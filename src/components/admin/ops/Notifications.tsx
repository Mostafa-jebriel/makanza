'use client';

/* Notifications center — live (roadmap 7.3-E, matrix 6.19). API:
   GET /admin/notifications/broadcasts[/{id}], …/{id}/deliveries (`notifications.view`);
   POST /admin/notifications/broadcasts {title, body, audience{roles|user_ids|status}, channels[database|email|push], scheduled_at?}
   and …/{id}/cancel (`notifications.send`; only draft/scheduled/queued can be cancelled).
   The backend has one title (not English + Arabic), no audience preview count and no read rate, so those design
   parts are not shown. Delivery uses the configured mail/push drivers (Q11/Q28: `log` until providers are chosen). */
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  adminUsers, broadcastDeliveries, adminBroadcasts, cancelBroadcast, sendBroadcast,
  type ApiAdminUser, type ApiBroadcast, type ApiDelivery,
} from '@/lib/api/admin';
import { BCAST_API_ST, DELIVERY_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, Seg } from '../ui';
import { TemplatesView } from './Templates';
import { LiveState, apiErrText, day, useLive, useStaff } from './live';
import { useOpenParam, useOpsQuery } from './shared';

type Aud = 'all' | 'tenant' | 'landlord' | 'selected';
type Ch = 'database' | 'email' | 'push';

function useLabels() {
  const { t } = useI18n();
  const aud: Record<Aud, string> = { all: t('Students & owners', 'الطلاب والملاك'), tenant: t('Students', 'الطلاب'), landlord: t('Owners', 'الملاك'), selected: t('Picked users', 'مستخدمين مختارين') };
  const ch: Record<Ch, string> = { database: t('In-app', 'داخل التطبيق'), email: t('Email', 'إيميل'), push: t('Push', 'إشعار موبايل') };
  const audOf = (b: ApiBroadcast) => {
    const a = b.audience ?? {};
    if (a.user_ids?.length) return `${aud.selected} (${a.user_ids.length})`;
    const r = a.roles ?? [];
    return r.length === 1 ? aud[r[0] as Aud] ?? r[0] : aud.all;
  };
  return { aud, ch, audOf };
}

function Composer({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const { t, num } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const L = useLabels();
  const [aud, setAud] = useState<Aud>('all');
  const [chs, setChs] = useState<Ch[]>(['database']);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [when, setWhen] = useState('');
  const [sel, setSel] = useState<ApiAdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canPick = has('users.view');
  const loadUsers = useCallback(() => (aud === 'selected' && canPick ? adminUsers() : Promise.resolve([] as ApiAdminUser[])), [aud, canPick]);
  const users = useLive<ApiAdminUser>(loadUsers);
  const hits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return users.rows.filter((u) => !sel.some((s) => s.id === u.id) && `${u.name} ${u.email}`.toLowerCase().includes(q)).slice(0, 8);
  }, [search, users.rows, sel]);

  const submit = () => {
    if (!title.trim()) return setErr(t('Add a title.', 'اكتب عنوان.'));
    if (body.trim().length < 10) return setErr(t('Write at least 10 characters.', 'اكتب ١٠ حروف على الأقل.'));
    if (!chs.length) return setErr(t('Pick at least one channel.', 'اختار قناة واحدة على الأقل.'));
    if (aud === 'selected' && !sel.length) return setErr(t('Pick at least one user.', 'اختار مستخدم واحد على الأقل.'));
    if (when && new Date(when).getTime() <= Date.now()) return setErr(t('The scheduled time must be in the future.', 'ميعاد الإرسال لازم يكون في المستقبل.'));
    setErr(null);
    const audience = aud === 'selected' ? { user_ids: sel.map((u) => u.id) } : aud === 'all' ? { roles: ['tenant', 'landlord'] } : { roles: [aud] };
    confirm({
      title: when ? t('Schedule this notification?', 'تجدول الإشعار ده؟') : t('Send this notification?', 'تبعت الإشعار ده؟'),
      body: t(`To: ${L.aud[aud]}${aud === 'selected' ? ` (${num(sel.length)})` : ''} · ${chs.map((c) => L.ch[c]).join(' + ')}`, `لـ: ${L.aud[aud]}${aud === 'selected' ? ` (${num(sel.length)})` : ''} · ${chs.map((c) => L.ch[c]).join(' + ')}`),
      label: when ? t('Schedule', 'جدول') : t('Send', 'ابعت'),
      onOk: async () => {
        setBusy(true);
        try {
          await sendBroadcast({ title: title.trim(), body: body.trim(), audience, channels: chs, ...(when ? { scheduled_at: new Date(when).toISOString() } : {}) });
          toastMsg(when ? t('Notification scheduled', 'الإشعار اتجدول') : t('Notification queued for sending', 'الإشعار في طابور الإرسال'));
          onSent(); onClose();
        } catch (e) { setErr(apiErrText(e, t('Could not send the notification', 'معرفناش نبعت الإشعار'))); }
        finally { setBusy(false); }
      },
    });
  };

  return (
    <Overlay kind="modal" size="lg" onClose={onClose} title={t('Compose notification', 'اكتب إشعار')}
      sub={t('Email and push go through the configured providers; until they are set up they are only logged.', 'الإيميل وإشعارات الموبايل بتعدّي على المزوّدين المتظبطين؛ ولحد ما يتظبطوا بتتسجّل بس.')}
      body={
        <form id="ncForm" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="field"><span className="label" id="ncAudL">{t('Audience', 'الجمهور')}</span>
            <div className="seg2 wide" role="group" aria-labelledby="ncAudL">
              {(Object.keys(L.aud) as Aud[]).filter((k) => k !== 'selected' || canPick).map((k) => <button key={k} type="button" className={aud === k ? 'is-on' : ''} aria-pressed={aud === k} onClick={() => setAud(k)}>{L.aud[k]}</button>)}
            </div>
            <span className="hint">{t('Only active accounts receive broadcasts.', 'الحسابات النشطة بس هي اللي بيوصلها الإشعار.')}</span>
          </div>
          {aud === 'selected' && (
            <Field label={t('Pick users', 'اختار المستخدمين')} htmlFor="ncSearch">
              <input className="input" id="ncSearch" placeholder={t('Type a name or email…', 'اكتب اسم أو إيميل…')} autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
              <LiveState live={users}>
                <div className="nc-pick">
                  {hits.map((u) => (
                    <button key={u.id} type="button" onClick={() => { setSel((s) => [...s, u]); setSearch(''); }}>
                      <span>{u.name}</span><small>{u.role === 'tenant' ? t('Student', 'طالب') : t('Owner', 'مالك')} · {u.email}</small>
                    </button>
                  ))}
                </div>
              </LiveState>
              <div className="chips-s">
                {sel.map((u) => <span key={u.id}>{u.name}<button type="button" aria-label={t('Remove', 'شيل')} onClick={() => setSel((s) => s.filter((x) => x.id !== u.id))}><Icon name="close" size="xs" /></button></span>)}
              </div>
            </Field>
          )}
          <div className="field"><span className="label" id="ncChL">{t('Channels', 'القنوات')}</span>
            <div className="seg2" role="group" aria-labelledby="ncChL">
              {(Object.keys(L.ch) as Ch[]).map((k) => {
                const on = chs.includes(k);
                return <button key={k} type="button" className={on ? 'is-on' : ''} aria-pressed={on} onClick={() => setChs((c) => (on ? c.filter((x) => x !== k) : [...c, k]))}>{L.ch[k]}</button>;
              })}
            </div>
          </div>
          <Field label={t('Title', 'العنوان')} htmlFor="ncTitle" req>
            <input className="input" id="ncTitle" maxLength={190} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t('Message', 'الرسالة')} htmlFor="ncBody" req>
            <textarea className="textarea" id="ncBody" maxLength={5000} rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <Field label={t('Schedule (optional)', 'ميعاد الإرسال (اختياري)')} htmlFor="ncWhen" hint={t('Leave empty to send now.', 'سيبه فاضي عشان يتبعت دلوقتي.')}>
            <input className="input" id="ncWhen" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="submit" form="ncForm" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}><Icon name="send" size="sm" />{when ? t('Schedule', 'جدول') : t('Send', 'ابعت')}</button>
      </>}
    />
  );
}

function BroadcastDrawer({ b, onClose, onChanged }: { b: ApiBroadcast; onClose: () => void; onChanged: () => void }) {
  const { t, num } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const L = useLabels();
  const load = useCallback(() => broadcastDeliveries(b.id), [b.id]);
  const dl = useLive<ApiDelivery>(load);
  const by = (s: string) => dl.rows.filter((d) => d.status === s).length;
  const canCancel = has('notifications.send') && ['draft', 'scheduled', 'queued'].includes(b.status);
  const cancel = () => confirm({
    title: t('Cancel this notification?', 'تلغي الإشعار ده؟'),
    body: t('It will not be sent. This is recorded in the audit log.', 'مش هيتبعت. ده بيتسجّل في سجل النشاط.'),
    label: t('Cancel send', 'الغي الإرسال'),
    onOk: async () => {
      try { await cancelBroadcast(b.id); toastMsg(t('Notification cancelled', 'الإشعار اتلغى')); onChanged(); onClose(); }
      catch (e) { toastMsg(apiErrText(e, t('Could not cancel the notification', 'معرفناش نلغي الإشعار')), 'alert'); }
    },
  });
  const at = (iso: string | null) => (iso ? `${fmt.fdate(day(iso))} ${iso.slice(11, 16)}` : '—');
  return (
    <Overlay kind="drawer" onClose={onClose} title={b.title}
      body={<>
        <div className="dw-sec"><StatusPill map={BCAST_API_ST} k={b.status} /></div>
        <KV rows={[
          [t('Audience', 'الجمهور'), L.audOf(b)],
          [t('Channels', 'القنوات'), b.channels.map((c) => L.ch[c as Ch] ?? c).join(' + ')],
          [t('Recipients', 'المستلمين'), b.recipients_count != null ? num(b.recipients_count) : '—'],
          [t('Created', 'اتعمل'), at(b.created_at)],
          !!b.scheduled_at && [t('Scheduled for', 'متجدول لـ'), at(b.scheduled_at)],
          !!b.finished_at && [t('Finished', 'خلص'), at(b.finished_at)],
          !!b.error && [t('Error', 'الخطأ'), b.error],
        ]} />
        <h4 style={{ margin: '20px 0 8px' }}>{t('Message', 'الرسالة')}</h4>
        <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{b.body}</p>
        <h4 style={{ margin: '20px 0 8px' }}>{t('Deliveries', 'التوصيل')}</h4>
        <LiveState live={dl}>
          {dl.rows.length
            ? <div className="row wrap" style={{ ['--gap' as string]: '8px' }}>{Object.entries(DELIVERY_API_ST).map(([k]) => <span key={k}><StatusPill map={DELIVERY_API_ST} k={k} /> <b className="num">{num(by(k))}</b></span>)}</div>
            : <p className="muted-s">{t('No deliveries yet.', 'لسه مفيش توصيل.')}</p>}
        </LiveState>
      </>}
      foot={canCancel ? <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={cancel}>{t('Cancel send', 'الغي الإرسال')}</button> : undefined}
    />
  );
}

/** Broadcasts and (D83) templates share the Notifications center; each view needs its own permission. */
export function NotificationsScreen() {
  const { t } = useI18n();
  const { has } = useStaff();
  const canB = has('notifications.view'), canT = has('notification_templates.manage');
  const [view, setView] = useState<'broadcasts' | 'templates'>(canB ? 'broadcasts' : 'templates');
  const switcher = canB && canT
    ? <Seg<'broadcasts' | 'templates'> value={view} onChange={setView} label={t('View', 'العرض')} items={[['broadcasts', t('Broadcasts', 'الإعلانات')], ['templates', t('Templates', 'القوالب')]]} />
    : undefined;
  return view === 'templates' && canT ? <TemplatesView switcher={switcher} /> : <BroadcastsView switcher={switcher} />;
}

function BroadcastsView({ switcher }: { switcher?: ReactNode }) {
  const { t, lt, num } = useI18n();
  const { fmt } = useAdmin();
  const { has } = useStaff();
  const q = useOpsQuery();
  const L = useLabels();
  const live = useLive<ApiBroadcast>(adminBroadcasts);
  const [compose, setCompose] = useState(q.compose);
  const [openId, setOpenId] = useState<number | null>(null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const R = live.rows, x = R.find((b) => b.id === openId);
  const canSend = has('notifications.send');
  return <>
    <PageHead title={t('Notifications center', 'مركز الإشعارات')} sub={t('Send announcements to students and owners, and follow their delivery.', 'ابعت إعلانات للطلاب والملاك وتابع توصيلها.')}
      actions={<>{switcher}{canSend && <button type="button" className="btn btn-primary btn-sm" onClick={() => setCompose(true)}><Icon name="plus" size="sm" />{t('Compose', 'اكتب إشعار')}</button>}</>} />
    <LiveState live={live}>
      <div className="stats">
        <StatCard icon="send" tone="t-cedar" value={num(R.filter((b) => b.status === 'sent').length)} label={t('Sent', 'اتبعتت')} />
        <StatCard icon="users" tone="t-succ" value={num(R.reduce((s, b) => s + (b.status === 'sent' ? b.recipients_count ?? 0 : 0), 0))} label={t('Recipients (total)', 'المستلمين (الإجمالي)')} />
        <StatCard icon="clock" tone="t-saff" value={num(R.filter((b) => b.status === 'scheduled').length)} label={t('Scheduled', 'متجدولة')} />
        <StatCard icon="alert" tone="t-terra" value={num(R.filter((b) => b.status === 'failed').length)} label={t('Failed', 'فشلت')} />
      </div>
      <DataTable<ApiBroadcast>
        id="live-broadcasts" rows={R} rowKey={(b) => String(b.id)} exportName="notifications" tab={q.tab}
        placeholder={t('Search notifications…', 'دوّر في الإشعارات…')}
        search={(b) => `${b.id} ${b.title} ${b.body}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(BCAST_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (b: ApiBroadcast) => b.status === k }))]}
        dateFilter={{ label: t('Date', 'التاريخ'), get: (b) => day(b.created_at) }}
        columns={[
          { key: 'title', header: t('Notification', 'الإشعار'), render: (b) => <span><b>{b.title}</b><small className="muted-s" style={{ display: 'block' }}>{b.body.length > 70 ? `${b.body.slice(0, 70)}…` : b.body}</small></span>, sortValue: (b) => b.title, csv: (b) => b.title },
          { key: 'aud', header: t('Audience', 'الجمهور'), render: (b) => L.audOf(b), csv: (b) => L.audOf(b) },
          { key: 'ch', header: t('Channels', 'القنوات'), render: (b) => b.channels.map((c) => L.ch[c as Ch] ?? c).join(' + '), csv: (b) => b.channels.join('+') },
          { key: 'n', header: t('Recipients', 'المستلمين'), render: (b) => <span className="num">{b.recipients_count != null ? num(b.recipients_count) : '—'}</span>, sortValue: (b) => b.recipients_count ?? 0, csv: (b) => b.recipients_count ?? '' },
          { key: 'status', header: t('Status', 'الحالة'), render: (b) => <StatusPill map={BCAST_API_ST} k={b.status} />, sortValue: (b) => b.status, csv: (b) => b.status },
          { key: 'date', header: t('When', 'إمتى'), render: (b) => <span className="muted-s">{fmt.fdate(day(b.scheduled_at ?? b.created_at))}</span>, sortValue: (b) => b.scheduled_at ?? b.created_at, csv: (b) => b.scheduled_at ?? b.created_at },
        ]}
        onRowClick={(b) => setOpenId(b.id)}
      />
    </LiveState>
    {x && <BroadcastDrawer b={x} onClose={() => setOpenId(null)} onChanged={() => void live.reload()} />}
    {compose && canSend && <Composer onClose={() => setCompose(false)} onSent={() => void live.reload()} />}
  </>;
}
