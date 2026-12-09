'use client';

/* System settings — live (roadmap 7.7, D81). Each tab edits real registry keys:
   GET/PUT /admin/settings?group= (`settings.manage`), /admin/settings/commission (`settings.commission.manage`),
   /admin/settings/security (`settings.security.manage`); alert subscriptions GET/PUT /admin/alert-subscriptions
   (`alerts.receive`); own profile PATCH /me and PUT /me/password. Laravel validates every value (422 shows the field).
   Design fields with no backend key stay visible, disabled and marked "not available yet" (D81 #8). */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  adminSettings, alertSubscriptions, saveAlertSubscriptions, saveSettings,
  type ApiAlertSub, type ApiSetting, type SettingsScope,
} from '@/lib/api/admin';
import { updateMe, updatePassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { Icon, type IconName } from '@/components/Icon';
import { EmptyState, Field, Overlay, PageHead, Pill } from '@/components/portal/ui';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { Section } from '../ui';
import { LiveState, apiErrText, useStaff } from '../ops/live';
import { ModalFoot, SwitchRow } from './shared';

type SetTab = 'platform' | 'rules' | 'commission' | 'notif' | 'files' | 'security' | 'profile';
type Lbl = [en: string, ar: string, hintEn?: string, hintAr?: string];

const LABELS: Record<string, Lbl> = {
  'general.platform_name': ['Platform name', 'اسم المنصة'], 'general.support_email': ['Support email', 'إيميل الدعم'],
  'general.support_phone': ['Support phone', 'تليفون الدعم'], 'general.default_currency': ['Default currency (code)', 'العملة الافتراضية (كود)', 'Three letters, e.g. EGP', '٣ حروف، مثلاً EGP'],
  'general.timezone': ['Timezone', 'المنطقة الزمنية', 'e.g. Africa/Cairo', 'مثلاً Africa/Cairo'], 'general.locales': ['Supported languages', 'اللغات المدعومة'],
  'booking.expiry_days': ['Booking request expires after (days)', 'طلب الحجز بينتهي بعد (أيام)'],
  'booking.require_student_profile': ['Students need a complete profile to book', 'الطالب محتاج بروفايل كامل عشان يحجز'],
  'booking.require_verified_student': ['Students must be verified to book', 'الطالب لازم يكون موثّق عشان يحجز'],
  'booking.max_active_per_student': ['Max open requests per student', 'أقصى عدد طلبات مفتوحة للطالب', 'Empty = no limit', 'فاضي = من غير حد'],
  'rental.allowed_periods': ['Allowed rent periods', 'فترات الإيجار المسموحة', 'None ticked = all', 'لو مفيش اختيار = الكل'],
  'rental.min_duration': ['Minimum rental (periods)', 'أقل مدة إيجار (فترات)'], 'rental.max_duration': ['Maximum rental (periods)', 'أقصى مدة إيجار (فترات)'],
  'rental.overdue_grace_days': ['Grace days before rent is overdue', 'أيام سماح قبل ما الإيجار يتأخر'],
  'payment.methods': ['Payment methods', 'طرق الدفع', 'Comma-separated', 'مفصولة بفاصلة'],
  'listing.reedit_requires_review': ['Edited listings go back to review', 'الإعلان المتعدّل يرجع للمراجعة'],
  'property.reedit_requires_review': ['Edited properties go back to review', 'العقار المتعدّل يرجع للمراجعة'],
  'nearby_place.categories': ['Nearby place categories', 'أنواع الأماكن القريبة', 'Comma-separated, a-z 0-9 _', 'مفصولة بفاصلة، a-z 0-9 _'],
  'registration.requires_approval': ['New accounts need admin approval', 'الحسابات الجديدة محتاجة موافقة أدمن'],
  'student_profile.required_fields': ['Required student profile fields', 'خانات بروفايل الطالب المطلوبة'],
  'notification.enabled_channels': ['Enabled channels', 'القنوات المفعّلة', 'Comma-separated, e.g. database, email', 'مفصولة بفاصلة، مثلاً database, email'],
  'notification.quiet_hours': ['Quiet hours', 'ساعات الهدوء'], 'notification.push_enabled': ['Push notifications enabled', 'إشعارات الموبايل مفعّلة'],
  'files.contract_max_kb': ['Max contract file size (KB)', 'أقصى حجم ملف عقد (KB)'], 'files.contract_mime_types': ['Allowed contract file types', 'أنواع ملفات العقود المسموحة', 'Comma-separated MIME types', 'أنواع MIME مفصولة بفاصلة'],
  'files.exports_retention_days': ['Export files kept (days)', 'ملفات التصدير بتتحفظ (أيام)'], 'files.exports_max_rows': ['Max rows per export', 'أقصى صفوف للتصدير'],
  'retention.user_anonymize_after_days': ['Anonymize deleted accounts after (days)', 'إخفاء بيانات الحسابات الممسوحة بعد (أيام)'],
  'retention.login_history_days': ['Keep sign-in history (days)', 'احتفظ بسجل الدخول (أيام)'], 'retention.activity_days': ['Keep user activity (days)', 'احتفظ بنشاط المستخدمين (أيام)'],
  'retention.export_days': ['Keep report exports (days)', 'احتفظ بتصديرات التقارير (أيام)'],
  'maintenance.categories': ['Maintenance categories', 'أنواع الصيانة', 'Comma-separated', 'مفصولة بفاصلة'], 'support.categories': ['Support categories', 'أنواع الدعم', 'Comma-separated', 'مفصولة بفاصلة'],
  'commission.payer': ['Who pays', 'مين بيدفع'], 'commission.type': ['Commission type', 'نوع العمولة'],
  'commission.student_value': ['Student value', 'قيمة الطالب', 'Amount or percent, up to 3 decimals', 'مبلغ أو نسبة، لحد ٣ أرقام عشرية'],
  'commission.owner_value': ['Owner value', 'قيمة المالك', 'Amount or percent, up to 3 decimals', 'مبلغ أو نسبة، لحد ٣ أرقام عشرية'],
  'commission.due_trigger': ['Becomes due when', 'بتستحق لما'], 'commission.due_after_days': ['Due after (days)', 'تستحق بعد (أيام)'],
  'referral.qualify_on': ['A referral qualifies when', 'الدعوة بتتأهل لما'],
  'referral.reward_type': ['Reward type', 'نوع المكافأة', 'Empty = no reward coupon is issued', 'فاضي = مفيش كوبون مكافأة بيتصرف'],
  'referral.reward_value': ['Reward value', 'قيمة المكافأة', 'Amount or percent off the referrer’s platform fee', 'مبلغ أو نسبة من رسوم المنصة لصاحب الدعوة'],
  'referral.reward_currency': ['Reward currency', 'عملة المكافأة', 'Needed for a fixed amount (e.g. EGP)', 'مطلوبة للمبلغ الثابت (مثلاً EGP)'],
  'referral.reward_valid_days': ['Reward valid for (days)', 'المكافأة صالحة (أيام)', 'Empty = no end date', 'فاضي = من غير نهاية'],
  'security.password_min_length': ['Minimum password length', 'أقل طول للباسورد'], 'security.login_max_attempts': ['Sign-in attempts before lock-out', 'محاولات الدخول قبل القفل'],
  'security.login_decay_minutes': ['Lock-out duration (minutes)', 'مدة القفل (دقايق)'], 'security.api_rate_limit_per_minute': ['API requests per minute', 'طلبات الـ API في الدقيقة'],
};
/** Options for enum keys and for arrays limited to fixed values (from the registry rules). */
const OPTIONS: Record<string, [string, string, string][]> = {
  'commission.payer': [['student', 'Student', 'الطالب'], ['owner', 'Owner', 'المالك'], ['both', 'Both', 'الاتنين']],
  'commission.type': [['fixed', 'Fixed amount', 'مبلغ ثابت'], ['percent', 'Percent of rent', 'نسبة من الإيجار']],
  'commission.due_trigger': [['rental_created', 'Rental created', 'الإيجار اتعمل'], ['rental_started', 'Rental started', 'الإيجار بدأ'], ['rental_ended', 'Rental ended', 'الإيجار انتهى']],
  'referral.qualify_on': [['rental_started', 'Their first rental starts', 'أول إيجار ليه يبدأ'], ['rental_created', 'Their first rental is created', 'أول إيجار ليه يتعمل']],
  'referral.reward_type': [['percent', 'Percent off the fee', 'نسبة من الرسوم'], ['fixed', 'Fixed amount', 'مبلغ ثابت']],
  'rental.allowed_periods': [['daily', 'Daily', 'يومي'], ['weekly', 'Weekly', 'أسبوعي'], ['monthly', 'Monthly', 'شهري'], ['yearly', 'Yearly', 'سنوي']],
  'general.locales': [['en', 'English', 'الإنجليزي'], ['ar', 'Arabic', 'العربي']],
  'student_profile.required_fields': [['university_id', 'University', 'الجامعة'], ['faculty_id', 'Faculty', 'الكلية'], ['student_number', 'Student number', 'رقم الطالب'], ['year_of_study', 'Year of study', 'السنة الدراسية']],
};

/** Disabled design field with no backend key (D81 #8). */
function NotYet({ label }: { label: string }) {
  const { t } = useI18n();
  return (
    <Field label={<>{label} <Pill tone="muted">{t('Not available yet', 'مش متاح لسه')}</Pill></>}>
      <input className="input" disabled value="" placeholder={t('Needs backend support', 'محتاج دعم من السيرفر')} />
    </Field>
  );
}

type Draft = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function SettingInput({ s, value, onChange }: { s: ApiSetting; value: unknown; onChange: (v: unknown) => void }) {
  const { t, lang } = useI18n();
  const ar = lang === 'ar';
  const [en, arL, hEn, hAr] = LABELS[s.key] ?? [s.key, s.key];
  const label = ar ? arL : en, hint = hEn ? (ar ? hAr : hEn) : undefined;
  const id = `set-${s.key.replace(/\W/g, '-')}`;
  const opts = OPTIONS[s.key];
  if (s.type === 'boolean') return <SwitchRow on={!!value} label={label} hint={hint} onChange={onChange} />;
  if (s.type === 'enum' && opts) {
    return <Field label={label} htmlFor={id} hint={hint}>
      <select id={id} className="input" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{t('Not set', 'مش متحدد')}</option>
        {opts.map(([v, oe, oa]) => <option key={v} value={v}>{ar ? oa : oe}</option>)}
      </select>
    </Field>;
  }
  if (s.type === 'array' && opts) {
    const cur = Array.isArray(value) ? (value as string[]) : [];
    return <Field label={label} hint={hint}>
      <div className="chips-s">{opts.map(([v, oe, oa]) => (
        <label key={v} className="row" style={{ ['--gap' as string]: '6px' }}>
          <input type="checkbox" checked={cur.includes(v)} onChange={(e) => { const next = e.target.checked ? [...cur, v] : cur.filter((x) => x !== v); onChange(next.length ? next : null); }} />{ar ? oa : oe}
        </label>
      ))}</div>
    </Field>;
  }
  if (s.type === 'array') {
    const text = Array.isArray(value) ? (value as string[]).join(', ') : '';
    return <Field label={label} htmlFor={id} hint={hint}>
      <input id={id} className="input" defaultValue={text} onBlur={(e) => { const list = e.target.value.split(',').map((x) => x.trim()).filter(Boolean); onChange(list.length ? list : null); }} />
    </Field>;
  }
  if (s.type === 'object') {
    const q = (value as { start?: string; end?: string } | null) ?? null;
    const set = (k: 'start' | 'end', v: string) => { const next = { start: q?.start ?? '', end: q?.end ?? '', [k]: v }; onChange(next.start || next.end ? next : null); };
    return <Field label={label} hint={t('Leave both empty to turn off.', 'سيب الاتنين فاضيين عشان تقفلها.')}>
      <div className="row" style={{ ['--gap' as string]: '8px' }}>
        <input className="input" type="time" aria-label={t('From', 'من')} value={q?.start ?? ''} onChange={(e) => set('start', e.target.value)} />
        <input className="input" type="time" aria-label={t('To', 'لحد')} value={q?.end ?? ''} onChange={(e) => set('end', e.target.value)} />
      </div>
    </Field>;
  }
  const numeric = s.type === 'integer';
  return <Field label={label} htmlFor={id} hint={hint}>
    <input id={id} className="input" type={numeric ? 'number' : 'text'} inputMode={s.type === 'decimal' ? 'decimal' : undefined} value={value == null ? '' : String(value)}
      onChange={(e) => { const v = e.target.value.trim(); onChange(v === '' ? null : numeric ? Number(v) : v); }} />
  </Field>;
}

/** Loads one or more registry groups, edits them, and saves only changed keys (one PUT per scope). */
export function GroupEditor({ scope, groups, title, sub, extra }: { scope: SettingsScope; groups?: string[]; title: string; sub?: string; extra?: ReactNode }) {
  const { t } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const [rows, setRows] = useState<ApiSetting[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = `${scope}:${(groups ?? []).join()}`;
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const lists = groups ? await Promise.all(groups.map((g) => adminSettings(scope, g))) : [await adminSettings(scope)];
      const all = lists.flat();
      setRows(all); setDraft(Object.fromEntries(all.map((s) => [s.key, s.value])));
    } catch (e) { setError(e instanceof ApiError ? e : new ApiError(0, 'network', String(e))); }
    finally { setLoading(false); }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const changed = rows.filter((s) => !same(s.value, draft[s.key]));
  const save = () => {
    if (!changed.length) { toastMsg(t('Nothing changed', 'مفيش تغيير'), 'info'); return; }
    confirm({
      title: t('Save settings?', 'تحفظ الإعدادات؟'),
      body: t(`${changed.length} setting(s) change for the whole platform. This is recorded in the audit log.`, `${changed.length} إعداد هيتغيّر للمنصة كلها. ده بيتسجّل في سجل النشاط.`),
      label: t('Save', 'احفظ'),
      onOk: async () => {
        setBusy(true); setErr(null);
        try {
          await saveSettings(scope, Object.fromEntries(changed.map((s) => [s.key, draft[s.key] ?? null])));
          toastMsg(t('Settings saved', 'الإعدادات اتحفظت'), 'gear'); await load();
        } catch (e) { setErr(apiErrText(e, t('Could not save the settings', 'معرفناش نحفظ الإعدادات'))); }
        finally { setBusy(false); }
      },
    });
  };
  const state = { loading, loaded: rows.length > 0, error, reload: () => { void load(); } };
  return (
    <Section title={title} sub={sub}>
      <LiveState live={state}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="set-list">{rows.map((s) => <SettingInput key={s.key} s={s} value={draft[s.key]} onChange={(v) => setDraft((d) => ({ ...d, [s.key]: v }))} />)}</div>
          {extra}
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
          <div className="set-foot"><button type="submit" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy || !changed.length}>{t('Save changes', 'احفظ التغييرات')}</button></div>
        </form>
      </LiveState>
    </Section>
  );
}

function AlertsEditor() {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const [rows, setRows] = useState<ApiAlertSub[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setRows(await alertSubscriptions()); } catch (e) { setError(e instanceof ApiError ? e : new ApiError(0, 'network', String(e))); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const labels: Record<string, string> = {
    property_pending_approval: t('A property is waiting for approval', 'عقار مستني موافقة'), listing_pending_review: t('A listing is waiting for review', 'إعلان مستني مراجعة'),
    payment_overdue: t('Rent payments became overdue', 'دفعات إيجار اتأخرت'), refund_requested: t('A refund was requested', 'حد طلب استرداد'),
  };
  const toggle = async (k: string, on: boolean) => {
    setRows((r) => r.map((x) => (x.key === k ? { ...x, enabled: on } : x)));
    try { setRows(await saveAlertSubscriptions({ [k]: on })); toastMsg(on ? t('Alert on', 'التنبيه اتفعّل') : t('Alert off', 'التنبيه اتقفل'), 'bell'); }
    catch (e) { toastMsg(apiErrText(e, t('Could not save', 'معرفناش نحفظ')), 'alert'); void load(); }
  };
  return (
    <Section title={t('My admin alerts', 'تنبيهاتي كأدمن')} sub={t('In-app alerts sent to you. Only affects your account.', 'تنبيهات داخل التطبيق بتوصلك إنت بس.')}>
      <LiveState live={{ loading, loaded: rows.length > 0, error, reload: () => { void load(); } }}>
        <div className="set-list">{rows.map((a) => <SwitchRow key={a.key} on={a.enabled} label={labels[a.key] ?? a.label} onChange={(on) => { void toggle(a.key, on); }} />)}</div>
      </LiveState>
    </Section>
  );
}

function ProfileTab() {
  const { t } = useI18n();
  const { refreshUser, user } = useApp();
  const { toastMsg } = useAdmin();
  const [name, setName] = useState(user ? `${user.first} ${user.last}`.trim() : '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pw, setPw] = useState(false);
  const save = async () => {
    if (name.trim().length < 2) return setErr(t('Name is required.', 'الاسم مطلوب.'));
    setBusy(true); setErr(null);
    try { await updateMe({ name: name.trim(), phone: phone.trim() || null }); await refreshUser(); toastMsg(t('Profile saved', 'الملف اتحفظ'), 'user'); }
    catch (e) { setErr(apiErrText(e, t('Could not save the profile', 'معرفناش نحفظ الملف'))); }
    finally { setBusy(false); }
  };
  return (
    <Section title={t('Admin profile', 'ملف الأدمن')}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label={t('Name', 'الاسم')} htmlFor="me-n" req><input id="me-n" className="input" maxLength={150} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t('Email', 'الإيميل')} htmlFor="me-e" hint={t('Email changes are not available.', 'تغيير الإيميل مش متاح.')}><input id="me-e" className="input" value={user?.email ?? ''} disabled /></Field>
        <Field label={t('Phone', 'التليفون')} htmlFor="me-p"><input id="me-p" className="input" maxLength={32} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <NotYet label={t('Display name (Arabic)', 'الاسم (عربي)')} />
        {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        <div className="set-foot">
          <button type="button" className="btn btn-ghost" onClick={() => setPw(true)}><Icon name="key" size="sm" />{t('Change password', 'غيّر الباسورد')}</button>
          <button type="submit" className={`btn btn-primary ${busy ? 'is-loading' : ''}`} disabled={busy}>{t('Save profile', 'احفظ الملف')}</button>
        </div>
      </form>
      {pw && <PasswordModal onClose={() => setPw(false)} />}
    </Section>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { toastMsg } = useAdmin();
  const [d, setD] = useState({ cur: '', nw: '', cf: '' });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const ok = async () => {
    if (!d.cur || !d.nw) return setErr(t('Fill in both passwords.', 'اكتب الباسوردين.'));
    if (d.nw !== d.cf) return setErr(t('Passwords don’t match.', 'الباسوردين مش زي بعض.'));
    setLoading(true); setErr(null);
    try { await updatePassword(d.cur, d.nw); toastMsg(t('Password updated', 'الباسورد اتغيّر'), 'key'); onClose(); }
    catch (e) { setErr(apiErrText(e, t('Could not change the password', 'معرفناش نغيّر الباسورد'))); }
    finally { setLoading(false); }
  };
  return (
    <Overlay size="sm" title={t('Change password', 'غيّر الباسورد')} onClose={onClose}
      body={
        <form noValidate onSubmit={(e) => { e.preventDefault(); void ok(); }}>
          <Field label={t('Current password', 'الباسورد الحالي')} htmlFor="pw-cur" req><input id="pw-cur" className="input" type="password" autoComplete="current-password" value={d.cur} onChange={(e) => setD({ ...d, cur: e.target.value })} /></Field>
          <Field label={t('New password', 'الباسورد الجديد')} htmlFor="pw-nw" req hint={t('The platform minimum length applies.', 'أقل طول للمنصة بيتطبّق.')}><input id="pw-nw" className="input" type="password" autoComplete="new-password" value={d.nw} onChange={(e) => setD({ ...d, nw: e.target.value })} /></Field>
          <Field label={t('Confirm new password', 'أكّد الباسورد الجديد')} htmlFor="pw-cf" req><input id="pw-cf" className="input" type="password" autoComplete="new-password" value={d.cf} onChange={(e) => setD({ ...d, cf: e.target.value })} /></Field>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={() => { void ok(); }} loading={loading} label={t('Update password', 'غيّر')} />} />
  );
}

export function LiveSettingsScreen() {
  const { t } = useI18n();
  const { has } = useStaff();
  const can = { general: has('settings.manage'), commission: has('settings.commission.manage'), security: has('settings.security.manage'), alerts: has('alerts.receive') };
  const tabs = ([
    ['platform', t('Platform', 'المنصة'), 'gear', can.general], ['rules', t('Bookings & rentals', 'الحجوزات والإيجارات'), 'calendar', can.general],
    ['commission', t('Commission', 'العمولة'), 'percent', can.commission], ['notif', t('Notifications', 'الإشعارات'), 'bell', can.general || can.alerts],
    ['files', t('Files & data', 'الملفات والبيانات'), 'archive', can.general], ['security', t('Security', 'الأمان'), 'shield', can.security],
    ['profile', t('My profile', 'ملفي'), 'user', true],
  ] as [SetTab, string, IconName, boolean][]).filter((x) => x[3]);
  const [tab, setTab] = useState<SetTab>(tabs[0]?.[0] ?? 'profile');
  return (
    <>
      <PageHead title={t('System settings', 'إعدادات النظام')} sub={t('Platform configuration. Every change asks for confirmation and is logged.', 'إعدادات المنصة. كل تغيير بيطلب تأكيد وبيتسجّل.')} />
      <div className="set-wrap">
        <nav className="set-nav" aria-label={t('Settings sections', 'أقسام الإعدادات')}>
          {tabs.map(([k, l, i]) => (
            <button key={k} type="button" className={tab === k ? 'is-on' : ''} aria-current={tab === k ? 'page' : 'false'} onClick={() => setTab(k)}><Icon name={i} size="sm" />{l}</button>
          ))}
        </nav>
        <div>
          {tab === 'platform' && <GroupEditor scope="general" groups={['general']} title={t('General platform settings', 'إعدادات المنصة العامة')}
            extra={<><NotYet label={t('Support hours', 'مواعيد الدعم')} /><NotYet label={t('Default language for new visitors', 'اللغة الافتراضية للزوار الجدد')} /></>} />}
          {tab === 'rules' && <GroupEditor scope="general" groups={['booking', 'rental', 'payment', 'registration', 'property', 'listing', 'student_profile']} title={t('Bookings, rentals & reviews', 'الحجوزات والإيجارات والمراجعة')} />}
          {tab === 'commission' && <GroupEditor scope="commission" title={t('Commission configuration', 'إعداد العمولة')}
            sub={t('Applies to commission records created after the change; existing records keep their amount.', 'بتتطبّق على سجلات العمولة الجديدة بس؛ والقديمة بتفضل زي ما هي.')} />}
          {tab === 'notif' && <>
            {can.alerts && <AlertsEditor />}
            {can.general && <GroupEditor scope="general" groups={['notification']} title={t('Platform notification settings', 'إعدادات إشعارات المنصة')}
              extra={<NotYet label={t('Daily digest email', 'ملخص يومي بالإيميل')} />} />}
          </>}
          {tab === 'files' && <GroupEditor scope="general" groups={['files', 'retention', 'maintenance', 'support']} title={t('Files, retention & categories', 'الملفات والاحتفاظ والأنواع')} />}
          {tab === 'security' && <GroupEditor scope="security" title={t('Security', 'الأمان')} sub={t('Changes here affect every account and are logged.', 'التغييرات هنا بتأثر على كل الحسابات وبتتسجّل.')}
            extra={<><NotYet label={t('Require 2-step verification for all admins', 'إلزام التحقق بخطوتين لكل الأدمنز')} /><NotYet label={t('Restrict console to office IP addresses', 'قصر اللوحة على عناوين IP المكتب')} /><NotYet label={t('Session timeout (hours)', 'انتهاء الجلسة (ساعات)')} /></>} />}
          {tab === 'profile' && <ProfileTab />}
          {!tabs.length && <EmptyState title={t('No settings for your role', 'مفيش إعدادات لدورك')} body={t('Ask a platform owner for a settings permission.', 'اطلب صلاحية إعدادات من مالك المنصة.')} />}
        </div>
      </div>
    </>
  );
}
