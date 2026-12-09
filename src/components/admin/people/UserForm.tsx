'use client';

/* Invite / edit form for students and owners (roadmap 7.2-B, Stage D).
   Invite → POST /admin/users (`users.create`): the account is `pending` until the person sets a password
   from the emailed link. Edit → PATCH /admin/users/{id} (`users.update`): name, phone, language, role.
   Email cannot be changed here (not part of the API contract). */
import { useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';
import { inviteUser, updateUser, type ApiAdminUser } from '@/lib/api/admin';
import { Overlay } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';

type Role = 'tenant' | 'landlord';
type Lang = 'en' | 'ar';

export function UserForm({ user, role, onClose, onSaved }: {
  /** Edit this account; omit to invite a new one. */
  user?: ApiAdminUser;
  /** Fixed role on the Owners / Students pages. */
  role?: Role;
  onClose: () => void;
  onSaved: (u: ApiAdminUser) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [locale, setLocale] = useState<Lang>((user?.locale as Lang) ?? 'ar');
  const [r, setR] = useState<Role>(user?.role ?? role ?? 'tenant');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const canSeePhone = !user || 'phone' in user;


  const save = async () => {
    const local: Record<string, string> = {};
    if (!name.trim()) local.name = t('Enter the name.', 'اكتب الاسم.');
    if (!user && !/^\S+@\S+\.\S+$/.test(email.trim())) local.email = t('Enter a valid email.', 'اكتب إيميل صحيح.');
    setErrs(local); setFormErr(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const saved = user
        ? await updateUser(user.id, {
          name: name.trim(), locale,
          ...(canSeePhone ? { phone: phone.trim() || null } : {}),
          ...(r !== user.role ? { role: r } : {}),
        })
        : await inviteUser({ name: name.trim(), email: email.trim(), role: r, phone: phone.trim() || null, locale });
      onSaved(saved);
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'user_has_active_obligations') {
        const list = obligationText(t, e.errors.obligations);
        setFormErr(t(`The role cannot change while the account has: ${list}.`, `مينفعش نغيّر الدور والحساب عليه: ${list}.`));
      } else if (e instanceof ApiError && e.status === 422 && Object.keys(e.errors).length) {
        setErrs(Object.fromEntries(Object.entries(e.errors).map(([k, v]) => [k, v[0]])));
      } else {
        setFormErr(e instanceof ApiError ? `${e.message} (${e.code})` : t('Could not save. Try again.', 'معرفناش نحفظ. حاول تاني.'));
      }
    } finally { setBusy(false); }
  };

  const field = (id: string, label: string, input: ReactNode, hint?: string) => (
    <div className="field">
      <label className="label" htmlFor={`uf-${id}`}>{label}</label>
      {input}
      {hint && <small className="muted-s">{hint}</small>}
      {errs[id] && <small role="alert" style={{ color: 'var(--danger)' }}>{errs[id]}</small>}
    </div>
  );

  return (
    <Overlay size="sm" onClose={onClose}
      title={user ? t('Edit account', 'تعديل الحساب') : r === 'landlord' ? t('Add an owner', 'إضافة مالك') : t('Add a student', 'إضافة طالب')}
      sub={user ? user.email : t('The person gets an email to choose a password. The account stays pending until then.', 'الشخص هيوصله إيميل يختار فيه كلمة سر. الحساب هيفضل مستني لحد كده.')}
      body={<>
        {field('name', t('Full name *', 'الاسم بالكامل *'), <input id="uf-name" className="input" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} />)}
        {!user && field('email', t('Email *', 'الإيميل *'), <input id="uf-email" type="email" className="input" value={email} maxLength={190} onChange={(e) => setEmail(e.target.value)} />)}
        {canSeePhone
          ? field('phone', t('Phone', 'التليفون'), <input id="uf-phone" type="tel" className="input" value={phone} maxLength={32} onChange={(e) => setPhone(e.target.value)} />)
          : <p className="muted-s">{t('Phone is hidden for your role, so it is not changed here.', 'التليفون مخفي لدورك، فمش هيتغيّر من هنا.')}</p>}
        {field('locale', t('Email language', 'لغة الإيميلات'), (
          <select id="uf-locale" className="select" value={locale} onChange={(e) => setLocale(e.target.value as Lang)}>
            <option value="ar">العربية</option><option value="en">English</option>
          </select>
        ))}
        {(user || !role) && field('role', t('Account type', 'نوع الحساب'), (
          <select id="uf-role" className="select" value={r} onChange={(e) => setR(e.target.value as Role)}>
            <option value="tenant">{t('Student', 'طالب')}</option><option value="landlord">{t('Owner', 'مالك')}</option>
          </select>
        ), user ? t('Only possible when the account has no open bookings, rentals, disputes, commissions due or (for owners) live properties.', 'ينفع بس لو الحساب مالوش حجوزات أو إيجارات أو نزاعات مفتوحة أو عمولات مستحقة أو (للملاك) عقارات شغالة.') : undefined)}
        {formErr && <p role="alert" style={{ color: 'var(--danger)' }}>{formErr}</p>}
      </>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>{busy ? t('Saving…', 'جاري الحفظ…') : user ? t('Save', 'احفظ') : t('Send invitation', 'ابعت الدعوة')}</button>
      </>}
    />
  );
}

/** Readable list of the `errors.obligations` keys of a 409 `user_has_active_obligations`. */
export function obligationText(t: (en: string, ar: string) => string, keys: string[] | undefined): string {
  const names: Record<string, string> = {
    bookings: t('open bookings', 'حجوزات مفتوحة'),
    rentals: t('upcoming or active rentals', 'إيجارات قادمة أو نشطة'),
    disputes: t('open disputes', 'نزاعات مفتوحة'),
    commissions: t('commissions due', 'عمولات مستحقة'),
    properties: t('properties that are not archived', 'عقارات مش مؤرشفة'),
  };
  return (keys ?? []).map((k) => names[k] ?? k).join(t(', ', '، '));
}
