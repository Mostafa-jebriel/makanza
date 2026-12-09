'use client';

/* Users · Owners · Students — live (roadmap 7.2-A, Stage D). API:
   GET /admin/users (students and owners only; staff accounts live in Admins & Roles, 7.5),
   GET /admin/users/{id} (adds status history), POST …/suspend {reason} · /activate (`users.manage`),
   POST …/block {reason} · /unblock (`users.block`). Phone and student number come back only with
   `users.view_sensitive`. Listings, rentals, ratings and commissions per person have no API yet (7.3),
   so the design's extra columns and detail tabs are not shown here. */
import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  activateUser, adminUser, decideVerification, deleteUser, verificationDocumentPath, verificationsOf, type ApiVerificationRequest, adminUsers, blockUser, suspendUser, unblockUser, userActivity, type ApiActivityItem, type ApiAdminUser,
} from '@/lib/api/admin';
import { ApiError, openPrivateFile } from '@/lib/api/client';
import { ACTIVITY_ACTION, LOGIN_EVENT, USER_API_ST, VERIFY_API_ST, VREQ_ST, VREQ_TYPE } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Overlay, PageHead, StatCard, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from '../ops/shared';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from '../ops/live';
import { UserForm, obligationText } from './UserForm';

type Role = 'tenant' | 'landlord';
type Prompt = { kind: 'suspend' | 'block' | 'delete'; id: number } | { kind: 'vreject' | 'vinfo'; id: number; requestId: number } | null;

const verifyOf = (u: ApiAdminUser) => u.student_profile?.verification_status ?? u.landlord_profile?.verification_status ?? null;

export function LiveUsers() { return <Suspense fallback={null}><LivePeople /></Suspense>; }
export function LiveOwners() { return <Suspense fallback={null}><LivePeople role="landlord" /></Suspense>; }
export function LiveStudents() { return <Suspense fallback={null}><LivePeople role="tenant" /></Suspense>; }

function LivePeople({ role }: { role?: Role }) {
  const { t, lt, num } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const { has } = useStaff();
  const q = useOpsQuery();
  const [adding, setAdding] = useState(false);
  const load = useCallback(() => adminUsers(role), [role]);
  const live = useLive<ApiAdminUser>(load);
  const [openId, setOpenId] = useState<number | null>(null);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const R = live.rows;
  const n = (f: (u: ApiAdminUser) => boolean) => num(R.filter(f).length);

  const title = role === 'landlord' ? t('Owners', 'الملاك') : role === 'tenant' ? t('Students', 'الطلاب') : t('Users', 'المستخدمين');
  const sub = role === 'landlord'
    ? t('Owner accounts, verification and account status.', 'حسابات الملاك والتوثيق وحالة الحساب.')
    : role === 'tenant'
      ? t('Student accounts, universities and account status. Personal details are shown only to staff allowed to see them.', 'حسابات الطلاب والجامعات وحالة الحساب. البيانات الشخصية بتظهر بس للموظفين المسموح لهم.')
      : t('Student and owner accounts. Staff accounts are managed in Admins & roles.', 'حسابات الطلاب والملاك. حسابات الموظفين بتتدار من الأدمنز والصلاحيات.');

  return (
    <>
      <PageHead title={title} sub={sub} actions={has('users.create') ? (
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size="sm" />
          {role === 'landlord' ? t('Add owner', 'إضافة مالك') : role === 'tenant' ? t('Add student', 'إضافة طالب') : t('Add user', 'إضافة مستخدم')}
        </button>
      ) : undefined} />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon={role === 'landlord' ? 'key' : role === 'tenant' ? 'cap' : 'users'} tone="t-cedar" value={num(R.length)} label={t('All accounts', 'كل الحسابات')} />
          <StatCard icon="check" tone="t-succ" value={n((u) => u.status === 'active')} label={t('Active', 'نشط')} />
          <StatCard icon="clock" tone="t-saff" value={n((u) => verifyOf(u) === 'pending')} label={t('Awaiting verification', 'مستنيين توثيق')} />
          <StatCard icon="ban" tone="t-terra" value={n((u) => u.status === 'suspended' || u.status === 'blocked' || u.status === 'deactivated')} label={t('Suspended / blocked', 'موقوفين / محظورين')} />
        </div>
        <DataTable<ApiAdminUser>
          id={`live-${role ?? 'users'}`} rows={R} rowKey={(u) => String(u.id)} exportName={role === 'landlord' ? 'owners' : role === 'tenant' ? 'students' : 'users'} tab={q.tab}
          placeholder={t('Search name, email or ID…', 'دوّر بالاسم أو الإيميل أو الكود…')}
          search={(u) => `${u.id} ${u.name} ${u.email} ${u.student_profile?.university?.name ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            ...(role ? [] : [
              { value: 'tenant', label: t('Students', 'طلاب'), test: (u: ApiAdminUser) => u.role === 'tenant' },
              { value: 'landlord', label: t('Owners', 'ملاك'), test: (u: ApiAdminUser) => u.role === 'landlord' },
            ]),
            ...Object.entries(USER_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (u: ApiAdminUser) => u.status === k })),
          ]}
          filters={[{ key: 'verify', label: t('Any verification', 'أي توثيق'), options: Object.entries(VERIFY_API_ST).map(([k, v]) => [k, lt(v.label)] as [string, string]), test: (u, v) => verifyOf(u) === v }]}
          dateFilter={{ label: t('Registered', 'اتسجّل'), get: (u) => day(u.created_at) }}
          columns={[
            { key: 'name', header: t('Name', 'الاسم'), render: (u) => <span><b>{u.name}</b><small className="muted-s" style={{ display: 'block' }}>{u.email}</small></span>, sortValue: (u) => u.name, csv: (u) => u.name },
            ...(role ? [] : [{ key: 'role', header: t('Type', 'النوع'), render: (u: ApiAdminUser) => (u.role === 'landlord' ? t('Owner', 'مالك') : t('Student', 'طالب')), sortValue: (u: ApiAdminUser) => u.role }]),
            ...(role === 'landlord' ? [] : [{ key: 'uni', header: t('University', 'الجامعة'), render: (u: ApiAdminUser) => u.student_profile?.university?.name ?? <span className="muted-s">—</span>, sortValue: (u: ApiAdminUser) => u.student_profile?.university?.name ?? '', csv: (u: ApiAdminUser) => u.student_profile?.university?.name ?? '' }]),
            { key: 'verify', header: t('Verification', 'التوثيق'), render: (u) => (verifyOf(u) ? <StatusPill map={VERIFY_API_ST} k={verifyOf(u)!} /> : <span className="muted-s">—</span>), sortValue: (u) => verifyOf(u) ?? '', csv: (u) => verifyOf(u) ?? '' },
            { key: 'status', header: t('Account', 'الحساب'), render: (u) => <StatusPill map={USER_API_ST} k={u.status} />, sortValue: (u) => u.status, csv: (u) => u.status },
            { key: 'reg', header: t('Registered', 'اتسجّل'), render: (u) => (u.created_at ? fmt.fdate(day(u.created_at)) : '—'), sortValue: (u) => u.created_at ?? '', csv: (u) => u.created_at ?? '' },
            { key: 'id', header: 'ID', render: (u) => <code>{u.id}</code>, sortValue: (u) => u.id, csv: (u) => u.id },
          ]}
          onRowClick={(u) => setOpenId(u.id)}
        />
      </LiveState>
      {openId != null && <UserDrawer id={openId} onClose={() => setOpenId(null)} onChanged={live.replace} onDeleted={() => { setOpenId(null); live.reload(); }} />}
      {adding && <UserForm role={role} onClose={() => setAdding(false)} onSaved={(u) => {
        live.reload();
        toastMsg(t(`Invitation sent to ${u.email}`, `الدعوة اتبعتت لـ ${u.email}`));
      }} />}
    </>
  );
}

function UserDrawer({ id, onClose, onChanged, onDeleted }: { id: number; onClose: () => void; onChanged: (u: ApiAdminUser) => void; onDeleted: () => void }) {
  const { t, lt } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const load = useCallback(async () => [await adminUser(id)], [id]);
  const live = useLive<ApiAdminUser>(load);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [vKey, setVKey] = useState(0);
  const u = live.rows[0];
  const keep = (x: ApiAdminUser) => { live.replace(x); onChanged(x); };
  const canManage = has('users.manage'), canBlock = has('users.block'), canEdit = has('users.update'), canDelete = has('users.delete');

  const run = (call: () => Promise<ApiAdminUser>, ok: string, fail: string) => async () => {
    setBusy(true);
    try { keep(await call()); toastMsg(ok); }
    catch (e) { toastMsg(apiErrText(e, fail), 'alert'); }
    finally { setBusy(false); }
  };
  const activate = () => confirm({
    title: t('Activate this account?', 'تفعّل الحساب ده؟'),
    body: t('The person can sign in and use MAKANZA again. This is recorded in the audit log.', 'الشخص هيقدر يدخل ويستخدم مكانزا تاني. ده بيتسجّل في سجل النشاط.'),
    label: t('Activate', 'فعّل'),
    onOk: run(() => activateUser(id), t('Account activated', 'الحساب اتفعّل'), t('Could not activate the account', 'معرفناش نفعّل الحساب')),
  });
  const unblock = () => confirm({
    title: t('Remove the block?', 'تشيل الحظر؟'),
    body: t('The account becomes suspended, not active: activate it afterwards if the person should sign in again.', 'الحساب هيبقى موقوف مش نشط: فعّله بعد كده لو الشخص المفروض يدخل تاني.'),
    label: t('Unblock', 'شيل الحظر'),
    onOk: run(() => unblockUser(id), t('Block removed — account is suspended', 'الحظر اتشال — الحساب موقوف'), t('Could not remove the block', 'معرفناش نشيل الحظر')),
  });

  const verified = () => { setVKey((k) => k + 1); void live.reload(); };
  const approve = (requestId: number) => confirm({
    title: t('Approve this verification?', 'توافق على التوثيق ده؟'),
    body: t('The account is marked verified. This is recorded in the audit log.', 'الحساب هيتعلّم إنه موثّق. ده بيتسجّل في سجل النشاط.'),
    label: t('Approve', 'وافق'),
    onOk: async () => {
      try { await decideVerification(requestId, 'approve', null); toastMsg(t('Verification approved', 'التوثيق اتقبل')); verified(); }
      catch (e) { toastMsg(apiErrText(e, t('Could not approve', 'معرفناش نوافق')), 'alert'); }
    },
  });

  const sp = u?.student_profile, lp = u?.landlord_profile;
  const hidden = <span className="muted-s">{t('Hidden for your role', 'مخفي لدورك')}</span>;
  const st = u?.status;
  return (
    <>
      {prompt == null && !editing && (
        <Overlay kind="drawer" onClose={onClose} title={u ? u.name : `#${id}`}
          body={<LiveState live={live}>{u && <>
            <div className="dw-sec"><StatusPill map={USER_API_ST} k={u.status} /> {verifyOf(u) && <StatusPill map={VERIFY_API_ST} k={verifyOf(u)!} />}</div>
            <KV rows={[
              [t('Type', 'النوع'), u.role === 'landlord' ? t('Owner', 'مالك') : t('Student', 'طالب')],
              [t('Email', 'الإيميل'), <>{u.email} {u.email_verified ? <small className="muted-s">· {t('verified', 'متأكد')}</small> : <small className="muted-s">· {t('not verified', 'مش متأكد')}</small>}</>],
              [t('Phone', 'التليفون'), 'phone' in u ? (u.phone || '—') : hidden],
              [t('Language', 'اللغة'), u.locale === 'ar' ? 'العربية' : 'English'],
              [t('Registered', 'اتسجّل'), u.created_at ? fmt.fdate(day(u.created_at)) : '—'],
              ...(sp ? [
                [t('University', 'الجامعة'), sp.university?.name ?? '—'],
                [t('Faculty', 'الكلية'), sp.faculty?.name ?? '—'],
                [t('Year', 'السنة'), sp.year_of_study ?? '—'],
                [t('Student number', 'الرقم الجامعي'), 'student_number' in sp ? (sp.student_number || '—') : hidden],
              ] as [string, ReactNode][] : []),
              ...(lp ? [
                [t('Display name', 'الاسم الظاهر'), lp.display_name || '—'],
                [t('Contact email', 'إيميل التواصل'), lp.contact_email || '—'],
                [t('Contact phone', 'تليفون التواصل'), 'contact_phone' in lp ? (lp.contact_phone || '—') : hidden],
              ] as [string, ReactNode][] : []),
            ]} />
            <h4 style={{ margin: '20px 0 8px' }}>{t('Account history', 'سجل الحساب')}</h4>
            {u.status_history?.length ? (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
                {u.status_history.map((h, k) => (
                  <li key={k}>
                    <b>{h.from ? `${lt(USER_API_ST[h.from]?.label) || h.from} → ` : ''}{lt(USER_API_ST[h.to]?.label) || h.to}</b>
                    <small className="muted-s" style={{ display: 'block' }}>{[h.actor?.name, h.at && fmt.fdate(day(h.at))].filter(Boolean).join(' · ')}</small>
                    {h.note && <p className="muted-s">“{h.note}”</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="muted-s">{t('No status changes yet.', 'مفيش تغييرات في الحالة لسه.')}</p>}
            {has('users.verify') && <VerificationPanel key={vKey} userId={u.id} onApprove={approve} onAsk={(kind, requestId) => setPrompt({ kind, id, requestId })} />}
            {has('users.view_activity') && <ActivityFeed id={u.id} />}
            {!canManage && !canBlock && !canEdit && !canDelete && <p className="muted-s">{t('Your role can view accounts but not change their status.', 'دورك يقدر يشوف الحسابات بس مايقدرش يغيّر حالتها.')}</p>}
          </>}</LiveState>}
          foot={u && (canManage || canBlock || canEdit || canDelete) ? <>
            {canDelete && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => setPrompt({ kind: 'delete', id })}><Icon name="trash" size="sm" />{t('Delete', 'احذف')}</button>}
            {canEdit && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setEditing(true)}><Icon name="edit" size="sm" />{t('Edit', 'تعديل')}</button>}
            {canBlock && st !== 'blocked' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setPrompt({ kind: 'block', id })}><Icon name="ban" size="sm" />{t('Block', 'احظر')}</button>}
            {canBlock && st === 'blocked' && <button type="button" className="btn btn-outline" disabled={busy} onClick={unblock}>{t('Unblock', 'شيل الحظر')}</button>}
            {canManage && (st === 'active' || st === 'pending') && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setPrompt({ kind: 'suspend', id })}>{t('Suspend', 'أوقف')}</button>}
            {canManage && (st === 'suspended' || st === 'deactivated' || st === 'pending') && <button type="button" className="btn btn-primary" disabled={busy} onClick={activate}><Icon name="check" size="sm" />{t('Activate', 'فعّل')}</button>}
          </> : undefined}
        />
      )}
      {editing && u && <UserForm user={u} onClose={() => setEditing(false)} onSaved={(x) => { keep(x); toastMsg(t('Account saved', 'الحساب اتحفظ')); }} />}
      {prompt?.kind === 'delete' && (
        <TextPrompt
          title={t('Delete this account?', 'تحذف الحساب ده؟')}
          body={t('The person is signed out and can no longer sign in, and the account leaves this list. Name, email and phone are erased after the retention period (365 days); payments and the audit log are kept. Accounts with open bookings, rentals, disputes, commissions due or unarchived properties cannot be deleted.', 'الشخص هيخرج ومش هيقدر يدخل تاني، والحساب هيختفي من القايمة. الاسم والإيميل والتليفون بيتمسحوا بعد مدة الاحتفاظ (٣٦٥ يوم)، والمدفوعات وسجل النشاط بيفضلوا. الحساب اللي عليه حجوزات أو إيجارات أو نزاعات مفتوحة أو عمولات مستحقة أو عقارات مش مؤرشفة مينفعش يتحذف.')}
          label={t('Reason (optional)', 'السبب (اختياري)')} required={false} max={1000} okLabel={t('Delete', 'احذف')} danger
          onClose={() => setPrompt(null)}
          onSubmit={async (reason) => {
            try {
              await deleteUser(prompt.id, reason || null);
              toastMsg(t('Account deleted', 'الحساب اتحذف'));
              onDeleted();
              return null;
            } catch (e) {
              if (e instanceof ApiError && e.code === 'user_has_active_obligations') {
                return t(`This account cannot be deleted while it has: ${obligationText(t, e.errors.obligations)}.`, `مينفعش نحذف الحساب وعليه: ${obligationText(t, e.errors.obligations)}.`);
              }
              return apiErrText(e, t('Could not delete the account', 'معرفناش نحذف الحساب'));
            }
          }}
        />
      )}
      {prompt && (prompt.kind === 'vreject' || prompt.kind === 'vinfo') && (
        <TextPrompt
          title={prompt.kind === 'vreject' ? t('Reject this verification?', 'ترفض التوثيق ده؟') : t('Ask for more information?', 'تطلب معلومات زيادة؟')}
          body={prompt.kind === 'vreject'
            ? t('The person sees your note and can send a new request.', 'الشخص هيشوف ملاحظتك ويقدر يبعت طلب جديد.')
            : t('The request closes and the person is asked to send a new one with what is missing.', 'الطلب هيتقفل والشخص هيتطلب منه يبعت طلب جديد باللي ناقص.')}
          label={t('Note to the person', 'ملاحظة للشخص')} required max={500}
          okLabel={prompt.kind === 'vreject' ? t('Reject', 'ارفض') : t('Ask', 'اطلب')} danger={prompt.kind === 'vreject'}
          onClose={() => setPrompt(null)}
          onSubmit={async (note) => {
            try {
              await decideVerification(prompt.requestId, prompt.kind === 'vreject' ? 'reject' : 'request-info', note);
              toastMsg(prompt.kind === 'vreject' ? t('Verification rejected', 'التوثيق اترفض') : t('More information requested', 'اتطلبت معلومات زيادة'));
              verified();
              return null;
            } catch (e) { return apiErrText(e, t('Could not save the decision', 'معرفناش نحفظ القرار')); }
          }}
        />
      )}
      {prompt && (prompt.kind === 'suspend' || prompt.kind === 'block') && (
        <TextPrompt
          title={prompt.kind === 'block' ? t('Block this account?', 'تحظر الحساب ده؟') : t('Suspend this account?', 'توقف الحساب ده؟')}
          body={prompt.kind === 'block'
            ? t('The person is signed out everywhere and cannot sign in. Blocking is for serious abuse. The reason is saved in the account history and audit log.', 'الشخص هيخرج من كل الأجهزة ومش هيقدر يدخل. الحظر للإساءة الكبيرة. السبب بيتسجّل في سجل الحساب وسجل النشاط.')
            : t('The person is signed out everywhere until the account is activated again. The reason is saved in the account history and audit log.', 'الشخص هيخرج من كل الأجهزة لحد ما الحساب يتفعّل تاني. السبب بيتسجّل في سجل الحساب وسجل النشاط.')}
          label={t('Reason', 'السبب')} required max={1000} okLabel={prompt.kind === 'block' ? t('Block', 'احظر') : t('Suspend', 'أوقف')} danger
          onClose={() => setPrompt(null)}
          onSubmit={async (reason) => {
            try {
              keep(await (prompt.kind === 'block' ? blockUser(prompt.id, reason) : suspendUser(prompt.id, reason)));
              toastMsg(prompt.kind === 'block' ? t('Account blocked', 'الحساب اتحظر') : t('Account suspended', 'الحساب اتوقف'));
              return null;
            } catch (e) { return apiErrText(e, t('Could not change the account status', 'معرفناش نغيّر حالة الحساب')); }
          }} />
      )}
    </>
  );
}

/** Latest activity of one account (7.2-D): domain activity, sign-ins and status changes, 20 per page. */
function ActivityFeed({ id }: { id: number }) {
  const { t, lt } = useI18n();
  const { fmt } = useAdmin();
  const [items, setItems] = useState<ApiActivityItem[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** Loads page `next`; page 1 replaces the list (safe when an effect runs twice), later pages append. */
  const load = useCallback(async (next: number, isCurrent: () => boolean = () => true) => {
    setBusy(true); setErr(null);
    try {
      const r = await userActivity(id, next);
      if (!isCurrent()) return;
      setItems((xs) => (next === 1 ? r.data : [...xs, ...r.data])); setPage(next); setLast(r.meta.last_page);
    } catch (e) { if (isCurrent()) setErr(e instanceof ApiError ? `${e.message} (${e.code})` : t('Could not load the activity.', 'معرفناش نحمّل النشاط.')); }
    finally { if (isCurrent()) setBusy(false); }
  }, [id, t]);
  useEffect(() => {
    let current = true;
    void load(1, () => current);
    return () => { current = false; };
  }, [load]);
  const more = () => void load(page === 0 ? 1 : page + 1);

  const text = (x: ApiActivityItem) => x.source === 'login'
    ? lt(LOGIN_EVENT[x.name]?.label) || x.name
    : x.source === 'status'
      ? `${t('Account', 'الحساب')}: ${x.from_status ? `${lt(USER_API_ST[x.from_status]?.label) || x.from_status} → ` : ''}${lt(USER_API_ST[x.name]?.label) || x.name}`
      : lt(ACTIVITY_ACTION[x.name]) || x.name;
  const sub = (x: ApiActivityItem) => [
    x.at && `${fmt.fdate(day(x.at))} ${x.at.slice(11, 16)}`,
    x.subject && `${x.subject.type} #${x.subject.id}`,
    x.source === 'login' && x.note,
    x.ip_address,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <h4 style={{ margin: '20px 0 8px' }}>{t('Activity', 'النشاط')}</h4>
      {items.length ? (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
          {items.map((x, k) => (
            <li key={k}>
              <b>{text(x)}</b>
              <small className="muted-s" style={{ display: 'block' }}>{sub(x)}</small>
              {x.source === 'status' && x.note && <p className="muted-s">“{x.note}”</p>}
            </li>
          ))}
        </ul>
      ) : !busy && !err && <p className="muted-s">{t('No activity recorded yet.', 'مفيش نشاط متسجّل لسه.')}</p>}
      {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err} <button type="button" className="btn btn-ghost" onClick={more}>{t('Try again', 'حاول تاني')}</button></p>}
      {busy && <p className="muted-s">{t('Loading…', 'جاري التحميل…')}</p>}
      {!busy && !err && page > 0 && page < last && <button type="button" className="btn btn-outline" onClick={more}>{t('Show more', 'اعرض أكتر')}</button>}
    </>
  );
}

/** Verification requests of one student or owner (7.2-E), with documents and the review actions. */
function VerificationPanel({ userId, onApprove, onAsk }: {
  userId: number; onApprove: (requestId: number) => void; onAsk: (kind: 'vreject' | 'vinfo', requestId: number) => void;
}) {
  const { t, lt } = useI18n();
  const { fmt, toastMsg } = useAdmin();
  const load = useCallback(() => verificationsOf('user', userId), [userId]);
  const live = useLive<ApiVerificationRequest>(load);
  const open = (r: ApiVerificationRequest, documentId: number) =>
    openPrivateFile(verificationDocumentPath(r.id, documentId)).catch((e) => toastMsg(apiErrText(e, t('Could not open the file', 'معرفناش نفتح الملف')), 'alert'));
  const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;

  return (
    <>
      <h4 style={{ margin: '20px 0 8px' }}>{t('Verification requests', 'طلبات التوثيق')}</h4>
      <LiveState live={live}>
        {live.rows.length ? (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 14 }}>
            {live.rows.map((r) => (
              <li key={r.id}>
                <b>{lt(VREQ_TYPE[r.type]) || r.type}</b> <StatusPill map={VREQ_ST} k={r.status} />
                <small className="muted-s" style={{ display: 'block' }}>
                  {[r.created_at && fmt.fdate(day(r.created_at)), r.reviewed_by?.name && `${t('reviewed by', 'راجعه')} ${r.reviewed_by.name}`].filter(Boolean).join(' · ')}
                </small>
                {r.review_note && <p className="muted-s">“{r.review_note}”</p>}
                {r.documents?.length ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {r.documents.map((d) => (
                      <button key={d.id} type="button" className="btn btn-ghost btn-sm" onClick={() => void open(r, d.id)}>
                        <Icon name="doc" size="sm" />{d.original_name} <small className="muted-s">{kb(d.size_bytes)}</small>
                      </button>
                    ))}
                  </div>
                ) : <p className="muted-s">{t('Documents removed.', 'المستندات اتمسحت.')}</p>}
                {r.status === 'pending' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => onApprove(r.id)}><Icon name="verified" size="sm" />{t('Approve', 'وافق')}</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => onAsk('vinfo', r.id)}>{t('Ask for more', 'اطلب معلومات')}</button>
                    <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => onAsk('vreject', r.id)}>{t('Reject', 'ارفض')}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="muted-s">{t('No verification requests yet.', 'مفيش طلبات توثيق لسه.')}</p>}
      </LiveState>
    </>
  );
}

