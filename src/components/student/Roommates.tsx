'use client';

/* ==========================================================
   Roommates (design B2 p-home.js ROUTES.roommates): identification only.
   Contact details only when the roommate chose to share them. NO financial data.
   ========================================================== */
import Link from 'next/link';
import { UNIVERSITY } from '@/lib/portal/labels';
import { PORTAL_TODAY } from '@/lib/student/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { Avatar, EmptyState, PageHead, Pill } from '@/components/portal/ui';
import { NoRentalState } from './home/shared';

export function Roommates() {
  const { t, lt } = useI18n();
  const { api, db, fmt, p } = usePortal();
  const a = api.activeRental();
  const title = t('Roommates', 'زمايلي في السكن');
  if (!a) return <><PageHead title={title} /><NoRentalState title={t('No roommates to show', 'مفيش زمايل يظهروا')} body={t('Roommates appear only while you have an active rental.', 'الزمايل بيظهروا بس وإنت عندك إيجار حالي.')} /></>;

  const list = api.roommates(), prop = api.property(a.propertyId);
  return (
    <>
      <PageHead title={title} sub={prop ? t(`People currently living with you at ${prop.name.en}.`, `اللي ساكنين معاك دلوقتي في ${prop.name.ar}.`) : undefined} />
      {/* D67: no roommates backend — the list is always empty, so say so instead of "you're the only one". */}
      <div className="notice" style={{ marginBottom: 14 }}><Icon name="info" /><span><b>{t('Not available yet.', 'مش متاح لسه.')}</b> {t('The roommates list isn’t connected yet, so other residents aren’t shown here.', 'قايمة الزمايل لسه مش متوصلة، فالساكنين التانيين مش ظاهرين هنا.')}</span></div>
      <div className="rule-note"><Icon name="lock" /><span>{t('Shown for identification only. MAKANZA never shows anyone’s rent, payments, balances, contracts or rental history to other tenants — and yours aren’t shown to them either.', 'بيظهروا للتعارف بس. مكانزا مش بتعرض إيجار أو مدفوعات أو عقود أو سجل حد لباقي السكان — وبتاعتك كمان مش بتظهر ليهم.')}</span></div>
      {list.length ? (
        <div className="rmates">
          {list.map((r, i) => (
            <article key={r.id} className="c rmate">
              <Avatar initials={r.initials} size={64} i={i + 1} />
              <h3>{lt(r.name)}</h3>
              <p className="muted-s">{lt(UNIVERSITY[r.university])}<br />{lt(r.faculty)}</p>
              <div className="row wrap" style={{ ['--gap' as string]: '6px', justifyContent: 'center', margin: '12px 0' }}>
                <Pill tone="neutral" dot={false}><Icon name="door" size="xs" /> {lt(r.room)}</Pill>
                {r.bed && <Pill tone="neutral" dot={false}><Icon name="bed" size="xs" /> {t('Bed', 'سرير')} {r.bed}</Pill>}
                {r.movingIn && r.movingIn > PORTAL_TODAY && <Pill tone="info" dot={false}>{t('Moving in ', 'هتسكن ') + fmt.fdate(r.movingIn, { day: 'numeric', month: 'short' })}</Pill>}
              </div>
              <div className="rmate-c">
                {r.contact
                  ? <><Icon name="mail" size="xs" /> <span>{r.contact}</span></>
                  : <span className="muted-s"><Icon name="lock" size="xs" /> {t('Contact not shared', 'مش مشاركة بيانات التواصل')}</span>}
              </div>
            </article>
          ))}
          <article className="c rmate me">
            <Avatar initials={db.student.initials} size={64} photo={db.student.photo} />
            <h3>{t('You', 'إنت')}</h3>
            <p className="muted-s">{lt(a.room.name)}{a.bed ? ' · ' + t('Bed ', 'سرير ') + a.bed : ''}</p>
            <Link href={p('settings')} className="link" style={{ fontSize: 13.5, marginTop: 10 }}><Icon name="gear" size="xs" />{t('What roommates see', 'زمايلك بيشوفوا إيه')}</Link>
          </article>
        </div>
      ) : (
        <EmptyState title={t('Roommates are not available yet', 'الزمايل مش متاحين لسه')} body={t('This list will show the other students in your accommodation once it is connected.', 'القايمة دي هتعرض الطلبة التانيين في سكنك لما تتوصل.')} />
      )}
    </>
  );
}
