'use client';

/* Admins & permissions — live (roadmap 7.5, D50, D81). API:
   GET/POST /admin/staff, PATCH /admin/staff/{id}, POST …/suspend{reason} | …/activate, PUT …/roles{roles[]},
   GET …/activity (`staff.manage`); GET/POST /admin/roles, PUT/DELETE /admin/roles/{id}, GET /admin/permissions (`roles.manage`).
   Laravel enforces anti-escalation (422 role_escalation / last_platform_owner, 403 on own access); the UI only
   disables what the caller obviously cannot do. Permissions are shown grouped by section (D81). */
import { useCallback, useMemo, useState } from 'react';
import {
  activateStaff, adminPermissions, adminRoles, adminStaff, createRole, deleteRole, inviteStaff, setStaffRoles,
  staffActivity, suspendStaff, updateRole,
  type ApiAuditEntry, type ApiPermission, type ApiRole, type ApiStaff,
} from '@/lib/api/admin';
import { USER_API_ST } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, Pill, StatusPill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, Section } from '../ui';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from '../ops/live';

function useRoleName() {
  const { t } = useI18n();
  const known: Record<string, string> = {
    platform_owner: t('Platform owner', 'مالك المنصة'), support_agent: t('Support agent', 'خدمة العملاء'), moderator: t('Moderator', 'مشرف محتوى'),
    finance: t('Finance', 'المالية'), content_manager: t('Content manager', 'مدير المحتوى'),
  };
  return (r: string) => known[r] ?? r.replace(/_/g, ' ');
}

/** Roles, permissions and staff loaded together (roles/permissions are not paginated). */
function useRoles(enabled: boolean) {
  const load = useCallback(async () => (enabled ? await adminRoles() : []), [enabled]);
  return useLive<ApiRole>(load);
}

export function LiveAdminsScreen({ openId }: { openId?: string }) {
  const { t } = useI18n();
  const { has, meId } = useStaff();
  const canStaff = has('staff.manage'), canRoles = has('roles.manage');
  const staffLoad = useCallback(async () => (canStaff ? await adminStaff() : []), [canStaff]);
  const staff = useLive<ApiStaff>(staffLoad);
  const roles = useRoles(canRoles || canStaff);
  const [openStaff, setOpenStaff] = useState<number | null>(openId ? Number(openId) || null : null);
  const [inviting, setInviting] = useState(false);
  const roleName = useRoleName();
  const current = staff.rows.find((s) => s.id === openStaff);

  return <>
    <PageHead title={t('Admins & permissions', 'الأدمنز والصلاحيات')} sub={t('Staff accounts and what each role can do. Nobody can grant a permission they do not hold.', 'حسابات الفريق وكل دور يقدر يعمل إيه. محدش يقدر يدي صلاحية مش معاه.')}
      actions={canStaff ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviting(true)}><Icon name="plus" size="sm" />{t('Invite staff', 'ضيف حد للفريق')}</button> : undefined} />
    {canStaff && (
      <LiveState live={staff}>
        <DataTable<ApiStaff>
          id="staff" rows={staff.rows} rowKey={(s) => String(s.id)} pageSize={10} exportName="staff"
          placeholder={t('Search staff…', 'دوّر في الفريق…')} search={(s) => `${s.name} ${s.email} ${s.roles.join(' ')}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            { value: 'active', label: t('Active', 'نشط'), test: (s) => s.status === 'active' },
            { value: 'pending', label: t('Invited', 'متدعي'), test: (s) => s.status === 'pending' },
            { value: 'suspended', label: t('Suspended', 'موقوف'), test: (s) => s.status === 'suspended' },
          ]}
          onRowClick={(s) => setOpenStaff(s.id)}
          columns={[
            { key: 'n', header: t('Staff member', 'العضو'), render: (s) => <span><b>{s.name}</b>{s.id === meId && <> <Pill tone="muted">{t('You', 'إنت')}</Pill></>}<small className="muted-s" style={{ display: 'block' }}>{s.email}</small></span>, sortValue: (s) => s.name, csv: (s) => `${s.name} <${s.email}>` },
            { key: 'r', header: t('Roles', 'الأدوار'), render: (s) => s.roles.map(roleName).join(t(', ', '، ')), sortValue: (s) => s.roles.join(','), csv: (s) => s.roles.join(' ') },
            { key: 'l', header: t('Last sign-in', 'آخر دخول'), render: (s) => <span className="muted-s">{s.last_login_at ? day(s.last_login_at) : '—'}</span>, sortValue: (s) => s.last_login_at ?? '', csv: (s) => s.last_login_at ?? '' },
            { key: 's', header: t('Status', 'الحالة'), render: (s) => <StatusPill map={USER_API_ST} k={s.status} />, sortValue: (s) => s.status, csv: (s) => s.status },
          ]} />
      </LiveState>
    )}
    {canRoles && <RoleMatrix roles={roles} onChanged={() => { void staff.reload(); }} />}
    {current && <StaffDrawer s={current} roles={roles.rows} onClose={() => setOpenStaff(null)} onChanged={() => { void staff.reload(); void roles.reload(); }} />}
    {inviting && <InviteModal roles={roles.rows} onClose={() => setInviting(false)} onDone={() => { void staff.reload(); void roles.reload(); }} />}
  </>;
}

/** Role checkboxes: only staff roles; those holding permissions the caller lacks are disabled (Laravel rejects them anyway). */
function RolePicker({ roles, value, onChange }: { roles: ApiRole[]; value: string[]; onChange: (v: string[]) => void }) {
  const { t } = useI18n();
  const { has } = useStaff();
  const roleName = useRoleName();
  const staffRoles = roles.filter((r) => r.name !== 'tenant' && r.name !== 'landlord');
  return (
    <div className="chips-s" role="group">
      {staffRoles.map((r) => {
        const ok = r.permissions.every((p) => has(p));
        const on = value.includes(r.name);
        return (
          <label key={r.id} className="row" style={{ ['--gap' as string]: '6px', opacity: ok ? 1 : 0.5 }} title={ok ? undefined : t('Has permissions you do not hold', 'فيه صلاحيات مش معاك')}>
            <input type="checkbox" checked={on} disabled={!ok && !on} onChange={(e) => onChange(e.target.checked ? [...value, r.name] : value.filter((x) => x !== r.name))} />
            {roleName(r.name)}
          </label>
        );
      })}
    </div>
  );
}

function InviteModal({ roles, onClose, onDone }: { roles: ApiRole[]; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const [f, setF] = useState({ name: '', email: '', phone: '', locale: 'ar' });
  const [sel, setSel] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!f.name.trim() || !f.email.trim()) return setErr(t('Name and email are required.', 'الاسم والإيميل مطلوبين.'));
    if (!sel.length) return setErr(t('Pick at least one role.', 'اختار دور واحد على الأقل.'));
    setBusy(true); setErr(null);
    try {
      await inviteStaff({ name: f.name.trim(), email: f.email.trim(), roles: sel, locale: f.locale, ...(f.phone.trim() ? { phone: f.phone.trim() } : {}) });
      toastMsg(t('Invitation sent — they set a password from the email', 'الدعوة اتبعتت — هيعمل باسورد من الإيميل'), 'shield');
      onDone(); onClose();
    } catch (e) { setErr(apiErrText(e, t('Could not send the invitation', 'معرفناش نبعت الدعوة'))); }
    finally { setBusy(false); }
  };
  return (
    <Overlay kind="modal" onClose={onClose} title={t('Invite a staff member', 'ضيف حد للفريق')} sub={t('They get an email to set a password; the account stays pending until then.', 'هيوصله إيميل يعمل منه باسورد؛ والحساب هيفضل مستني لحد كده.')}
      body={
        <form id="stInv" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <Field label={t('Name', 'الاسم')} htmlFor="stN" req><input className="input" id="stN" maxLength={150} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label={t('Email', 'الإيميل')} htmlFor="stE" req><input className="input" id="stE" type="email" maxLength={190} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label={t('Phone', 'التليفون')} htmlFor="stP"><input className="input" id="stP" maxLength={32} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label={t('Language', 'اللغة')} htmlFor="stL">
            <select className="input" id="stL" value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value })}><option value="ar">العربية</option><option value="en">English</option></select>
          </Field>
          <Field label={t('Roles', 'الأدوار')} req><RolePicker roles={roles} value={sel} onChange={setSel} /></Field>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<><button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button><button type="submit" form="stInv" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}>{t('Send invitation', 'ابعت الدعوة')}</button></>}
    />
  );
}

function StaffDrawer({ s, roles, onClose, onChanged }: { s: ApiStaff; roles: ApiRole[]; onClose: () => void; onChanged: () => void }) {
  const { t } = useI18n();
  const { fmt, toastMsg, confirm } = useAdmin();
  const { meId } = useStaff();
  const roleName = useRoleName();
  const self = s.id === meId;
  const [sel, setSel] = useState<string[]>(s.roles);
  const [suspending, setSuspending] = useState(false);
  const actLoad = useCallback(() => staffActivity(s.id), [s.id]);
  const act = useLive<ApiAuditEntry>(actLoad);
  const dirty = [...sel].sort().join() !== [...s.roles].sort().join();
  const fail = (e: unknown, f: string) => toastMsg(apiErrText(e, f), 'alert');

  const saveRoles = () => confirm({
    title: t('Change roles?', 'تغيّر الأدوار؟'),
    body: t(`${s.name} will get: ${sel.map(roleName).join(', ')}. Applies immediately.`, `${s.name} هياخد: ${sel.map(roleName).join('، ')}. بيتطبّق فوراً.`),
    label: t('Change roles', 'غيّر الأدوار'),
    onOk: async () => {
      try { await setStaffRoles(s.id, sel); toastMsg(t('Roles updated', 'الأدوار اتغيّرت'), 'shield'); onChanged(); }
      catch (e) { fail(e, t('Could not change the roles', 'معرفناش نغيّر الأدوار')); }
    },
  });
  const activate = () => confirm({
    title: t('Restore access?', 'ترجّع الدخول؟'), body: t('They can sign in again with their roles.', 'هيقدر يدخل تاني بأدواره.'), label: t('Activate', 'فعّل'),
    onOk: async () => {
      try { await activateStaff(s.id); toastMsg(t('Access restored', 'الدخول رجع'), 'shield'); onChanged(); }
      catch (e) { fail(e, t('Could not activate', 'معرفناش نفعّل')); }
    },
  });

  return <>
    <Overlay kind="drawer" onClose={onClose} title={s.name}
      body={<>
        <div className="dw-sec"><StatusPill map={USER_API_ST} k={s.status} /></div>
        <KV rows={[
          [t('Email', 'الإيميل'), s.email],
          [t('Phone', 'التليفون'), s.phone ?? '—'],
          [t('Joined', 'انضم'), fmt.fdate(day(s.created_at))],
          [t('Last sign-in', 'آخر دخول'), s.last_login_at ? fmt.fdate(day(s.last_login_at)) : '—'],
          [t('Permissions', 'الصلاحيات'), String(s.permissions.length)],
        ]} />
        <h4 style={{ margin: '20px 0 8px' }}>{t('Roles', 'الأدوار')}</h4>
        {self
          ? <p className="muted-s">{s.roles.map(roleName).join(t(', ', '، '))} — {t('you cannot change your own roles.', 'مينفعش تغيّر أدوارك بنفسك.')}</p>
          : <>
            <RolePicker roles={roles} value={sel} onChange={setSel} />
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} disabled={!dirty || !sel.length} onClick={saveRoles}>{t('Save roles', 'احفظ الأدوار')}</button>
          </>}
        <h4 style={{ margin: '20px 0 8px' }}>{t('Recent actions', 'آخر الإجراءات')}</h4>
        <LiveState live={act}>
          {act.rows.length
            ? <ul className="muted-s" style={{ paddingInlineStart: 18 }}>{act.rows.slice(0, 20).map((a) => <li key={a.id}><code>{a.action}</code> · {fmt.fdate(day(a.created_at))} {a.created_at.slice(11, 16)}</li>)}</ul>
            : <p className="muted-s">{t('No recorded actions yet.', 'لسه مفيش إجراءات متسجّلة.')}</p>}
        </LiveState>
      </>}
      foot={self ? undefined : s.status === 'suspended'
        ? <button type="button" className="btn btn-primary" onClick={activate}>{t('Restore access', 'رجّع الدخول')}</button>
        : (s.status === 'active' || s.status === 'pending') && <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => setSuspending(true)}>{t('Suspend access', 'أوقف الدخول')}</button>}
    />
    {suspending && (
      <TextPrompt title={t('Suspend access?', 'توقف الدخول؟')} body={t('They are signed out and cannot use the console until restored.', 'هيتعمله خروج ومش هيقدر يدخل اللوحة لحد ما يترجّع.')}
        label={t('Reason', 'السبب')} required max={1000} okLabel={t('Suspend', 'أوقف')} danger onClose={() => setSuspending(false)}
        onSubmit={async (reason) => {
          try { await suspendStaff(s.id, reason); toastMsg(t('Access suspended', 'الدخول اتوقف'), 'shield'); onChanged(); return null; }
          catch (e) { return apiErrText(e, t('Could not suspend', 'معرفناش نوقف')); }
        }} />
    )}
  </>;
}

function RoleMatrix({ roles, onChanged }: { roles: ReturnType<typeof useRoles>; onChanged: () => void }) {
  const { t } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const roleName = useRoleName();
  const permLoad = useCallback(() => adminPermissions(), []);
  const perms = useLive<ApiPermission & { id: number }>(useCallback(async () => (await permLoad()).map((p, i) => ({ ...p, id: i + 1 })), [permLoad]));
  const [creating, setCreating] = useState(false);
  const cols = roles.rows.filter((r) => r.name !== 'tenant' && r.name !== 'landlord');
  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    perms.rows.forEach((p) => m.set(p.group, [...(m.get(p.group) ?? []), p.name]));
    return [...m.entries()];
  }, [perms.rows]);
  const editable = (r: ApiRole) => !r.is_system && r.permissions.every((p) => has(p));
  const fail = (e: unknown, f: string) => toastMsg(apiErrText(e, f), 'alert');

  const toggle = (r: ApiRole, p: string, on: boolean) => confirm({
    title: on ? t('Grant permission?', 'تدي صلاحية؟') : t('Remove permission?', 'تشيل الصلاحية؟'),
    body: t(`“${roleName(r.name)}” · ${p}. Applies immediately to ${r.users_count} staff and is logged.`, `«${roleName(r.name)}» · ${p}. بيتطبّق فوراً على ${r.users_count} من الفريق وبيتسجّل.`),
    label: on ? t('Grant', 'ادي') : t('Remove', 'شيل'), danger: !on,
    onOk: async () => {
      try { await updateRole(r.id, on ? [...r.permissions, p] : r.permissions.filter((x) => x !== p)); toastMsg(t('Permissions updated', 'الصلاحيات اتحدّثت'), 'shield'); void roles.reload(); onChanged(); }
      catch (e) { fail(e, t('Could not update the role', 'معرفناش نحدّث الدور')); }
    },
  });
  const remove = (r: ApiRole) => confirm({
    title: t('Delete this role?', 'تمسح الدور ده؟'), body: t('Only roles nobody holds can be deleted.', 'ينفع تمسح الدور بس لو محدش واخده.'), label: t('Delete', 'امسح'), danger: true,
    onOk: async () => {
      try { await deleteRole(r.id); toastMsg(t('Role deleted', 'الدور اتمسح'), 'shield'); void roles.reload(); }
      catch (e) { fail(e, t('Could not delete the role', 'معرفناش نمسح الدور')); }
    },
  });

  return <>
    <Section title={t('Role permissions', 'صلاحيات الأدوار')}
      sub={t('Grouped by section. System roles are read-only; you can only grant permissions you hold.', 'متقسّمة حسب القسم. أدوار النظام للقراءة بس؛ وتقدر تدي بس الصلاحيات اللي معاك.')}
      actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(true)}><Icon name="plus" size="sm" />{t('New role', 'دور جديد')}</button>}>
      <LiveState live={roles}>
        <LiveState live={perms}>
          <div className="tbl-wrap perm">
            <table className="tbl">
              <thead><tr><th>{t('Permission', 'الصلاحية')}</th>{cols.map((r) => (
                <th key={r.id}>{roleName(r.name)}<small className="muted-s" style={{ display: 'block' }}>{r.is_system ? t('system', 'نظام') : r.users_count}
                  {!r.is_system && editable(r) && r.users_count === 0 && <> · <button type="button" style={{ color: 'var(--danger)', background: 'none', border: 0, padding: 0, cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }} onClick={() => remove(r)}>{t('delete', 'امسح')}</button></>}</small></th>
              ))}</tr></thead>
              <tbody>
                {groups.map(([g, names]) => [
                  <tr className="perm-g" key={g}><td colSpan={cols.length + 1}>{g.replace(/_/g, ' ')}</td></tr>,
                  ...names.map((p) => (
                    <tr key={p}>
                      <td><code>{p}</code></td>
                      {cols.map((r) => {
                        const on = r.permissions.includes(p);
                        const can = editable(r) && has(p);
                        return <td key={r.id}><label className="pm-t"><input type="checkbox" checked={on} disabled={!can} aria-label={`${roleName(r.name)} — ${p}`} onChange={(e) => toggle(r, p, e.target.checked)} /><span /></label></td>;
                      })}
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
        </LiveState>
      </LiveState>
    </Section>
    {creating && (
      <TextPrompt title={t('New role', 'دور جديد')} body={t('Lowercase letters, digits and _ (e.g. night_support). Add permissions after creating it.', 'حروف إنجليزي صغيرة وأرقام و _ (مثلاً night_support). ضيف الصلاحيات بعد ما تعمله.')}
        label={t('Role name', 'اسم الدور')} required max={50} okLabel={t('Create', 'اعمل')} onClose={() => setCreating(false)}
        onSubmit={async (name) => {
          try { await createRole(name.trim(), []); toastMsg(t('Role created', 'الدور اتعمل'), 'shield'); void roles.reload(); return null; }
          catch (e) { return apiErrText(e, t('Could not create the role', 'معرفناش نعمل الدور')); }
        }} />
    )}
  </>;
}
