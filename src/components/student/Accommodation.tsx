'use client';

/* ==========================================================
   My Accommodation (design B2 p-home.js ROUTES.accommodation):
   gallery + lightbox, property info, facilities, house rules, location,
   your space, rental information and the landlord card.
   ========================================================== */
import Link from 'next/link';
import { useCallback, useState, type ReactNode } from 'react';
import { AREA, FACILITY, PROPERTY_TYPE, RENTAL_STATUS, ROOM_TYPE, UNIVERSITY } from '@/lib/portal/labels';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { DemoTag, PageHead, StatusPill } from '@/components/portal/ui';
import { NoRentalState, RentalProgress } from './home/shared';
import { LandlordCard } from './home/landlord';
import { PhotoLightbox } from './home/PhotoLightbox';

const GAP = (g: string) => ({ ['--gap' as string]: g });

function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return <dl className="kv">{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export function Accommodation() {
  const { t, lt, num, money } = useI18n();
  const { api, fmt, p } = usePortal();
  const [lb, setLb] = useState<number | null>(null);
  const closeLb = useCallback(() => setLb(null), []);
  const a = api.activeRental();
  const title = t('My Accommodation', 'سكني');
  if (!a) return <><PageHead title={title} /><NoRentalState /></>;

  const prop = api.property(a.propertyId), l = api.landlord(a.ownerId);
  if (!prop) return <><PageHead title={title} /><NoRentalState /></>;

  return (
    <>
      <PageHead title={title} sub={t('Everything about the place you’re renting now.', 'كل حاجة عن المكان اللي إنت ساكن فيه.')} />
      <div className="gal">
        {prop.photos.slice(0, 5).map((k, i) => (
          <button key={i} type="button" onClick={() => setLb(i)} aria-label={`${t('Open photo', 'افتح الصورة')} ${num(i + 1)}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc(k)} alt="" />
          </button>
        ))}
        <span className="gal-n"><Icon name="camera" size="xs" /> {num(prop.photos.length)}</span>
      </div>

      <div className="grid-2 acc-grid">
        <div className="stack" style={GAP('20px')}>
          <section className="c">
            <div className="c-h"><div>
              <div className="row wrap" style={{ ...GAP('8px'), marginBottom: 8 }}><StatusPill map={RENTAL_STATUS} k={a.status} /><span className="badge badge-soft">{lt(PROPERTY_TYPE[prop.type])}</span></div>
              <h2 style={{ fontSize: 24 }}>{lt(prop.name)}</h2>
              <p className="row" style={{ ...GAP('6px'), marginTop: 6 }}><Icon name="pin" size="xs" />{lt(prop.address)}</p>
            </div></div>
            <div className="c-b">
              <p style={{ lineHeight: 1.7 }}>{lt(prop.description)}</p>
              <h3 className="h4" style={{ margin: '18px 0 10px' }}>{t('Facilities & amenities', 'المميزات')}</h3>
              <div className="row wrap" style={GAP('8px')}>
                {prop.facilities.map((f) => <span key={f} className="chip chip-sm" style={{ pointerEvents: 'none' }}><Icon name="check" size="xs" />{lt(FACILITY[f])}</span>)}
              </div>
              {prop.rules.length > 0 && (
                <>
                  <h3 className="h4" style={{ margin: '18px 0 10px' }}>{t('House rules', 'قواعد السكن')}</h3>
                  <div className="rules-list">{prop.rules.map((r, i) => <div key={i} className="rl"><Icon name="flag" size="sm" />{lt(r)}</div>)}</div>
                </>
              )}
            </div>
          </section>
          <section className="c">
            <div className="c-h"><h2>{t('Location', 'المكان')}</h2></div>
            <div className="c-b">
              <div className="map-ph" style={{ height: 180 }}>
                <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="100" height="60" fill="#efe8da" />
                  <g stroke="#fbf7f1" strokeWidth="1.4" fill="none"><path d="M0 30H100M30 0V60M70 0V60M0 45L100 40" /></g>
                  <path d="M58 -2C55 15 62 25 58 35S54 50 60 62" fill="none" stroke="#cbdad4" strokeWidth="5" />
                </svg>
                <span className="pin"><Icon name="pin" /></span>
                <span className="note"><Icon name="info" size="xs" /> {t('Map placeholder — real map later', 'مكان الخريطة — الخريطة الحقيقية بعدين')}</span>
              </div>
              <p className="muted-s" style={{ marginTop: 10 }}>{lt(AREA[prop.area])} · {lt(UNIVERSITY[prop.university])}</p>
            </div>
          </section>
        </div>

        <div className="stack" style={GAP('20px')}>
          <section className="c space">
            <div className="c-h"><h2>{t('Your space', 'مكانك')}</h2></div>
            <div className="c-b">
              <div className="row" style={{ ...GAP('14px'), marginBottom: 12 }}>
                <span className="room-ic" style={{ width: 56, height: 56 }}><Icon name={a.room.type === 'private' ? 'bed' : 'bunk'} size="lg" /></span>
                <div>
                  <b style={{ fontSize: 20, color: 'var(--cedar)', fontFamily: 'var(--font-display)' }}>{lt(a.room.name)}{a.bed ? ` · ${t('Bed', 'سرير')} ${a.bed}` : ''}</b>
                  <div className="muted-s">{lt(a.room.note)}</div>
                </div>
              </div>
              <KV rows={[
                [t('Room type', 'نوع الأوضة'), lt(ROOM_TYPE[a.room.type])],
                [t('Private or shared', 'خاصة ولا مشتركة'), a.room.type === 'private' ? t('Private — just you', 'خاصة — ليك لوحدك') : t('Shared', 'مشتركة')],
                [t('Bed', 'السرير'), a.bed || '—'],
                [t('Bathroom', 'الحمام'), a.room.bathroom === 'private' ? t('Private', 'خاص') : t('Shared', 'مشترك')],
                ...(prop.sharedSpaces.length ? [[t('Shared spaces', 'أماكن مشتركة'), prop.sharedSpaces.map(lt).join('، ')] as [ReactNode, ReactNode]] : []),
              ]} />
            </div>
          </section>
          <section className="c">
            <div className="c-h"><h2>{t('Rental information', 'بيانات الإيجار')}</h2><Link href={p('rental-history/' + a.id)} className="link" style={{ fontSize: 14 }}>{t('Details', 'التفاصيل')}<Icon name="arrowR" size="xs" /></Link></div>
            <div className="c-b">
              <KV rows={[
                [t('Start', 'البداية'), fmt.fdate(a.start)],
                [t('End', 'النهاية'), fmt.fdate(a.end)],
                [t('Monthly rent', 'الإيجار الشهري'), money(a.rent)],
                [t('Deposit', 'التأمين'), a.deposit ? money(a.deposit) : '—'],
                [t('Status', 'الحالة'), <StatusPill key="s" map={RENTAL_STATUS} k={a.status} />],
              ]} />
              <div style={{ marginTop: 14 }}><RentalProgress r={a} /></div>
            </div>
          </section>
          <section className="c">
            <div className="c-h"><h2>{t('Landlord', 'المالك')}</h2><DemoTag>{t('Demo contact', 'بيانات تجريبية')}</DemoTag></div>
            <div className="c-b"><LandlordCard l={l} /></div>
          </section>
        </div>
      </div>
      <PhotoLightbox photos={prop.photos} index={lb} onIndex={setLb} onClose={closeLb} />
    </>
  );
}
