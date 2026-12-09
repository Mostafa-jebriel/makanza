'use client';

/* Admins & permissions (design ROUTES.admins + ACT adminOpen/adminRole/adminSuspend/adminInvite/inviteOk
   and the data-perm change listener). Founder / Super Admin always has every permission. */
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { L } from '@/lib/i18n';
import { ROLES, SECTIONS } from '@/lib/admin/data';
import { TODAY } from '@/lib/admin/dates';
import { canWith, uid } from '@/lib/admin/api';
import { ACC_ST } from '@/lib/admin/labels';
import type { Admin, AdminRole, AdminSection } from '@/lib/admin/types';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, Pill, StatusPill, useFakeLoad } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, MockTag, Person, Section } from '../ui';
import { ModalFoot, hasErrs, useSectionGroups, useSectionTitle, type Errs } from './shared';

const ASSIGNABLE = (Object.keys(ROLES) as AdminRole[]).filter((r) => r !== 'founder');

export function AdminsScreen({ openId }: { openId?: string }) {
  return <Suspense fallback={null}><AdminsInner openId={openId} /></Suspense>;
}

function AdminsInner({ openId }: { openId?: string }) {
  const { t, lt } = useI18n();
  const { db, ui, me, fmt, p, actions, confirm, toastMsg } = useAdmin();
  const router = useRouter();
  const sp = useSearchParams();
  const title = useSectionTitle();
  const groups = useSectionGroups();
  const founder = ui.role === 'founder';
  const [openAdm, setOpenAdm] = useState<string | null>(openId ?? null);
  const [inviting, setInviting] = useState(false);

  useEffect(() => { if (sp.get('invite') === '1') setInviting(true); }, [sp]);
  useEffect(() => { setOpenAdm(openId ?? null); }, [openId]);

  const closeInvite = () => { setInviting(false); if (sp.get('invite')) router.replace(p('admins'), { scroll: false }); };
  const dismissAdmin = () => { setOpenAdm(null); if (openId) router.replace(p('admins'), { scroll: false }); };

  const togglePerm = (r: AdminRole, k: AdminSection, on: boolean) => confirm({
    title: on ? t('Grant access?', 'تدي صلاحية؟') : t('Remove access?', 'تشيل الصلاحية؟'),
    body: t(`${lt(ROLES[r].label)} will ${on ? 'be able to' : 'no longer'} open “${title(k)}”. Applies immediately.`, `${lt(ROLES[r].label)} ${on ? 'هيقدر يفتح' : 'مش هيقدر يفتح'} «${title(k)}». بيتطبّق فوراً.`),
    label: on ? t('Grant', 'ادي') : t('Remove', 'شيل'),
    danger: !on,
    onOk: () => {
      actions.mutate((d, { log }) => {
        const cur = d.perms[r] ?? [];
        d.perms[r] = on ? [...new Set([...cur, k])] : cur.filter((x) => x !== k);
        log('update_permissions', L('Changed role permissions', 'غيّر صلاحيات دور'), `${r}:${k}`);
      });
      toastMsg(t('Permissions updated', 'الصلاحيات اتحدّثت'), 'shield');
    },
  });

  const current = openAdm ? db.admins.find((a) => a.id === openAdm) : undefined;

  return (
    <>
      <PageHead title={t('Admins & permissions', 'الأدمنز والصلاحيات')} sub={t('Who can access the console and what each role can open.', 'مين يقدر يدخل اللوحة وكل دور يفتح إيه.')}
        actions={<><MockTag />{founder && <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviting(true)}><Icon name="plus" size="sm" />{t('Invite admin', 'ضيف أدمن')}</button>}</>} />
      <DataTable<Admin>
        id="adm" rows={db.admins} rowKey={(a) => a.id} pageSize={10}
        placeholder={t('Search admins…', 'دوّر في الأدمنز…')}
        search={(a) => `${a.name.en} ${a.name.ar} ${a.role}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'active', label: t('Active', 'نشط'), test: (a) => a.status === 'active' },
          { value: 'suspended', label: t('Suspended', 'موقوف'), test: (a) => a.status === 'suspended' },
        ]}
        onRowClick={(a) => setOpenAdm(a.id)}
        columns={[
          { key: 'n', header: t('Admin', 'الأدمن'), render: (a) => <Person u={a} sub={a.id === me.id ? t('You', 'إنت') : a.id} />, sortValue: (a) => lt(a.name), csv: (a) => lt(a.name) },
          { key: 'r', header: t('Role', 'الدور'), render: (a) => <StatusPill map={ROLES} k={a.role} />, sortValue: (a) => a.role, csv: (a) => lt(ROLES[a.role].label) },
          { key: '2fa', header: t('2-step verification', 'التحقق بخطوتين'), render: (a) => (a.twofa ? <span className="rec-y"><Icon name="check" size="xs" />{t('On', 'شغال')}</span> : <span className="rec-n">{t('Off', 'مقفول')}</span>), sortValue: (a) => (a.twofa ? 1 : 0), csv: (a) => (a.twofa ? 1 : 0) },
          { key: 'l', header: t('Last activity', 'آخر نشاط'), render: (a) => fmt.rel(a.last), sortValue: (a) => a.last, csv: (a) => a.last },
          { key: 's', header: t('Status', 'الحالة'), render: (a) => <StatusPill map={ACC_ST} k={a.status} />, sortValue: (a) => a.status, csv: (a) => a.status },
        ]}
      />
      <Section title={t('Role permissions', 'صلاحيات الأدوار')}
        sub={t('Founder / Super Admin always has full access. Changes apply immediately and are logged.', 'المؤسس دايماً عنده كل الصلاحيات. التغييرات بتتطبّق فوراً وبتتسجّل.')}
        actions={founder ? undefined : <Pill tone="muted">{t('Read only', 'قراءة بس')}</Pill>}>
        <div className="tbl-wrap perm">
          <table className="tbl">
            <thead><tr><th>{t('Section', 'القسم')}</th><th>{lt(ROLES.founder.label)}</th>{ASSIGNABLE.map((r) => <th key={r}>{lt(ROLES[r].label)}</th>)}</tr></thead>
            <tbody>
              {groups.map(([g, gl, items]) => [
                <tr className="perm-g" key={g}><td colSpan={ASSIGNABLE.length + 2}>{gl}</td></tr>,
                ...items.map(([k, ic, l]) => (
                  <tr key={k}>
                    <td><span className="row" style={{ ['--gap' as string]: '8px' }}><Icon name={ic} size="sm" />{l}</span></td>
                    <td><span className="pm on" title={t('Always', 'دايماً')}><Icon name="check" size="xs" /></span></td>
                    {ASSIGNABLE.map((r) => {
                      const on = canWith(db, k, r);
                      return (
                        <td key={r}>
                          <label className="pm-t">
                            <input type="checkbox" checked={on} disabled={!founder || k === 'settings' || k === 'admins'} aria-label={`${lt(ROLES[r].label)} — ${l}`}
                              onChange={(e) => togglePerm(r, k, e.target.checked)} />
                            <span />
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
        <p className="muted-s" style={{ marginTop: 10 }}>{t('Admins & Permissions and System Settings are reserved for the Founder. Use “Preview console as role” in your profile menu to check what each role sees.', 'الأدمنز والصلاحيات وإعدادات النظام للمؤسس بس. استخدم "عاين اللوحة بدور" من قايمة ملفك عشان تشوف كل دور شايف إيه.')}</p>
      </Section>
      {current && <AdminDrawer a={current} onClose={dismissAdmin} onAction={() => setOpenAdm(null)} />}
      {inviting && <InviteModal onClose={closeInvite} />}
    </>
  );
}

function AdminDrawer({ a, onClose, onAction }: { a: Admin; onClose: () => void; onAction: () => void }) {
  const { t, lt } = useI18n();
  const { db, ui, me, fmt, actions, confirm, toastMsg } = useAdmin();
  const title = useSectionTitle();
  const [role, setRole] = useState<AdminRole>(a.role);
  const self = a.id === me.id, f = ui.role === 'founder';
  const logs = db.logs.filter((l) => l.adminId === a.id).slice(0, 5);

  const saveRole = () => {
    onAction();
    if (role === a.role) return;
    confirm({
      title: t('Change admin role?', 'تغيّر دور الأدمن؟'),
      body: t(`${lt(a.name)} will get ${lt(ROLES[role].label)} permissions immediately.`, `${lt(a.name)} هياخد صلاحيات ${lt(ROLES[role].label)} فوراً.`),
      label: t('Change role', 'غيّر'),
      onOk: () => {
        actions.mutate((d, { log }) => {
          const x = d.admins.find((y) => y.id === a.id);
          if (x) x.role = role;
          log('change_role', L('Changed admin role', 'غيّر دور أدمن'), a.id);
        });
        toastMsg(t('Role updated', 'الدور اتغيّر'), 'shield');
      },
    });
  };
  const suspend = () => {
    const off = a.status === 'active';
    onAction();
    confirm({
      title: off ? t('Suspend admin access?', 'توقف دخول الأدمن؟') : t('Restore admin access?', 'ترجّع دخول الأدمن؟'),
      body: off ? t('They’ll be signed out and can’t access the console.', 'هيتعمله خروج ومش هيقدر يدخل اللوحة.') : t('They’ll be able to sign in again with their current role.', 'هيقدر يدخل تاني بنفس الدور.'),
      label: off ? t('Suspend', 'أوقف') : t('Restore', 'رجّع'),
      danger: off,
      onOk: () => {
        actions.mutate((d, { log }) => {
          const x = d.admins.find((y) => y.id === a.id);
          if (x) x.status = off ? 'suspended' : 'active';
          log(off ? 'suspend_admin' : 'restore_admin', off ? L('Suspended admin', 'أوقف أدمن') : L('Restored admin', 'رجّع أدمن'), a.id);
        });
        toastMsg(off ? t('Access suspended', 'الدخول اتوقف') : t('Access restored', 'الدخول رجع'), 'shield');
      },
    });
  };

  return (
    <Overlay kind="drawer" title={lt(a.name)} sub={lt(ROLES[a.role].label)} onClose={onClose}
      body={
        <>
          <KV rows={[
            [t('Role', 'الدور'), <StatusPill key="r" map={ROLES} k={a.role} />],
            [t('Status', 'الحالة'), <StatusPill key="s" map={ACC_ST} k={a.status} />],
            [t('2-step verification', 'التحقق بخطوتين'), a.twofa ? t('On', 'شغال') : t('Off', 'مقفول')],
            [t('Admin since', 'أدمن من'), fmt.fdate(a.since)],
            [t('Last activity', 'آخر نشاط'), fmt.rel(a.last)],
          ]} />
          <h3 className="h-s">{t('Can open', 'يقدر يفتح')}</h3>
          <div className="chips-s">{SECTIONS.filter((s) => canWith(db, s, a.role)).map((s) => <span key={s}>{title(s)}</span>)}</div>
          {!self && f && (
            <>
              <h3 className="h-s"><label htmlFor="admRole">{t('Change role', 'غيّر الدور')}</label></h3>
              <select id="admRole" className="select" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
                {ASSIGNABLE.map((k) => <option key={k} value={k}>{lt(ROLES[k].label)}</option>)}
              </select>
            </>
          )}
          <h3 className="h-s">{t('Recent actions', 'آخر الإجراءات')}</h3>
          <div className="mini-list">
            {logs.length ? logs.map((l) => (
              <div className="ml-i" key={l.id}><span className="cell-sub"><b>{lt(l.label)}</b><small><code>{l.target}</code> · {fmt.rel(l.at)}</small></span></div>
            )) : <p className="muted-s">{t('No actions recorded.', 'مفيش إجراءات.')}</p>}
          </div>
        </>
      }
      foot={!self && f ? (
        <>
          <button type="button" className={`btn ${a.status === 'active' ? 'btn-danger' : 'btn-outline'}`} onClick={suspend}>{a.status === 'active' ? t('Suspend access', 'أوقف الدخول') : t('Restore access', 'رجّع الدخول')}</button>
          <button type="button" className="btn btn-primary" onClick={saveRole}>{t('Save role', 'احفظ الدور')}</button>
        </>
      ) : undefined} />
  );
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const { t, lt } = useI18n();
  const { actions, toastMsg } = useAdmin();
  const [loading, run] = useFakeLoad();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>(ASSIGNABLE[0]);
  const [er, setEr] = useState<Errs>({});
  const ok = () => {
    const e: Errs = {
      name: name.trim().length < 3 ? t('Enter the full name.', 'اكتب الاسم بالكامل.') : undefined,
      email: !/^\S+@\S+\.\S+$/.test(email) ? t('Enter a valid email.', 'اكتب إيميل صحيح.') : undefined,
    };
    setEr(e);
    if (hasErrs(e)) return;
    run(() => {
      const n = name.trim(), ini = n.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
      actions.mutate((d, { log }) => {
        d.admins.push({ id: uid('adm'), name: L(n, n), initials: ini, role, status: 'active', last: '2026-11-28T11:30:00', since: TODAY, twofa: false });
        log('invite_admin', L('Invited admin', 'ضاف أدمن'), email.replace(/(.).+@/, '$1•••@'));
      });
      onClose();
      toastMsg(t('Invitation recorded (demo)', 'الدعوة اتسجلت (تجريبي)'), 'send');
    });
  };
  return (
    <Overlay title={t('Invite an admin', 'ضيف أدمن')} sub={t('Demo: the invitation email isn’t actually sent.', 'تجريبي: إيميل الدعوة مش هيتبعت فعلاً.')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); ok(); }} noValidate>
          <Field label={t('Full name', 'الاسم بالكامل')} htmlFor="inv-name" req error={er.name}><input id="inv-name" className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label={t('Work email', 'إيميل الشغل')} htmlFor="inv-email" req error={er.email}><input id="inv-email" className="input" type="email" placeholder="name@makanza.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t('Role', 'الدور')} htmlFor="inv-role">
            <select id="inv-role" className="select" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              {ASSIGNABLE.map((k) => <option key={k} value={k}>{lt(ROLES[k].label)}</option>)}
            </select>
          </Field>
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={ok} loading={loading} label={t('Send invite', 'ابعت الدعوة')} />} />
  );
}
