'use client';

/* Locations & universities (design a-system.js ROUTES.locations + ACT addHood/hoodOk/addArea/uniToggle). */
import Link from 'next/link';
import { useState } from 'react';
import { L } from '@/lib/i18n';
import { TODAY } from '@/lib/admin/dates';
import { isRentalActiveOn } from '@/lib/admin/api';
import type { AreaRef } from '@/lib/admin/types';
import { Icon } from '@/components/Icon';
import { Field, Overlay, PageHead, Pill } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { MockTag, Seg } from '../ui';
import { ModalFoot, hasErrs, type Errs } from './shared';

export function LocationsScreen() {
  const i18n = useI18n();
  const { t, lt, num } = i18n;
  const { db, api, actions, p, confirm, toastMsg } = useAdmin();
  const [tab, setTab] = useState<'areas' | 'unis'>('areas');
  const [hoodFor, setHoodFor] = useState<AreaRef | null>(null);

  const areaRow = (a: AreaRef) => {
    const ps = db.properties.filter((x) => x.area === a.id);
    return {
      props: ps.length,
      live: ps.filter((x) => x.status === 'published').length,
      students: new Set(db.rentals.filter((r) => isRentalActiveOn(r, TODAY) && api.prop(r.propertyId)?.area === a.id).map((r) => r.studentId)).size,
    };
  };

  const uniToggle = (id: string) => {
    const u = db.unis.find((x) => x.id === id);
    if (!u) return;
    const on = u.status === 'active', n = db.students.filter((s) => s.university === u.id).length;
    confirm({
      title: on ? t('Pause this university?', 'توقف الجامعة دي؟') : t('Activate this university?', 'تفعّل الجامعة دي؟'),
      body: on ? t(`It disappears from search filters. ${n} existing students keep their accounts.`, `هتختفي من فلاتر البحث. ${num(n)} طالب موجود هيفضلوا بحساباتهم.`) : t('Students will be able to pick it at sign-up and in search.', 'الطلاب هيقدروا يختاروها في التسجيل والبحث.'),
      label: on ? t('Pause', 'وقّف') : t('Activate', 'فعّل'),
      danger: on,
      onOk: () => {
        actions.mutate((d, { log }) => {
          const x = d.unis.find((y) => y.id === id);
          if (x) x.status = on ? 'planned' : 'active';
          log('update_location', L('Updated university status', 'غيّر حالة جامعة'), u.short);
        });
        toastMsg(on ? t('University paused', 'الجامعة اتوقفت') : t('University activated', 'الجامعة اتفعّلت'));
      },
    });
  };

  const body = tab === 'areas' ? (
    <>
      <div className="loc-grid">
        {db.cities.map((c) => (
          <section className="c" key={c.id}>
            <div className="c-h"><div><h2>{lt(c.name)}</h2><p>{t('City', 'مدينة')} · <Pill tone="success">{t('Active', 'نشطة')}</Pill></p></div></div>
            <div className="c-b">
              {db.areas.filter((a) => a.city === c.id).map((a) => {
                const r = areaRow(a);
                return (
                  <div className="loc-a" key={a.id}>
                    <div className="row between">
                      <b>{lt(a.name)}</b>
                      <span className="row" style={{ ['--gap' as string]: '6px' }}>
                        <Link className="chip-l" href={p(`properties?area=${a.id}`)}><Icon name="building" size="xs" />{num(r.live)}/{num(r.props)} {t('live', 'نشط')}</Link>
                        <span className="chip-l"><Icon name="cap" size="xs" />{num(r.students)} {t('housed', 'ساكن')}</span>
                      </span>
                    </div>
                    <div className="chips-s" style={{ marginTop: 8 }}>
                      {a.hoods.map((h, i) => <span key={i}>{lt(h)}</span>)}
                      <button type="button" className="chip-add" onClick={() => setHoodFor(a)}><Icon name="plus" size="xs" />{t('Neighborhood', 'حي')}</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 14 }}
        onClick={() => toastMsg(t('New areas need map coordinates from the backend — proposed for the next phase.', 'المناطق الجديدة محتاجة إحداثيات من السيرفر — مقترحة للمرحلة الجاية.'), 'info')}>
        <Icon name="plus" size="sm" />{t('Add area', 'ضيف منطقة')}
      </button>
    </>
  ) : (
    <>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>{t('University', 'الجامعة')}</th><th>{t('Campus', 'الحرم')}</th><th>{t('Students', 'الطلاب')}</th><th>{t('Nearby properties', 'عقارات قريبة')}</th><th>{t('Status', 'الحالة')}</th><th /></tr></thead>
          <tbody>
            {db.unis.map((u) => (
              <tr key={u.id}>
                <td><div className="cell-sub"><b>{lt(u.name)}</b><small>{u.short}</small></div></td>
                <td className="muted-s">{lt(u.campus)}</td>
                <td className="num">{num(db.students.filter((s) => s.university === u.id).length)}</td>
                <td className="num">{num(db.properties.filter((x) => x.university === u.id).length)}</td>
                <td>{u.status === 'active' ? <Pill tone="success">{t('Supported', 'مدعومة')}</Pill> : <Pill tone="info">{t('Planned', 'مخطط لها')}</Pill>}</td>
                <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => uniToggle(u.id)}>{u.status === 'active' ? t('Pause', 'وقّف') : t('Activate', 'فعّل')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted-s" style={{ marginTop: 10 }}>{t('Beni Suef National University is listed as planned — no students or properties are linked to it yet.', 'جامعة بني سويف الأهلية متسجّلة كمخطط لها — مفيش طلاب أو عقارات مرتبطين بيها لسه.')}</p>
    </>
  );

  return (
    <>
      <PageHead title={t('Locations & universities', 'المناطق والجامعات')} sub={t('Where MAKANZA operates. Changes affect search filters on the public site.', 'الأماكن اللي مكانزا شغالة فيها. التعديلات بتأثر على فلاتر البحث في الموقع.')} actions={<MockTag />} />
      <Seg value={tab} onChange={setTab} label={t('Locations & universities', 'المناطق والجامعات')}
        items={[['areas', t('Cities, areas & neighborhoods', 'المدن والمناطق والأحياء')], ['unis', t('Universities & campuses', 'الجامعات والأحرام')]]} />
      <div style={{ marginTop: 16 }}>{body}</div>
      {hoodFor && <HoodModal area={hoodFor} onClose={() => setHoodFor(null)} />}
    </>
  );
}

function HoodModal({ area, onClose }: { area: AreaRef; onClose: () => void }) {
  const { t, lt } = useI18n();
  const { actions, toastMsg } = useAdmin();
  const [en, setEn] = useState('');
  const [ar, setAr] = useState('');
  const [er, setEr] = useState<Errs>({});
  const ok = () => {
    const e: Errs = { en: en.trim().length < 2 ? t('Required', 'مطلوب') : undefined, ar: ar.trim().length < 2 ? t('Required', 'مطلوب') : undefined };
    setEr(e);
    if (hasErrs(e)) return;
    actions.mutate((d, { log }) => {
      d.areas.find((x) => x.id === area.id)?.hoods.push(L(en.trim(), ar.trim()));
      log('add_location', L('Added neighborhood', 'ضاف حي'), en.trim());
    });
    onClose();
    toastMsg(t('Neighborhood added', 'الحي اتضاف'));
  };
  return (
    <Overlay size="sm" title={t('Add neighborhood to ', 'ضيف حي لـ') + lt(area.name)} onClose={onClose}
      body={
        <form onSubmit={(e) => { e.preventDefault(); ok(); }} noValidate>
          <Field label={t('Name (English)', 'الاسم (إنجليزي)')} htmlFor="hood-en" req error={er.en}><input id="hood-en" className="input" value={en} onChange={(e) => setEn(e.target.value)} /></Field>
          <Field label={t('Name (Arabic)', 'الاسم (عربي)')} htmlFor="hood-ar" req error={er.ar}><input id="hood-ar" className="input" dir="rtl" value={ar} onChange={(e) => setAr(e.target.value)} /></Field>
        </form>
      }
      foot={<ModalFoot onCancel={onClose} onOk={ok} label={t('Add', 'ضيف')} />} />
  );
}
