'use client';

/* System settings (design ROUTES.settings + ACT savePlat/saveCom/saveComOk/saveSec/saveMe/changePw/pwOk/setLang
   and the data-set switch listener). Sensitive changes always ask for confirmation and are logged. */
import { useState } from 'react';
import { L } from '@/lib/i18n';
import { ROLES } from '@/lib/admin/data';
import type { Settings } from '@/lib/admin/types';
import { Icon, type IconName } from '@/components/Icon';
import { Avatar, Field, Overlay, PageHead, useFakeLoad } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useLangSwitch } from '@/components/layout/Chrome';
import { useAdmin } from '../AdminPortal';
import { MockTag, PropTag, Section } from '../ui';
import { ModalFoot, SwitchRow, hasErrs, type Errs } from './shared';

type SetTab = 'platform' | 'commission' | 'notif' | 'security' | 'profile';

export function SettingsScreen() {
  const { t } = useI18n();
  const [tab, setTab] = useState<SetTab>('platform');
  const tabs: [SetTab, string, IconName][] = [
    ['platform', t('Platform', 'المنصة'), 'gear'], ['commission', t('Commission', 'العمولة'), 'percent'], ['notif', t('Notifications', 'الإشعارات'), 'bell'],
    ['security', t('Security', 'الأمان'), 'shield'], ['profile', t('My profile', 'ملفي'), 'user'],
  ];
  return (
    <>
      <PageHead title={t('System settings', 'إعدادات النظام')} sub={t('Platform configuration. Sensitive changes always ask for confirmation.', 'إعدادات المنصة. التغييرات الحساسة دايماً بتطلب تأكيد.')}
        actions={<MockTag>{t('Mock settings · not saved to the API', 'إعدادات تجريبية · مش بتتحفظ في الـ API')}</MockTag>} />
      <div className="set-wrap">
        <nav className="set-nav" aria-label={t('Settings sections', 'أقسام الإعدادات')}>
          {tabs.map(([k, l, i]) => (
            <button key={k} type="button" className={tab === k ? 'is-on' : ''} aria-current={tab === k ? 'page' : 'false'} onClick={() => setTab(k)}><Icon name={i} size="sm" />{l}</button>
          ))}
        </nav>
        <div>
          {tab === 'platform' && <PlatformTab />}
          {tab === 'commission' && <CommissionTab />}
          {tab === 'notif' && <NotifTab />}
          {tab === 'security' && <SecurityTab />}
          {tab === 'profile' && <ProfileTab />}
        </div>
      </div>
    </>
  );
}

function PlatformTab() {
  const { t, lt, lang } = useI18n();
  const { db, actions, confirm, toastMsg } = useAdmin();
  const S_ = db.settings;
  const [name, setName] = useState(S_.platformName);
  const [hours, setHours] = useState(lt(S_.supportHours));
  const [defaultLang, setDefaultLang] = useState<Settings['defaultLang']>(S_.defaultLang);
  const [er, setEr] = useState<Errs>({});
  const save = () => {
    const e: Errs = { platformName: name.trim() ? undefined : t('Required', 'مطلوب') };
    setEr(e);
    if (hasErrs(e)) return;
    confirm({
      title: t('Save platform settings?', 'تحفظ إعدادات المنصة؟'),
      body: t('These settings affect the public website for all users.', 'الإعدادات دي بتأثر على الموقع لكل المستخدمين.'),
      label: t('Save', 'احفظ'),
      onOk: () => {
        actions.mutate((d, { log }) => {
          d.settings.platformName = name.trim();
          d.settings.defaultLang = defaultLang;
          if (hours.trim()) d.settings.supportHours = { ...d.settings.supportHours, [lang]: hours.trim() };
          log('update_settings', L('Updated platform settings', 'عدّل إعدادات المنصة'), 'platform');
        });
        toastMsg(t('Platform settings saved', 'الإعدادات اتحفظت'), 'gear');
      },
    });
  };
  return (
    <Section title={t('General platform settings', 'إعدادات المنصة العامة')}>
      <form className="set-form" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
        <Field label={t('Platform name', 'اسم المنصة')} htmlFor="set-name" req error={er.platformName}><input id="set-name" className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t('Support hours', 'مواعيد الدعم')} htmlFor="set-hours"><input id="set-hours" className="input" value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
        <div className="field">
          <span className="label">{t('Supported languages', 'اللغات المدعومة')}</span>
          <div className="row wrap" style={{ ['--gap' as string]: '16px' }}>
            <label className="ck"><input type="checkbox" checked disabled /><span>العربية (RTL)</span></label>
            <label className="ck"><input type="checkbox" checked disabled /><span>English (LTR)</span></label>
          </div>
          <span className="hint">{t('Both languages are required by the brand guidelines.', 'اللغتين مطلوبين حسب دليل البراند.')}</span>
        </div>
        <Field label={t('Default language for new visitors', 'اللغة الافتراضية للزوار الجدد')} htmlFor="set-lang">
          <select id="set-lang" className="select" value={defaultLang} onChange={(e) => setDefaultLang(e.target.value as Settings['defaultLang'])}>
            <option value="ar">العربية</option><option value="en">English</option>
          </select>
        </Field>
        <Field label={t('Currency', 'العملة')} htmlFor="set-cur" hint={t('MAKANZA operates in EGP only.', 'مكانزا بتتعامل بالجنيه المصري بس.')}>
          <input id="set-cur" className="input" value={t('Egyptian pound (EGP · ج.م)', 'الجنيه المصري (EGP · ج.م)')} disabled />
        </Field>
        <div className="set-foot"><button type="submit" className="btn btn-primary">{t('Save changes', 'احفظ التغييرات')}</button></div>
      </form>
    </Section>
  );
}

function CommissionTab() {
  const { t, num } = useI18n();
  const { db, fmt, actions, toastMsg } = useAdmin();
  const cur = db.settings.commission;
  const [rate, setRate] = useState(String(Math.round(cur.rate * 100)));
  const [days, setDays] = useState(String(cur.dueDays));
  const [er, setEr] = useState<Errs>({});
  const [review, setReview] = useState<{ r: number; d: number } | null>(null);

  const submit = () => {
    const r = Number(rate), d = Number(days);
    const e: Errs = {
      rate: rate.trim() !== '' && r >= 0 && r <= 100 ? undefined : t('Enter 0–100.', 'اكتب من ٠ لـ ١٠٠.'),
      dueDays: days.trim() !== '' && d >= 1 && d <= 60 ? undefined : t('Enter 1–60 days.', 'اكتب من ١ لـ ٦٠ يوم.'),
    };
    setEr(e);
    if (hasErrs(e)) return;
    if (r / 100 === cur.rate && d === cur.dueDays) { toastMsg(t('Nothing changed', 'مفيش تغيير'), 'info'); return; }
    setReview({ r, d });
  };
  const apply = () => {
    if (!review) return;
    const { r, d } = review;
    actions.mutate((x, { log }) => {
      x.settings.commission.rate = r / 100;
      x.settings.commission.dueDays = d;
      log('update_commission', L('Changed commission settings', 'غيّر إعدادات العمولة'), `${r}% / ${d}d`);
    });
    setReview(null);
    toastMsg(t('Commission settings applied to new rentals', 'إعدادات العمولة اتطبّقت على العقود الجديدة'), 'percent');
  };

  return (
    <Section title={t('Commission configuration', 'إعداد العمولة')} actions={<PropTag />}
      sub={t('Applies only to rental records created after the change. Existing commission records keep their original amount.', 'بتتطبّق بس على العقود اللي هتتسجّل بعد التغيير. سجلات العمولة القديمة بتفضل بمبلغها.')}>
      <form className="set-form" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        <div className="rule-b sm"><Icon name="info" size="sm" /><span>{t('The commission model isn’t defined in the roadmap yet. These values drive the mock data only.', 'نموذج العمولة لسه مش متحدد في الرود ماب. القيم دي بتشغّل البيانات التجريبية بس.')}</span></div>
        <Field label={t('Model', 'النموذج')} htmlFor="com-model">
          <select id="com-model" className="select" value="first_month_pct" onChange={() => undefined}>
            <option value="first_month_pct">{t('% of first month’s rent (once per rental)', 'نسبة من إيجار أول شهر (مرة واحدة لكل عقد)')}</option>
          </select>
        </Field>
        <Field label={t('Rate (% of first month)', 'النسبة (٪ من أول شهر)')} htmlFor="com-rate" req error={er.rate}>
          <input id="com-rate" className="input" type="number" min={0} max={100} step={5} value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
        <Field label={t('Due after (days)', 'تستحق بعد (أيام)')} htmlFor="com-days" req error={er.dueDays}>
          <input id="com-days" className="input" type="number" min={1} max={60} value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
        <p className="muted-s">{t('Never charged on viewing or booking requests — only on confirmed rental records.', 'عمرها ما بتتحسب على طلبات المعاينة أو الحجز — على عقود الإيجار المؤكدة بس.')}</p>
        <div className="set-foot"><button type="submit" className="btn btn-primary">{t('Review & apply', 'راجع وطبّق')}</button></div>
      </form>
      {review && (
        <Overlay size="sm" title={t('Apply new commission settings?', 'تطبّق إعدادات العمولة الجديدة؟')} onClose={() => setReview(null)}
          body={
            <>
              <div className="cmp-diff">
                <div><small>{t('Current', 'الحالي')}</small><b>{fmt.pct(cur.rate)} · {num(cur.dueDays)} {t('days', 'يوم')}</b></div>
                <Icon name="arrowR" size="sm" />
                <div><small>{t('New', 'الجديد')}</small><b>{fmt.pct(review.r / 100)} · {num(review.d)} {t('days', 'يوم')}</b></div>
              </div>
              <p className="muted">{t('Applies to rental records created from now on. Existing commission records are not recalculated.', 'بتتطبّق على العقود الجديدة من دلوقتي. سجلات العمولة القديمة مش هتتحسب تاني.')}</p>
            </>
          }
          foot={<ModalFoot onCancel={() => setReview(null)} onOk={apply} label={t('Apply', 'طبّق')} />} />
      )}
    </Section>
  );
}

type NotifKey = keyof Settings['notif'];
function NotifTab() {
  const { t } = useI18n();
  const { db, actions, toastMsg } = useAdmin();
  const S_ = db.settings.notif;
  const set = (k: NotifKey, on: boolean) => {
    actions.mutate((d, { log }) => {
      d.settings.notif[k] = on;
      log('update_settings', L('Updated notification preferences', 'عدّل تفضيلات الإشعارات'), k);
    });
    toastMsg(on ? t('Notification on', 'الإشعار اتفعّل') : t('Notification off', 'الإشعار اتقفل'), 'bell');
  };
  const rows: [NotifKey, string, string?][] = [
    ['newProperty', t('New property submitted', 'إعلان جديد اتقدّم')],
    ['ownerVerification', t('Owner verification requests', 'طلبات توثيق الملاك')],
    ['complaintEscalated', t('Complaint escalated', 'شكوى اتصعّدت')],
    ['commissionOverdue', t('Commission overdue', 'عمولة متأخرة')],
    ['dailyDigest', t('Daily digest email', 'ملخص يومي بالإيميل'), t('Needs an email service — demo only', 'محتاج خدمة إيميل — تجريبي')],
  ];
  return (
    <Section title={t('Founder notification preferences', 'تفضيلات إشعارات المؤسس')}>
      <div className="set-list">{rows.map(([k, l, h]) => <SwitchRow key={k} on={S_[k]} label={l} hint={h} onChange={(on) => set(k, on)} />)}</div>
    </Section>
  );
}

function SecurityTab() {
  const { t, num } = useI18n();
  const { db, actions, confirm, toastMsg } = useAdmin();
  const S_ = db.settings.security;
  const [hours, setHours] = useState(S_.sessionHours);
  const no2fa = db.admins.filter((a) => !a.twofa).length;
  const setSec = (k: 'admin2fa' | 'ipAllow', on: boolean) => confirm({
    title: t('Change security setting?', 'تغيّر إعداد الأمان؟'),
    body: on ? t('This applies to every admin account.', 'ده هيتطبّق على كل حسابات الأدمن.') : t('Turning this off weakens console security.', 'قفل ده بيضعّف أمان اللوحة.'),
    label: t('Confirm', 'أكّد'),
    danger: !on,
    onOk: () => {
      actions.mutate((d, { log }) => {
        d.settings.security[k] = on;
        log('update_settings', L('Updated security settings', 'عدّل إعدادات الأمان'), k);
      });
      toastMsg(t('Security setting updated', 'إعداد الأمان اتغيّر'), 'shield');
    },
  });
  const saveSec = () => confirm({
    title: t('Change session timeout?', 'تغيّر مدة الجلسة؟'),
    body: t(`All admins will be signed out after ${hours} hours of activity.`, `كل الأدمنز هيتعملهم خروج بعد ${num(hours)} ساعة.`),
    label: t('Save', 'احفظ'),
    onOk: () => {
      actions.mutate((d, { log }) => {
        d.settings.security.sessionHours = hours;
        log('update_settings', L('Updated security settings', 'عدّل إعدادات الأمان'), 'session');
      });
      toastMsg(t('Security settings saved', 'إعدادات الأمان اتحفظت'), 'shield');
    },
  });
  return (
    <Section title={t('Security', 'الأمان')} sub={t('Changes here affect every admin and are logged.', 'التغييرات هنا بتأثر على كل الأدمنز وبتتسجّل.')}>
      <div className="set-list">
        <SwitchRow on={S_.admin2fa} onChange={(on) => setSec('admin2fa', on)} label={t('Require 2-step verification for all admins', 'إلزام التحقق بخطوتين لكل الأدمنز')}
          hint={t(`${num(no2fa)} admin(s) don’t have it on yet`, `${num(no2fa)} أدمن لسه ما شغّلوهوش`)} />
        <SwitchRow on={S_.ipAllow} onChange={(on) => setSec('ipAllow', on)} label={t('Restrict console to office IP addresses', 'قصر اللوحة على عناوين IP المكتب')}
          hint={t('Proposed — needs backend support', 'مقترح — محتاج دعم من السيرفر')} />
      </div>
      <form className="set-form" style={{ marginTop: 16 }} onSubmit={(e) => { e.preventDefault(); saveSec(); }}>
        <Field label={t('Session timeout (hours)', 'انتهاء الجلسة (ساعات)')} htmlFor="sec-hours">
          <select id="sec-hours" className="select" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {[4, 8, 12, 24].map((h) => <option key={h} value={h}>{num(h)}</option>)}
          </select>
        </Field>
        <div className="set-foot"><button type="submit" className="btn btn-primary">{t('Save', 'احفظ')}</button></div>
      </form>
    </Section>
  );
}

function ProfileTab() {
  const { t, lt, lang } = useI18n();
  const { me, actions, toastMsg } = useAdmin();
  const switchLang = useLangSwitch();
  const [en, setEn] = useState(me.name.en);
  const [ar, setAr] = useState(me.name.ar);
  const [er, setEr] = useState<Errs>({});
  const [pw, setPw] = useState(false);
  const save = () => {
    const e: Errs = { nameEn: en.trim().length < 2 ? t('Required', 'مطلوب') : undefined, nameAr: ar.trim().length < 2 ? t('Required', 'مطلوب') : undefined };
    setEr(e);
    if (hasErrs(e)) return;
    actions.mutate((d, { log }) => {
      const x = d.admins.find((y) => y.id === me.id);
      if (x) x.name = L(en.trim(), ar.trim());
      log('update_profile', L('Updated own profile', 'عدّل ملفه'), me.id);
    });
    toastMsg(t('Profile saved', 'الملف اتحفظ'), 'user');
  };
  return (
    <Section title={t('Admin profile', 'ملف الأدمن')}>
      <form className="set-form" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
        <div className="row" style={{ ['--gap' as string]: '14px', marginBottom: 16 }}>
          <Avatar initials={me.initials} size={64} i={0} />
          <div><b>{lt(me.name)}</b><small className="muted-s" style={{ display: 'block' }}>{lt(ROLES.founder.label)}</small></div>
        </div>
        <Field label={t('Display name (English)', 'الاسم (إنجليزي)')} htmlFor="me-en" req error={er.nameEn}><input id="me-en" className="input" value={en} onChange={(e) => setEn(e.target.value)} /></Field>
        <Field label={t('Display name (Arabic)', 'الاسم (عربي)')} htmlFor="me-ar" req error={er.nameAr}><input id="me-ar" className="input" dir="rtl" value={ar} onChange={(e) => setAr(e.target.value)} /></Field>
        <Field label={t('Interface language', 'لغة الواجهة')}>
          <div className="seg2" role="group" aria-label={t('Interface language', 'لغة الواجهة')}>
            {(['en', 'ar'] as const).map((l) => (
              <button key={l} type="button" className={lang === l ? 'is-on' : ''} aria-pressed={lang === l} onClick={() => { if (lang !== l) switchLang(); }}>{l === 'en' ? 'English' : 'العربية'}</button>
            ))}
          </div>
        </Field>
        <div className="set-foot">
          <button type="button" className="btn btn-ghost" onClick={() => setPw(true)}><Icon name="key" size="sm" />{t('Change password', 'غيّر الباسورد')}</button>
          <button type="submit" className="btn btn-primary">{t('Save profile', 'احفظ الملف')}</button>
        </div>
      </form>
      {pw && <PasswordModal onClose={() => setPw(false)} />}
    </Section>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { me, actions, toastMsg } = useAdmin();
  const [loading, run] = useFakeLoad();
  const [d, setD] = useState({ cur: '', nw: '', cf: '' });
  const [er, setEr] = useState<Errs>({});
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const ok = () => {
    const e: Errs = {
      cur: d.cur ? undefined : t('Required', 'مطلوب'),
      nw: d.nw.length < 10 || !/\d/.test(d.nw) ? t('Use 10+ characters including a number.', 'استخدم ١٠ حروف أو أكتر وفيهم رقم.') : undefined,
      cf: d.cf !== d.nw ? t('Passwords don’t match.', 'الباسوردين مش زي بعض.') : undefined,
    };
    setEr(e);
    if (hasErrs(e)) return;
    run(() => {
      actions.mutate((_x, { log }) => log('change_password', L('Changed password', 'غيّر الباسورد'), me.id));
      onClose();
      toastMsg(t('Password updated (demo)', 'الباسورد اتغيّر (تجريبي)'), 'key');
    });
  };
  return (
    <Overlay size="sm" title={t('Change password', 'غيّر الباسورد')} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); ok(); }} noValidate>
          <Field label={t('Current password', 'الباسورد الحالي')} htmlFor="pw-cur" req error={er.cur}><input id="pw-cur" className="input" type="password" autoComplete="current-password" value={d.cur} onChange={set('cur')} /></Field>
          <Field label={t('New password', 'الباسورد الجديد')} htmlFor="pw-nw" req error={er.nw} hint={t('10+ characters with a number', '١٠ حروف أو أكتر وفيهم رقم')}><input id="pw-nw" className="input" type="password" autoComplete="new-password" value={d.nw} onChange={set('nw')} /></Field>
          <Field label={t('Confirm new password', 'أكّد الباسورد الجديد')} htmlFor="pw-cf" req error={er.cf}><input id="pw-cf" className="input" type="password" autoComplete="new-password" value={d.cf} onChange={set('cf')} /></Field>
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={ok} loading={loading} label={t('Update password', 'غيّر')} />} />
  );
}
