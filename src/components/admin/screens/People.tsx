'use client';

/* ==========================================================
   Users · Owners · Students (design admin/src/a-people.js + the owner / account / report
   handlers of a-main.js: reveal, ownerVerify/Reject/Suspend/Reinstate/Reopen, userStatus, resolveReport).
   ========================================================== */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type KeyboardEvent } from 'react';
import { L } from '@/lib/i18n';
import { addD, TODAY } from '@/lib/admin/dates';
import { FACULTY, HOMETOWN, PTYPE, ROLES, UNIVERSITY } from '@/lib/admin/data';
import { ACC_ST, COM_ST, OWNER_ST, PROP_ST, TKT_ST, USER_TYPE } from '@/lib/admin/labels';
import { AREA, OWNER_TYPE, RENTAL_STATUS, REQUEST_KIND, REQUEST_STATUS } from '@/lib/portal/labels';
import type { AnyUser, Owner, Student, Rental } from '@/lib/admin/types';
import { Icon, type IconName } from '@/components/Icon';
import { Avatar, PageHead, Pill, StatCard, StatusPill, Stars } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { Back, KV, MockTag, Person, Section } from '../ui';
import { DataTable, type DataTableColumn } from '../DataTable';
import { APropCell, ActionModal, NotFound, ProtectedPhone, ownerStats, reportedIds, stuRental, useDec1, useExportLog, type OwnerStats } from '../people/shared';

const G = (gap: number) => ({ ['--gap' as string]: `${gap}px` });
const onEnter = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };

/** `?tab=` preset for a DataTable (read inside Suspense). */
function useTabParam() { return useSearchParams().get('tab') ?? undefined; }

/* ---------------- users ---------------- */
type UserRow = { id: string; type: 'student' | 'owner' | 'admin'; u: AnyUser; status: string; reg: string; last: string; sub: string };

export function Users() { return <Suspense fallback={null}><UsersInner /></Suspense>; }
function UsersInner() {
  const { t, lt } = useI18n();
  const { db, fmt, p } = useAdmin();
  const router = useRouter();
  const tab = useTabParam();
  const onExport = useExportLog();
  const rep = reportedIds(db);
  const rows: UserRow[] = [
    ...db.students.map((s): UserRow => ({ id: s.id, type: 'student', u: s, status: s.status, reg: s.registeredAt, last: s.lastActive, sub: lt(UNIVERSITY[s.university]) })),
    ...db.owners.map((o): UserRow => ({ id: o.id, type: 'owner', u: o, status: o.status === 'verified' ? 'active' : o.status, reg: o.registeredAt, last: o.lastActive, sub: lt(OWNER_TYPE[o.type]) })),
    ...db.admins.map((a): UserRow => ({ id: a.id, type: 'admin', u: a, status: a.status, reg: a.since, last: a.last, sub: lt(ROLES[a.role].label) })),
  ];
  const cols: DataTableColumn<UserRow>[] = [
    { key: 'name', header: t('User', 'المستخدم'), render: (r) => <Person u={r.u} sub={r.sub} />, sortValue: (r) => lt(r.u.name) },
    { key: 'type', header: t('Type', 'النوع'), render: (r) => <span className={`ut ut-${r.type}`}>{lt(USER_TYPE[r.type])}</span>, sortValue: (r) => r.type },
    { key: 'status', header: t('Status', 'الحالة'), render: (r) => <><StatusPill map={ACC_ST} k={r.status} />{rep.has(r.id) && <> <Pill tone="danger" dot={false}>{t('Reported', 'متبلّغ')}</Pill></>}</>, sortValue: (r) => r.status },
    { key: 'reg', header: t('Registered', 'اتسجّل'), render: (r) => fmt.fdate(r.reg), sortValue: (r) => r.reg, csv: (r) => r.reg },
    { key: 'last', header: t('Last active', 'آخر نشاط'), render: (r) => <span className="muted-s">{fmt.rel(r.last)}</span>, sortValue: (r) => r.last, csv: (r) => r.last },
    { key: 'id', header: 'ID', render: (r) => <code>{r.id}</code>, sortValue: (r) => r.id },
  ];
  return (
    <>
      <PageHead title={t('Users', 'المستخدمين')} sub={t('Every account on MAKANZA in one place — students, owners and administrators.', 'كل الحسابات على مكانزا في مكان واحد — طلاب وملاك وأدمنز.')} actions={<MockTag />} />
      <DataTable id="users" rows={rows} rowKey={(r) => r.id} columns={cols} tab={tab} exportName="users" onExport={onExport} today={TODAY}
        placeholder={t('Search name, ID or last 4 digits of phone…', 'دوّر بالاسم أو الكود أو آخر ٤ أرقام…')}
        search={(r) => `${r.u.name.en} ${r.u.name.ar} ${r.id} ${'phone' in r.u ? r.u.phone : ''}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'student', label: t('Students', 'طلاب'), test: (r) => r.type === 'student' },
          { value: 'owner', label: t('Owners', 'ملاك'), test: (r) => r.type === 'owner' },
          { value: 'admin', label: t('Admins', 'أدمنز'), test: (r) => r.type === 'admin' },
          { value: 'reported', label: t('Reported', 'متبلّغ عنهم'), test: (r) => rep.has(r.id) },
        ]}
        filters={[{ key: 'status', label: t('Any status', 'أي حالة'), options: [['active', t('Active', 'نشط')], ['inactive', t('Inactive', 'غير نشط')], ['pending', t('Pending', 'مستني')], ['suspended', t('Suspended', 'موقوف')], ['rejected', t('Rejected', 'مرفوض')]], test: (r, v) => r.status === v }]}
        dateFilter={{ label: t('Registered', 'اتسجّل'), get: (r) => r.reg, max: TODAY }}
        onRowClick={(r) => router.push(p(`${r.type}s/${r.id}`))} />
    </>
  );
}

/* ---------------- owners ---------------- */
type OwnerRow = Owner & { _s: OwnerStats };

export function Owners() { return <Suspense fallback={null}><OwnersInner /></Suspense>; }
function OwnersInner() {
  const { t, lt, num, money } = useI18n();
  const { db, api, fmt, p } = useAdmin();
  const router = useRouter();
  const tab = useTabParam();
  const onExport = useExportLog();
  const dec1 = useDec1();
  const rows: OwnerRow[] = db.owners.map((o) => ({ ...o, _s: ownerStats(db, api, o) }));
  const cols: DataTableColumn<OwnerRow>[] = [
    { key: 'name', header: t('Owner', 'المالك'), render: (o) => <Person u={o} sub={lt(OWNER_TYPE[o.type])} />, sortValue: (o) => lt(o.name) },
    { key: 'status', header: t('Verification', 'التوثيق'), render: (o) => <><StatusPill map={OWNER_ST} k={o.status} />{o.status === 'pending' && o.docs !== 'complete' && <small className="muted-s" style={{ display: 'block', marginTop: 4 }}>{t('Missing ID document', 'ناقص البطاقة')}</small>}</>, sortValue: (o) => o.status },
    { key: 'props', header: t('Listings', 'الإعلانات'), render: (o) => <><b className="num">{num(o._s.ps.length)}</b> <small className="muted-s">· {num(o._s.live)} {t('live', 'نشط')}</small></>, sortValue: (o) => o._s.ps.length, csv: (o) => o._s.ps.length },
    { key: 'active', header: t('Active rentals', 'إيجارات نشطة'), render: (o) => num(o._s.active), sortValue: (o) => o._s.active },
    { key: 'rating', header: t('Rating', 'التقييم'), render: (o) => o._s.rating ? <span className="row" style={G(4)}><Icon name="star" size="xs" /><b className="num">{dec1(o._s.rating)}</b></span> : <span className="muted-s">—</span>, sortValue: (o) => o._s.rating || 0 },
    { key: 'com', header: t('Commission owed', 'عمولة مستحقة'), render: (o) => o._s.comOpen ? <b className="num" style={{ color: 'var(--rust)' }}>{money(o._s.comOpen)}</b> : <span className="muted-s">—</span>, sortValue: (o) => o._s.comOpen, csv: (o) => o._s.comOpen },
    { key: 'reg', header: t('Registered', 'اتسجّل'), render: (o) => fmt.fdate(o.registeredAt), sortValue: (o) => o.registeredAt, csv: (o) => o.registeredAt },
  ];
  const n = (f: (o: Owner) => boolean) => num(db.owners.filter(f).length);
  return (
    <>
      <PageHead title={t('Owners', 'الملاك')} sub={t('Verification, listings and performance of every property owner.', 'التوثيق والإعلانات والأداء لكل مالك.')} actions={<MockTag />} />
      <div className="stats">
        <StatCard icon="key" tone="t-cedar" value={num(db.owners.length)} label={t('All owners', 'كل الملاك')} />
        <StatCard icon="verified" tone="t-succ" value={n((o) => o.status === 'verified')} label={t('Verified', 'موثّقين')} />
        <StatCard icon="clock" tone="t-saff" value={n((o) => o.status === 'pending')} label={t('Awaiting verification', 'مستنيين توثيق')} href={p('owners?tab=pending')} />
        <StatCard icon="ban" tone="t-terra" value={n((o) => o.status === 'suspended' || o.status === 'rejected')} label={t('Suspended / rejected', 'موقوفين / مرفوضين')} />
      </div>
      <DataTable id="owners" rows={rows} rowKey={(o) => o.id} columns={cols} tab={tab} exportName="owners" onExport={onExport} today={TODAY}
        placeholder={t('Search owner name or ID…', 'دوّر باسم المالك أو الكود…')}
        search={(o) => `${o.name.en} ${o.name.ar} ${o.id} ${o.phone}`}
        tabs={[{ value: 'all', label: t('All', 'الكل'), test: () => true }, ...Object.entries(OWNER_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (o: OwnerRow) => o.status === k }))]}
        filters={[{ key: 'type', label: t('Any owner type', 'أي نوع'), options: Object.entries(OWNER_TYPE).map(([k, v]) => [k, lt(v)] as [string, string]), test: (o, v) => o.type === v }]}
        dateFilter={{ label: t('Registered', 'اتسجّل'), get: (o) => o.registeredAt, max: TODAY }}
        onRowClick={(o) => router.push(p(`owners/${o.id}`))} />
    </>
  );
}

type OwnerModal = 'verifyIncomplete' | 'reject' | 'suspend' | null;

export function OwnerDetail({ id }: { id: string }) {
  const { t, lt, num, money } = useI18n();
  const { db, api, fmt, p, canFinance, confirm, actions, toastMsg } = useAdmin();
  const router = useRouter();
  const dec1 = useDec1();
  const [modal, setModal] = useState<OwnerModal>(null);
  const o = api.own(id);
  if (!o) return <NotFound title={t('Owner not found', 'المالك مش موجود')} back={p('owners')} backLabel={t('All owners', 'كل الملاك')} />;
  const s = ownerStats(db, api, o), fin = canFinance();

  const setStatus = (status: Owner['status'], action: string, label: ReturnType<typeof L>, extra?: (ow: Owner, all: typeof db) => void) =>
    actions.mutate((d, { log }) => { const ow = d.owners.find((x) => x.id === o.id); if (!ow) return; ow.status = status; extra?.(ow, d); log(action, label, o.id); });
  const done = (msg: string, icon: IconName) => { setModal(null); toastMsg(msg, icon); };

  const verifyOk = () => { setStatus('verified', 'verify_owner', L('Verified owner', 'وثّق مالك'), (ow) => { ow.verifiedAt = TODAY; }); done(t('Owner verified', 'المالك اتوثّق'), 'verified'); };
  const verify = () => {
    if (o.docs !== 'complete') { setModal('verifyIncomplete'); return; }
    confirm({ title: t('Verify this owner?', 'توثّق المالك ده؟'), body: t(`${o.name.en} will be able to publish listings after property review.`, `${o.name.ar} هيقدر ينشر إعلانات بعد مراجعة العقار.`), label: t('Verify owner', 'وثّق'), onOk: verifyOk });
  };
  const reinstate = () => confirm({
    title: t('Reinstate owner?', 'ترجّع المالك؟'), body: t('The account becomes verified again. Suspended listings stay hidden until you reinstate them one by one.', 'الحساب هيرجع موثّق. الإعلانات الموقوفة هتفضل مخفية لحد ما ترجّعها واحد واحد.'), label: t('Reinstate', 'رجّعه'),
    onOk: () => { setStatus('verified', 'reinstate_owner', L('Reinstated owner', 'رجّع مالك')); toastMsg(t('Owner reinstated', 'المالك رجع'), 'play'); },
  });
  const reopen = () => confirm({
    title: t('Reopen application?', 'تفتح الطلب تاني؟'), body: t('It moves back to the verification queue.', 'هيرجع لقايمة التوثيق.'), label: t('Reopen', 'افتح'),
    onOk: () => { setStatus('pending', 'reopen_owner', L('Reopened owner application', 'فتح طلب مالك تاني')); toastMsg(t('Back in the queue', 'رجع للقايمة')); },
  });

  const hist: [string, string, IconName][] = [
    [o.registeredAt, t('Account created', 'الحساب اتعمل'), 'user'],
    [addD(o.registeredAt, 0), o.docs === 'complete' ? t('Ownership & ID documents uploaded', 'مستندات الملكية والبطاقة اترفعت') : t('ID document missing', 'البطاقة ناقصة'), 'upload'],
    ...(o.verifiedAt ? [[o.verifiedAt, t('Verified by Karim Adel (Property Review)', 'اتوثّق بواسطة كريم عادل (مراجعة العقارات)'), 'verified'] as [string, string, IconName]] : []),
    ...(o.status === 'rejected' ? [[addD(o.registeredAt, 3), t('Application rejected — documents unreadable', 'الطلب اترفض — المستندات مش واضحة'), 'close'] as [string, string, IconName]] : []),
    ...(o.status === 'suspended' ? [['2026-11-20', t('Suspended after repeated complaints', 'اتوقف بعد شكاوى متكررة'), 'ban'] as [string, string, IconName]] : []),
  ];
  const acts = o.status === 'pending'
    ? <>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal('reject')}><Icon name="close" size="sm" />{t('Reject', 'ارفض')}</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={verify}><Icon name="verified" size="sm" />{t('Verify owner', 'وثّق المالك')}</button>
      </>
    : o.status === 'verified'
      ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal('suspend')}><Icon name="pause" size="sm" />{t('Suspend', 'أوقف')}</button>
      : o.status === 'suspended'
        ? <button type="button" className="btn btn-outline btn-sm" onClick={reinstate}><Icon name="play" size="sm" />{t('Reinstate', 'رجّعه')}</button>
        : <button type="button" className="btn btn-outline btn-sm" onClick={reopen}><Icon name="refresh" size="sm" />{t('Reopen application', 'افتح الطلب تاني')}</button>;
  const liveN = s.live;
  const openRental = (r: Rental) => router.push(p(`rentals?open=${r.id}`));

  return (
    <>
      <Back href={p('owners')}>{t('All owners', 'كل الملاك')}</Back>
      <div className="phead">
        <div className="row" style={G(16)}>
          <Avatar initials={o.initials} size={64} i={0} />
          <div>
            <h1>{lt(o.name)}</h1>
            <div className="row wrap" style={G(8)}><StatusPill map={OWNER_ST} k={o.status} /><span className="muted-s">{lt(OWNER_TYPE[o.type])} · <code>{o.id}</code> · {t('since', 'من')} {fmt.fdate(o.registeredAt)}</span></div>
          </div>
        </div>
        <div className="row wrap" style={G(8)}>{acts}</div>
      </div>
      <div className="stats">
        <StatCard icon="building" tone="t-cedar" value={num(s.ps.length)} label={t('Listings', 'الإعلانات')} hint={t(`${num(s.live)} live`, `${num(s.live)} نشط`)} />
        <StatCard icon="home" tone="t-saff" value={num(s.active)} label={t('Active rentals', 'إيجارات نشطة')} hint={t(`${num(s.rs.length)} rental records`, `${num(s.rs.length)} عقد`)} />
        {fin
          ? <StatCard icon="wallet" tone="t-succ" value={money(s.rent)} label={t('Rent recorded by owner', 'إيجار سجّله المالك')} hint={t('Owner’s income — not MAKANZA revenue', 'دخل المالك — مش إيرادات مكانزا')} />
          : <StatCard icon="lock" tone="t-cedar" value="—" label={t('Rent recorded', 'الإيجار المتسجّل')} hint={t('Finance roles only', 'لأدوار الماليات بس')} />}
        {fin && <StatCard icon="coins" tone="t-terra" value={money(s.comCol)} label={t('Commission paid to MAKANZA', 'عمولة اتدفعت لمكانزا')} hint={s.comOpen ? t(`${money(s.comOpen)} still owed`, `لسه عليه ${money(s.comOpen)}`) : t('Nothing owed', 'مفيش مستحق')} />}
      </div>
      <div className="grid-side">
        <div className="stack" style={G(20)}>
          <Section title={t('Profile', 'الملف')}>
            <KV rows={[
              [t('Phone', 'التليفون'), <ProtectedPhone key="ph" u={o} />],
              [t('Owner type', 'النوع'), lt(OWNER_TYPE[o.type])],
              [t('Documents', 'المستندات'), o.docs === 'complete' ? <Pill tone="success">{t('Complete', 'كاملة')}</Pill> : <Pill tone="warning">{t('ID missing', 'البطاقة ناقصة')}</Pill>],
              [t('Avg. rating', 'متوسط التقييم'), s.rating ? <><Stars n={Math.round(s.rating)} /> <b className="num">{dec1(s.rating)}</b></> : '—'],
              [t('Last active', 'آخر نشاط'), fmt.rel(o.lastActive)],
            ]} />
          </Section>
          <Section title={t('Verification history', 'سجل التوثيق')}>
            <ol className="vt">
              {hist.map(([d, txt, i], k) => <li key={k}><span className="vt-ic"><Icon name={i} size="xs" /></span><b>{txt}</b><small>{fmt.fdate(d)}</small></li>)}
            </ol>
          </Section>
        </div>
        <div className="stack" style={G(20)}>
          <Section title={t('Listed properties', 'العقارات المعروضة')}>
            {s.ps.length ? (
              <div className="mini-list">
                {s.ps.map((pr) => { const oc = api.occOf(pr.id); return (
                  <Link key={pr.id} href={p(`properties/${pr.id}`)} className="ml-i">
                    <APropCell p={pr} sub={`${lt(PTYPE[pr.type])} · ${lt(AREA[pr.area])}`} />
                    <span className="ml-r"><StatusPill map={PROP_ST} k={pr.status} /><small className="muted-s">{num(oc.occ)}/{num(oc.total)} {t('beds occupied', 'سرير مشغول')}</small></span>
                  </Link>
                ); })}
              </div>
            ) : <p className="muted-s">{t('No listings yet.', 'مفيش إعلانات لسه.')}</p>}
          </Section>
          <Section title={t('Rental activity', 'نشاط الإيجارات')} sub={t('Rental records for this owner’s properties', 'عقود الإيجار على عقارات المالك')}>
            {s.rs.length ? (
              <div className="tbl-wrap">
                <table className="tbl tbl-mini">
                  <thead><tr><th>{t('Ref', 'الرقم')}</th><th>{t('Student', 'الطالب')}</th><th>{t('Period', 'المدة')}</th><th>{t('Status', 'الحالة')}</th>{fin && <th>{t('Commission', 'العمولة')}</th>}</tr></thead>
                  <tbody>
                    {s.rs.map((r) => { const c = db.commissions.find((x) => x.rentalId === r.id); return (
                      <tr key={r.id} className="clickable" tabIndex={0} onClick={() => openRental(r)} onKeyDown={onEnter(() => openRental(r))}>
                        <td><code>{r.ref}</code></td>
                        <td>{lt(api.stu(r.studentId)?.name)}</td>
                        <td className="muted-s">{fmt.fdate(r.start, { month: 'short', year: '2-digit' })} → {fmt.fdate(r.end, { month: 'short', year: '2-digit' })}</td>
                        <td><StatusPill map={RENTAL_STATUS} k={r.status} /></td>
                        {fin && <td>{c ? <StatusPill map={COM_ST} k={c.status} /> : '—'}</td>}
                      </tr>
                    ); })}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted-s">{t('No rental records yet.', 'مفيش عقود لسه.')}</p>}
          </Section>
        </div>
      </div>

      {modal === 'verifyIncomplete' && (
        <ActionModal title={t('Documents incomplete', 'المستندات ناقصة')} intro={t('This owner hasn’t uploaded an ID document. Verify anyway?', 'المالك ده ما رفعش البطاقة. توثّقه برضه؟')}
          okLabel={t('Verify anyway', 'وثّق برضه')} onOk={verifyOk} onClose={() => setModal(null)} />
      )}
      {modal === 'reject' && (
        <ActionModal title={t('Reject owner application', 'ارفض طلب المالك')} reason={{ label: t('Reason shared with the owner', 'السبب اللي هيوصل للمالك'), placeholder: t('e.g. ID photo unreadable', 'مثلاً: صورة البطاقة مش واضحة') }}
          okLabel={t('Reject', 'ارفض')} danger onClose={() => setModal(null)}
          onOk={() => { setStatus('rejected', 'reject_owner', L('Rejected owner application', 'رفض طلب مالك')); done(t('Application rejected', 'الطلب اترفض'), 'close'); }} />
      )}
      {modal === 'suspend' && (
        <ActionModal title={t('Suspend owner?', 'توقف المالك؟')} intro={t(`This hides ${liveN} live listing(s). Active rental records stay valid.`, `ده هيخفي ${num(liveN)} إعلان نشط. عقود الإيجار النشطة هتفضل سارية.`)}
          reason={{ label: t('Reason (internal)', 'السبب (داخلي)') }} okLabel={t('Suspend', 'أوقف')} danger onClose={() => setModal(null)}
          onOk={() => {
            setStatus('suspended', 'suspend_owner', L('Suspended owner', 'أوقف مالك'), (ow, d) => d.properties.filter((x) => x.ownerId === ow.id && x.status === 'published').forEach((x) => { x.status = 'suspended'; }));
            done(t('Owner suspended and listings hidden', 'المالك اتوقف والإعلانات اتخفت'), 'pause');
          }} />
      )}
    </>
  );
}

/* ---------------- students ---------------- */
type StudentRow = Student & { _r?: Rental };

export function Students() {
  const { t, lt, num } = useI18n();
  const { db, api, fmt, p } = useAdmin();
  const router = useRouter();
  const onExport = useExportLog();
  const rows: StudentRow[] = db.students.map((s) => ({ ...s, _r: stuRental(db, api, s) }));
  const housed = new Set(db.rentals.filter((r) => api.isRentalActiveOn(r, TODAY)).map((r) => r.studentId)).size;
  const soon = new Set(db.rentals.filter((r) => r.status === 'upcoming').map((r) => r.studentId)).size;
  const searching = db.students.filter((s) => !db.rentals.some((r) => r.studentId === s.id && r.status !== 'cancelled' && r.end >= TODAY)).length;
  const cols: DataTableColumn<StudentRow>[] = [
    { key: 'name', header: t('Student', 'الطالب'), render: (s) => <Person u={s} sub={`${lt(FACULTY[s.faculty])} · ${t('Y', 'س')}${num(s.year)}`} />, sortValue: (s) => lt(s.name) },
    { key: 'uni', header: t('University', 'الجامعة'), render: (s) => lt(UNIVERSITY[s.university]), sortValue: (s) => s.university, csv: (s) => lt(UNIVERSITY[s.university]) },
    { key: 'rent', header: t('Housing', 'السكن'), render: (s) => s._r ? <div className="cell-sub"><b>{lt(api.prop(s._r.propertyId)?.name)}</b><small><StatusPill map={RENTAL_STATUS} k={s._r.status} /></small></div> : <span className="muted-s">{t('No current rental', 'مفيش إيجار حالي')}</span>, sortValue: (s) => (s._r ? 1 : 0), csv: (s) => (s._r ? lt(api.prop(s._r.propertyId)?.name) : '') },
    { key: 'status', header: t('Account', 'الحساب'), render: (s) => <StatusPill map={ACC_ST} k={s.status} />, sortValue: (s) => s.status },
    { key: 'reg', header: t('Registered', 'اتسجّل'), render: (s) => fmt.fdate(s.registeredAt), sortValue: (s) => s.registeredAt, csv: (s) => s.registeredAt },
  ];
  const stOpts: [string, string][] = (['active', 'inactive', 'suspended'] as const).map((k) => [k, lt(ACC_ST[k].label)]);
  return (
    <>
      <PageHead title={t('Students', 'الطلاب')} sub={t('Student accounts, universities and housing status. Personal details are protected.', 'حسابات الطلاب والجامعات وحالة السكن. البيانات الشخصية محمية.')} actions={<MockTag />} />
      <div className="stats">
        <StatCard icon="cap" tone="t-cedar" value={num(db.students.length)} label={t('All students', 'كل الطلاب')} />
        <StatCard icon="home" tone="t-succ" value={num(housed)} label={t('Housed now', 'ساكنين دلوقتي')} />
        <StatCard icon="calendar" tone="t-saff" value={num(soon)} label={t('Moving in soon', 'هيستلموا قريب')} />
        <StatCard icon="search" tone="t-terra" value={num(searching)} label={t('Still searching', 'لسه بيدوّروا')} />
      </div>
      <DataTable id="students" rows={rows} rowKey={(s) => s.id} columns={cols} exportName="students" onExport={onExport} today={TODAY}
        placeholder={t('Search name, ID or last 4 digits…', 'دوّر بالاسم أو الكود…')}
        search={(s) => `${s.name.en} ${s.name.ar} ${s.id} ${s.phone}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          { value: 'housed', label: t('Housed', 'ساكنين'), test: (s) => !!s._r && s._r.status !== 'upcoming' },
          { value: 'upcoming', label: t('Moving in', 'هيستلموا'), test: (s) => !!s._r && s._r.status === 'upcoming' },
          { value: 'none', label: t('No rental', 'من غير إيجار'), test: (s) => !s._r },
          { value: 'suspended', label: t('Suspended', 'موقوفين'), test: (s) => s.status === 'suspended' },
        ]}
        filters={[
          { key: 'uni', label: t('Any university', 'أي جامعة'), options: db.unis.filter((u) => u.status === 'active').map((u) => [u.id, lt(u.name)] as [string, string]), test: (s, v) => s.university === v },
          { key: 'year', label: t('Any year', 'أي سنة'), options: [1, 2, 3, 4, 5].map((y) => [String(y), t(`Year ${y}`, `سنة ${num(y)}`)] as [string, string]), test: (s, v) => String(s.year) === v },
          { key: 'status', label: t('Any status', 'أي حالة'), options: stOpts, test: (s, v) => s.status === v },
        ]}
        dateFilter={{ label: t('Registered', 'اتسجّل'), get: (s) => s.registeredAt, max: TODAY }}
        onRowClick={(s) => router.push(p(`students/${s.id}`))} />
    </>
  );
}

type StudentModal = 'suspend' | 'reactivate' | null;

export function StudentDetail({ id }: { id: string }) {
  const i18n = useI18n();
  const { t, lt, num } = i18n;
  const { db, api, fmt, p, confirm, actions, toastMsg } = useAdmin();
  const router = useRouter();
  const [modal, setModal] = useState<StudentModal>(null);
  const s = api.stu(id);
  if (!s) return <NotFound title={t('Student not found', 'الطالب مش موجود')} back={p('students')} backLabel={t('All students', 'كل الطلاب')} />;
  const rs = db.rentals.filter((r) => r.studentId === id).sort((a, b) => b.start.localeCompare(a.start));
  const rq = db.requests.filter((r) => r.studentId === id).sort((a, b) => b.at.localeCompare(a.at));
  const tk = db.tickets.filter((x) => x.userId === id);
  const cur = stuRental(db, api, s);
  const reps = db.reports.filter((r) => r.target === id);

  const setAccount = (v: 'active' | 'suspended') => {
    actions.mutate((d, { log }) => {
      const u = d.students.find((x) => x.id === id); if (!u) return; u.status = v;
      log(v === 'active' ? 'reactivate_user' : 'suspend_user', v === 'active' ? L('Reactivated account', 'فعّل حساب') : L('Suspended account', 'أوقف حساب'), id);
    });
    setModal(null);
    toastMsg(v === 'active' ? t('Account reactivated', 'الحساب اتفعّل') : t('Account suspended', 'الحساب اتوقف'), v === 'active' ? 'play' : 'pause');
  };
  const resolveReport = () => confirm({
    title: t('Mark report as reviewed?', 'تعلّم البلاغ إنه اتراجع؟'),
    body: t('The report will move out of the pending queue. No action is taken on the account automatically.', 'البلاغ هيخرج من قايمة الانتظار. مفيش إجراء أوتوماتيك على الحساب.'),
    label: t('Mark reviewed', 'اتراجع'),
    onOk: () => {
      actions.mutate((d, { log }) => { d.reports.filter((x) => x.target === id).forEach((x) => { x.status = 'reviewed'; }); log('review_report', L('Reviewed user report', 'راجع بلاغ'), id); });
      toastMsg(t('Report reviewed', 'البلاغ اتراجع'));
    },
  });
  const go = (path: string) => router.push(p(path));

  return (
    <>
      <Back href={p('students')}>{t('All students', 'كل الطلاب')}</Back>
      <div className="phead">
        <div className="row" style={G(16)}>
          <Avatar initials={s.initials} size={64} i={1} />
          <div>
            <h1>{lt(s.name)}</h1>
            <div className="row wrap" style={G(8)}>
              <StatusPill map={ACC_ST} k={s.status} />
              {reps.length > 0 && <Pill tone="danger">{t(`${reps.length} report(s)`, `${num(reps.length)} بلاغ`)}</Pill>}
              <span className="muted-s">{lt(UNIVERSITY[s.university])} · <code>{s.id}</code></span>
            </div>
          </div>
        </div>
        <div className="row wrap" style={G(8)}>
          {s.status === 'suspended'
            ? <button type="button" className="btn btn-outline btn-sm" onClick={() => setModal('reactivate')}><Icon name="play" size="sm" />{t('Reactivate', 'فعّل')}</button>
            : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal('suspend')}><Icon name="pause" size="sm" />{t('Suspend account', 'أوقف الحساب')}</button>}
        </div>
      </div>
      {reps.length > 0 && (
        <div className="alert-b">
          <Icon name="flag" size="sm" />
          <div>
            <b>{t('Reported by an owner', 'عليه بلاغ من مالك')}</b>
            <p>{reps.map((r, k) => <span key={r.id}>{k > 0 && <br />}{lt(r.reason)} — {lt(api.own(r.by)?.name)}, {fmt.fdate(r.at.slice(0, 10))}</span>)}</p>
          </div>
          <button type="button" className="btn btn-light btn-sm" onClick={resolveReport}>{t('Mark reviewed', 'اتراجع')}</button>
        </div>
      )}
      <div className="grid-side">
        <div className="stack" style={G(20)}>
          <Section title={t('Profile', 'الملف')} sub={t('Visible to Founder, Operations and Support roles', 'ظاهر للمؤسس والعمليات والدعم')}>
            <KV rows={[
              [t('University', 'الجامعة'), lt(UNIVERSITY[s.university])],
              [t('Faculty', 'الكلية'), lt(FACULTY[s.faculty])],
              [t('Year', 'السنة'), num(s.year)],
              [t('Hometown', 'البلد'), lt(HOMETOWN[s.hometown])],
              [t('Phone', 'التليفون'), <ProtectedPhone key="ph" u={s} />],
              [t('Registered', 'اتسجّل'), fmt.fdate(s.registeredAt)],
              [t('Last active', 'آخر نشاط'), fmt.rel(s.lastActive)],
            ]} />
          </Section>
          <Section title={t('Current rental', 'الإيجار الحالي')}>
            {cur ? (
              <Link className="cur-r" href={p(`rentals?open=${cur.id}`)}>
                <APropCell p={api.prop(cur.propertyId)} sub={api.unitText(i18n, cur)} />
                <div className="row between" style={{ marginTop: 12 }}><StatusPill map={RENTAL_STATUS} k={cur.status} /><span className="muted-s">{fmt.fdate(cur.start)} → {fmt.fdate(cur.end)}</span></div>
              </Link>
            ) : <p className="muted-s">{t('No active or upcoming rental record.', 'مفيش عقد نشط أو قادم.')}</p>}
          </Section>
        </div>
        <div className="stack" style={G(20)}>
          <Section title={t('Rental history', 'سجل الإيجارات')}>
            {rs.length ? (
              <div className="mini-list">
                {rs.map((r) => (
                  <button key={r.id} type="button" className="ml-i" onClick={() => go(`rentals?open=${r.id}`)}>
                    <APropCell p={api.prop(r.propertyId)} sub={`${r.ref} · ${fmt.fdate(r.start, { month: 'short', year: 'numeric' })} → ${fmt.fdate(r.end, { month: 'short', year: 'numeric' })}`} />
                    <span className="ml-r"><StatusPill map={RENTAL_STATUS} k={r.status} /></span>
                  </button>
                ))}
              </div>
            ) : <p className="muted-s">{t('No rentals yet.', 'مفيش إيجارات لسه.')}</p>}
          </Section>
          <Section title={t('Requests & bookings', 'الطلبات والحجوزات')} sub={t('Requests are not rentals', 'الطلبات مش إيجارات')}>
            {rq.length ? (
              <div className="mini-list">
                {rq.map((r) => (
                  <button key={r.id} type="button" className="ml-i" onClick={() => go(`requests?open=${r.id}`)}>
                    <span className="cell-sub"><b>{lt(api.prop(r.propertyId)?.name)}</b><small>{lt(REQUEST_KIND[r.kind])} · {fmt.fdate(r.at.slice(0, 10))}</small></span>
                    <span className="ml-r"><StatusPill map={REQUEST_STATUS} k={r.status} /></span>
                  </button>
                ))}
              </div>
            ) : <p className="muted-s">{t('No requests.', 'مفيش طلبات.')}</p>}
          </Section>
          <Section title={t('Support & complaints', 'الدعم والشكاوى')}>
            {tk.length ? (
              <div className="mini-list">
                {tk.map((x) => (
                  <button key={x.id} type="button" className="ml-i" onClick={() => go(`complaints?open=${x.id}`)}>
                    <span className="cell-sub"><b>{lt(x.subject)}</b><small>{x.ref} · {fmt.fdate(x.at.slice(0, 10))}</small></span>
                    <span className="ml-r"><StatusPill map={TKT_ST} k={x.status} /></span>
                  </button>
                ))}
              </div>
            ) : <p className="muted-s">{t('No tickets.', 'مفيش تذاكر.')}</p>}
          </Section>
        </div>
      </div>

      {modal === 'suspend' && (
        <ActionModal title={t('Suspend this account?', 'توقف الحساب ده؟')}
          intro={t(`${s.name.en} won’t be able to sign in or send requests. Existing rental records are kept.`, `${s.name.ar} مش هيقدر يدخل أو يبعت طلبات. عقود الإيجار الموجودة هتفضل.`)}
          reason={{ label: t('Reason (internal)', 'السبب (داخلي)') }} okLabel={t('Suspend', 'أوقف')} danger
          onOk={() => setAccount('suspended')} onClose={() => setModal(null)} />
      )}
      {modal === 'reactivate' && (
        <ActionModal title={t('Reactivate this account?', 'تفعّل الحساب ده؟')}
          intro={t(`${s.name.en} will be able to sign in again.`, `${s.name.ar} هيقدر يدخل تاني.`)}
          okLabel={t('Reactivate', 'فعّل')} onOk={() => setAccount('active')} onClose={() => setModal(null)} />
      )}
    </>
  );
}
