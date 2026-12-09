'use client';

/* ==========================================================
   Overview — design B2 b-overview.js ("your home" hero + rent ticket + tiles).
   ========================================================== */
import Link from 'next/link';
import type { IconName } from '@/components/Icon';
import { AREA, MAINT_STATUS, REQUEST_KIND, REQUEST_STATUS, UNIVERSITY } from '@/lib/portal/labels';
import { MAINT_CAT, NOTIF_CAT, YEARS } from '@/lib/student/seed';
import { PORTAL_TODAY } from '@/lib/student/api';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { Avatar, StatusPill, propImg } from '@/components/portal/ui';
import { Countdown } from './home/shared';
import { useMessageLandlord } from './home/landlord';
import { CommissionCard } from './money/CommissionCard';
import { ReferralCard } from './money/ReferralCard';

const GAP = (g: string) => ({ ['--gap' as string]: g });

export function Overview() {
  const { t, lt, num, money, href, isAr } = useI18n();
  const { api, db, fmt, p, actions } = usePortal();
  const message = useMessageLandlord();
  const s = db.student, a = api.activeRental(), first = lt(s.name).split(' ')[0];
  const notifs = api.notifications().slice(0, 5), reqs = api.requests();

  const hello = (
    <div className="chello">
      <div>
        <span className="eyebrow">{fmt.fdate(PORTAL_TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <h1>{t('Hi', 'أهلاً يا')} <em>{first}</em>{isAr ? '' : ','}<br /><span>{a ? t('welcome home.', 'أهلاً بيك في بيتك.') : t('let’s find your next home.', 'يلا نلاقي سكنك الجاي.')}</span></h1>
      </div>
      <div className="chello-u">
        <Avatar initials={s.initials} size={54} photo={s.photo} />
        <div>
          <b>{lt(s.name)}</b>
          <small><Icon name="cap" size="xs" /> {s.profile?.universityName || lt(UNIVERSITY[s.university])}</small>
          <small>{lt(s.faculty)} · {lt(YEARS[s.year])}</small>
        </div>
      </div>
    </div>
  );

  const notifCard = (
    <section className="cb cb-notif">
      <div className="cb-h"><h3>{t('Updates', 'التحديثات')}</h3><Link href={p('notifications')} className="link">{t('All', 'الكل')}<Icon name="arrowR" size="xs" /></Link></div>
      <ol className="ctl">
        {notifs.length ? notifs.map((n) => {
          const [, ic, tone] = NOTIF_CAT[n.cat];
          return (
            <li key={n.id} className={n.read ? '' : 'unread'}>
              <Link href={p(n.link || 'notifications')} onClick={() => { if (!n.read) actions.setNotifRead(n.id); }}>
                <span className={`feed-ic ${tone}`}><Icon name={ic} /></span>
                <div><b>{lt(n.title)}</b><small>{fmt.rel(n.at)}</small></div>
              </Link>
            </li>
          );
        }) : <li className="muted-s">{t('Nothing new.', 'مفيش جديد.')}</li>}
      </ol>
    </section>
  );

  const reqCard = (
    <section className="cb">
      <div className="cb-h"><h3>{t('My requests', 'طلباتي')}</h3><Link href={p('requests')} className="link">{t('All', 'الكل')}<Icon name="arrowR" size="xs" /></Link></div>
      {reqs.length ? reqs.slice(0, 3).map((r) => {
        const rp = api.property(r.propertyId);
        return (
          <Link key={r.id} href={p('requests/' + r.id)} className="cmini">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={propImg(rp)} alt="" />
            <div><b>{lt(rp?.name)}</b><small>{lt(REQUEST_KIND[r.kind])}</small></div>
            <StatusPill map={REQUEST_STATUS} k={r.status} />
          </Link>
        );
      }) : <p className="muted-s">{t('No requests yet.', 'مفيش طلبات.')}</p>}
    </section>
  );

  if (!a) {
    const hist = api.rentals();
    return (
      <>
        {hello}
        <section className="chome chome-empty">
          <div className="chome-in">
            <span className="eyebrow">{t('Your home', 'سكنك')}</span>
            <h2>{t('No active accommodation right now', 'مفيش سكن حالي دلوقتي')}</h2>
            <p>{t('When a landlord records a signed rental for you, your home, roommates and rent will appear here.', 'لما مالك يسجّل إيجار ممضي ليك، سكنك وزمايلك وإيجارك هيظهروا هنا.')}</p>
            <div className="row wrap" style={GAP('10px')}>
              <Link href={href('/search')} className="btn btn-primary"><Icon name="search" size="sm" />{t('Find accommodation', 'دوّر على سكن')}</Link>
              {hist.length > 0 && <Link href={p('rental-history')} className="btn btn-outline-light"><Icon name="doc" size="sm" />{t('Rental history', 'سجل الإيجارات')}</Link>}
            </div>
          </div>
          <svg className="chome-roof" viewBox="0 0 120 96" aria-hidden="true">
            <path d="M10 44 60 8l50 36" fill="none" stroke="#E8A33D" strokeWidth="5" />
            <path d="M26 90V50l34 30 34-30v40" fill="none" stroke="#FBF7F1" strokeWidth="5" />
          </svg>
        </section>
        <div className="cgrid">{reqCard}{notifCard}</div>
        <ReferralCard />
      </>
    );
  }

  const prop = api.property(a.propertyId), l = api.landlord(a.ownerId), f = api.finance(a.id), rms = api.roommates();
  const maint = api.maintenance().filter((m) => m.rentalId === a.id && ['new', 'in_progress'].includes(m.status));
  const cur = f.current;
  // Next due/overdue payment from `GET /tenant/dashboard` (INT-09); null data = it failed to load (named by the LoadState banner).
  const dash = db.dashboard ?? null, nextPay = dash?.payments.next ?? null;
  const tiles: [IconName, string, string][] = [
    ['home', t('View accommodation', 'سكني'), 'accommodation'],
    ['receipt', t('Payment history', 'سجل المدفوعات'), 'payments'],
    ['wrench', t('Submit maintenance', 'بلّغ عن مشكلة'), 'maintenance/new'],
    ['inbox', t('My requests', 'طلباتي'), 'requests'],
  ];

  return (
    <>
      {hello}
      <section className="chome">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={propImg(prop)} alt="" />
        <div className="chome-in">
          <span className="eyebrow">{t('Your home', 'سكنك')}</span>
          <h2>{lt(prop?.name)}</h2>
          {prop && <p className="row" style={GAP('6px')}><Icon name="pin" size="xs" />{lt(AREA[prop.area])} · {lt(UNIVERSITY[prop.university])}</p>}
          <div className="chips">
            <span><Icon name="door" size="xs" />{lt(a.room.name)}</span>
            {a.bed && <span><Icon name="bed" size="xs" />{t('Bed', 'سرير')} {a.bed}</span>}
            <span><Icon name="calendar" size="xs" />{fmt.fdate(a.start, { day: 'numeric', month: 'short' })} → {fmt.fdate(a.end, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
          <div className="chome-row">
            {l && (
              <div className="chome-ll">
                <Avatar initials={l.initials} size={40} i={0} />
                <div><small>{t('Landlord', 'المالك')}</small><b>{lt(l.name)}</b></div>
                {a.listingId && <button type="button" className="btn btn-light btn-sm" onClick={() => message(l, a.listingId!)}><Icon name="chat" size="sm" />{t('Message', 'رسالة')}</button>}
              </div>
            )}
            <Link href={p('accommodation')} className="btn btn-primary btn-sm">{t('Open my home', 'افتح سكني')}<Icon name="arrowR" size="sm" /></Link>
          </div>
        </div>
        <div className="chome-cd"><Countdown r={a} size={92} /><small>{t('until', 'لحد')} {fmt.fdate(a.end)}</small></div>
      </section>

      <div className="cgrid">
        <section className="cb ticket">
          <div className="tk-top">
            <div className="cb-h"><h3>{t('Rent', 'الإيجار')}</h3>{nextPay?.status === 'overdue' && <span className="pill tone-danger dot">{t('Overdue', 'متأخر')}</span>}</div>
            <small>{t('Next payment due', 'الدفعة الجاية')}</small>
            <div className="tk-big num">{nextPay ? money(Number(nextPay.amount.amount)) : '—'}</div>
            <span className="tk-date"><Icon name="calendar" size="xs" /> {!dash ? t('Not loaded', 'متحمّلش') : nextPay?.due_date ? fmt.fdate(nextPay.due_date, { weekday: 'short', day: 'numeric', month: 'long' }) : t('Nothing due', 'مفيش مستحق')}</span>
            {!!dash && dash.payments.due + dash.payments.overdue > 1 && <small>{t(`${dash.payments.due + dash.payments.overdue} payments due in total`, `${num(dash.payments.due + dash.payments.overdue)} دفعات مستحقة في المجموع`)}</small>}
          </div>
          <div className="tk-perf" aria-hidden="true" />
          <div className="tk-bot">
            {f.outstanding
              ? <div className="tk-alert"><Icon name="alert" size="sm" /><span>{t(`${money(f.outstanding)} outstanding for ${cur ? fmt.periodText(cur) : ''}`, `فاضل ${money(f.outstanding)} من ${cur ? fmt.periodText(cur) : ''}`)}</span></div>
              : <div className="tk-ok"><Icon name="check" size="sm" />{t('You’re all paid up', 'كله متسدد')}</div>}
            <div className="tk-row">
              <div><small>{t('Monthly rent', 'الإيجار الشهري')}</small><b className="num">{money(a.rent)}</b></div>
              <div><small>{t('Paid so far', 'دفعت لحد دلوقتي')}</small><b className="num">{money(f.paid)}</b></div>
              <div><small>{t('Due so far', 'المستحق لحد دلوقتي')}</small><b className="num">{money(f.totalDue)}</b></div>
            </div>
            <div className="tk-bar"><i style={{ width: `${Math.min(100, (f.paid / (f.totalDue || 1)) * 100)}%` }} /></div>
            <Link href={p('payments')} className="link">{t('Payment history', 'سجل المدفوعات')}<Icon name="arrowR" size="xs" /></Link>
          </div>
        </section>

        <div className="cstack">
          <section className="cb">
            <div className="cb-h"><h3>{t('Roommates', 'زمايلي')}</h3><Link href={p('roommates')} className="link">{t('See all', 'الكل')}<Icon name="arrowR" size="xs" /></Link></div>
            <div className="rm-stack">
              {rms.map((r, i) => <Avatar key={r.id} initials={r.initials} size={46} i={i + 1} />)}
              <Avatar initials={s.initials} size={46} photo={s.photo} />
            </div>
            <p className="muted-s" style={{ marginTop: 10 }}>
              {rms.length
                ? t(`You and ${rms.map((r) => r.name.en.split(' ')[0]).join(' & ')}`, `إنت و${rms.map((r) => r.name.ar.split(' ')[0]).join(' و')}`)
                : t('Just you for now', 'إنت لوحدك دلوقتي')}
            </p>
          </section>
          <section className="cb cb-fix">
            <div className="cb-h"><h3>{t('Maintenance', 'الصيانة')}</h3><span className="num cb-n">{num(maint.length)} {t('open', 'مفتوح')}</span></div>
            {maint.length ? maint.slice(0, 2).map((m) => (
              <Link key={m.id} href={p('maintenance/' + m.id)} className="cmini">
                <span className="feed-ic t-terra"><Icon name={MAINT_CAT[m.category][1]} /></span>
                <div><b>{lt(m.title)}</b><small>{fmt.fdate(m.submittedAt, { day: 'numeric', month: 'short' })}</small></div>
                <StatusPill map={MAINT_STATUS} k={m.status} />
              </Link>
            )) : <p className="muted-s">{t('Nothing open — great!', 'مفيش حاجة مفتوحة')}</p>}
            <Link href={p('maintenance/new')} className="btn btn-primary btn-block btn-sm" style={{ marginTop: 10 }}><Icon name="plus" size="sm" />{t('Report a problem', 'بلّغ عن مشكلة')}</Link>
          </section>
        </div>
        {notifCard}
      </div>

      <CommissionCard />
      <ReferralCard />

      <div className="ctiles">
        {tiles.map(([ic, label, h]) => (
          <Link key={h} href={p(h)} className="ctile"><span><Icon name={ic} /></span><b>{label}</b><Icon name="arrowR" size="sm" /></Link>
        ))}
      </div>
      {reqCard}
    </>
  );
}
