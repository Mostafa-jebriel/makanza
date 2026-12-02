'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { AMENITIES, AMENITY_ICON, AREAS, LISTINGS, OWNERS, TYPES, UNIS, byId, type AmenityId, type Listing, type Unit } from '@/lib/data';
import { DEMO_TODAY, availLabel, furnLabel, imgSrc, priceUnit, selectedUnit, spacesLabel, unitTypeLabel, walkLabel } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import { BadgeVerified, FavButton, PropertyCard } from '@/components/ui';
import { useApp } from '@/components/providers/AppProvider';
import { ContactOwnerModal } from './ContactOwnerModal';
import { Lightbox } from './Lightbox';

const GAP = (g: string) => ({ '--gap': g }) as React.CSSProperties;
const unitIcon = (u: Unit): IconName => (u.kind === 'apartment' ? 'building' : u.type === 'private' ? 'bed' : 'bunk');
const FILLER_IMGS = ['living', 'street', 'nile'] as const;

/** Property details page. */
export function PropertyView({ id }: { id: string }) {
  const p = byId(id) as Listing;
  const { i18n, toast, openModal } = useApp();
  const i = i18n;
  const { t, lt, money, num, href } = i;
  const o = OWNERS[p.owner];
  const type = TYPES[p.type];

  const [selId, setSelId] = useState(() => selectedUnit(p).id);
  const u = selectedUnit(p, selId);
  const [draft, setDraft] = useState({ date: '', people: 1 });
  const [lb, setLb] = useState<number | null>(null);
  const closeLb = useCallback(() => setLb(null), []);

  const pickUnit = (x: Unit) => {
    if (x.status !== 'available') { toast(t('This space is currently occupied', 'المكان ده مشغول حالياً'), 'info'); return; }
    setSelId(x.id);
    if (matchMedia('(max-width:1080px)').matches) toast(t(`${lt(x.name)} selected`, `اخترت ${lt(x.name)}`), 'check');
  };

  const bookingHref = (kind: 'viewing' | 'booking') => {
    const q = new URLSearchParams({ pid: p.id, unit: u.id, kind });
    if (draft.date) q.set('date', draft.date);
    if (draft.people > 1) q.set('people', String(draft.people));
    return href(`/booking?${q}`);
  };

  const share = () => {
    const done = () => toast(t('Link copied', 'اللينك اتنسخ'), 'share');
    const fallback = () => toast(t('Link ready to share', 'اللينك جاهز'), 'share');
    try { navigator.clipboard.writeText(location.href).then(done, fallback); } catch { fallback(); }
  };

  const contact = () => openModal(<ContactOwnerModal p={p} />);
  const toUnits = (e: React.MouseEvent) => { e.preventDefault(); document.getElementById('units')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const nearby: [IconName, string, string][] = [
    ['cap', lt(UNIS[p.uni]), walkLabel(i, p).replace(/ to .*| لـ.*/, '')],
    ['shop', t('Supermarket & pharmacy', 'سوبر ماركت وصيدلية'), t('Nearby', 'قريب')],
    ['bus', t('Microbus line', 'خط ميكروباص'), t('Nearby', 'قريب')],
    ['mosque', t('Mosque', 'مسجد'), t('Nearby', 'قريب')],
  ];
  const rules: [IconName, string][] = [
    ['users', p.gender === 'female' ? t('Female students only', 'للطالبات فقط') : p.gender === 'male' ? t('Male students only', 'للطلبة فقط') : t('Open to all tenants', 'متاح للجميع')],
    ['smoke', t('No smoking indoors', 'ممنوع التدخين جوه الشقة')],
    ['quiet', t('Quiet hours after 11 pm', 'هدوء بعد ١١ بالليل')],
    ['doc', t('Minimum stay: one academic term', 'أقل مدة: ترم دراسي')],
    ['wallet', t('Deposit: one month’s rent, refundable', 'تأمين: شهر، بيرجع')],
    ['clock', t('Rent due on the 1st of each month', 'الإيجار أول كل شهر')],
  ];
  const similar = LISTINGS.filter((x) => x.id !== p.id && (x.type === p.type || x.area === p.area)).slice(0, 4);
  const perUnit = (x: Unit, short = false) =>
    x.type === 'apartment' || x.type === 'private' ? t('/ month', '/ شهر') : short ? t('/ bed · month', '/ للسرير') : t('/ bed · month', '/ للسرير شهرياً');

  return (
    <>
      <div className="container">
        <nav className="crumbs" aria-label={t('Breadcrumb', 'مسار الصفحة')}>
          <Link href={href('/')}>{t('Home', 'الرئيسية')}</Link><Icon name="chevR" />
          <Link href={href('/search')}>{t('Explore Properties', 'اكتشف العقارات')}</Link><Icon name="chevR" />
          <span aria-current="page">{lt(AREAS[p.area].short)}</span>
        </nav>

        <div className="gallery">
          {p.imgs.slice(0, 5).map((im, k) => (
            <button key={k} type="button" onClick={() => setLb(k)} aria-label={`${t('Open photo', 'افتح الصورة')} ${num(k + 1)}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgSrc(im)} alt="" loading={k ? 'lazy' : undefined} />
            </button>
          ))}
          {p.imgs.length < 5 && FILLER_IMGS.slice(0, 5 - p.imgs.length).map((im, k) => (
            <button key={'f' + k} type="button" onClick={() => setLb(0)} aria-hidden="true" tabIndex={-1}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgSrc(im)} alt="" loading="lazy" style={{ filter: 'saturate(.8)' }} />
            </button>
          ))}
          <button type="button" className="btn btn-light btn-sm all" onClick={() => setLb(0)} style={{ position: 'absolute' }}>
            <Icon name="camera" size="sm" />{t(`All ${p.imgs.length} photos`, `كل الصور (${num(p.imgs.length)})`)}
          </button>
        </div>

        <div className="pd-layout">
          <div>
            <div className="pd-title-row">
              <div className="stack" style={GAP('12px')}>
                <div className="row wrap" style={GAP('8px')}>
                  {p.verified ? <BadgeVerified /> : <span className="badge badge-soft"><Icon name="info" size="xs" />{t('Not yet verified', 'لسه متوثقش')}</span>}
                  {p.isNew && <span className="badge badge-new">{t('New', 'جديد')}</span>}
                  <span className="badge badge-soft"><Icon name={type.icon} size="xs" />{lt(type.name)}</span>
                  <span className="badge badge-sample">{t('Sample listing', 'إعلان تجريبي')}</span>
                </div>
                <h1 className="h1" style={{ fontSize: 'clamp(26px,3.2vw,38px)' }}>{lt(p.title)}</h1>
                <p className="row muted" style={GAP('8px')}><Icon name="pin" size="sm" />{lt(AREAS[p.area].name)}, {t('Beni Suef, Egypt', 'بني سويف، مصر')}</p>
              </div>
              <div className="row" style={{ ...GAP('6px'), flex: 'none' }}>
                <button type="button" className="icon-btn" onClick={share} aria-label={t('Share', 'شارك')} style={{ border: '1.5px solid var(--clay)' }}><Icon name="share" size="sm" /></button>
                <div style={{ position: 'relative', width: 44, height: 44 }}>
                  <FavButton id={p.id} style={{ position: 'static', boxShadow: 'none', border: '1.5px solid var(--clay)' }} />
                </div>
              </div>
            </div>

            <div className="facts">
              <div className="fact"><Icon name="wallet" /><div><b className="num">{money(p.price)}</b><small>{priceUnit(i, p).replace('/ ', '')}</small></div></div>
              <div className="fact"><Icon name="door" /><div><b>{spacesLabel(i, p)}</b><small>{t('Availability', 'المتاح')}</small></div></div>
              <div className="fact"><Icon name="sofa" /><div><b>{furnLabel(i, p.furnished)}</b><small>{p.bills ? t('Bills included', 'شامل الفواتير') : t('Bills paid separately', 'الفواتير منفصلة')}</small></div></div>
              <div className="fact"><Icon name="calendar" /><div><b>{availLabel(i, p.avail)}</b><small>{t('Move-in', 'السكن')}</small></div></div>
            </div>

            <div className="pd-sec" style={{ borderTop: 0, paddingTop: 0 }}>
              <h2 className="h3">{t('About this place', 'عن المكان')}</h2>
              <p style={{ fontSize: 16.5, lineHeight: 1.7 }}>{lt(p.desc)}</p>
            </div>

            <div className="pd-sec" id="units">
              <div className="row between wrap" style={{ marginBottom: 18 }}>
                <h2 className="h3" id="units-h" style={{ margin: 0, fontSize: 22 }}>{t('Rooms & beds', 'الأوض والسراير')}</h2>
                <span className="caption">{t('Select what you want to request', 'اختار اللي عايز تطلبه')}</span>
              </div>
              <div className="units" role="radiogroup" aria-labelledby="units-h">
                {p.units.map((x) => {
                  const off = x.status !== 'available';
                  const sel = x.id === u.id;
                  return (
                    <button key={x.id} type="button" className={`unit ${sel ? 'is-sel' : ''} ${off ? 'is-off' : ''}`} role="radio" aria-checked={sel} aria-disabled={off || undefined} onClick={() => pickUnit(x)}>
                      <span className="ui"><Icon name={unitIcon(x)} /></span>
                      <span>
                        <b style={{ display: 'block', color: 'var(--cedar)', fontSize: 16 }}>{lt(x.name)} · {unitTypeLabel(i, x)}</b>
                        <small className="muted">{lt(x.note)}</small>
                        {x.beds && (
                          <span className="unit-beds">
                            {x.beds.map((b) => (
                              <span key={b.n} className={`bed ${b.av ? 'av' : 'oc'}`}><Icon name={b.av ? 'check' : 'close'} />{t('Bed', 'سرير')} {num(b.n)} · {b.av ? t('Available', 'متاح') : t('Occupied', 'مشغول')}</span>
                            ))}
                          </span>
                        )}
                        {off && <span className="unit-beds"><span className="bed oc" style={{ textDecoration: 'none' }}>{t('Occupied', 'مشغولة')}</span></span>}
                      </span>
                      <span className="price" style={{ fontSize: 18, textAlign: 'end' }}>{money(x.price)}<small style={{ display: 'block' }}>{perUnit(x)}</small></span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pd-sec"><h2 className="h3">{t('Amenities', 'المميزات')}</h2>
              <div className="amen">
                {(Object.keys(AMENITIES) as AmenityId[]).filter((a) => p.amen.includes(a)).map((a) => <span key={a}><Icon name={AMENITY_ICON[a]} />{lt(AMENITIES[a])}</span>)}
                {(['ac', 'washer', 'balcony'] as AmenityId[]).filter((a) => !p.amen.includes(a)).slice(0, 2).map((a) => (
                  <span key={a} className="no"><Icon name={AMENITY_ICON[a]} /><span className="sr-only">{t('Not included:', 'مش موجود:')} </span>{lt(AMENITIES[a])}</span>
                ))}
              </div>
            </div>

            <div className="pd-sec"><h2 className="h3">{t('Furnishing', 'الفرش')}</h2>
              <p className="muted">{p.furnished === 'full'
                ? t('Fully furnished: bed and mattress, wardrobe, desk and chair, curtains, kitchen essentials. Bring your bedding and personal items.', 'مفروش بالكامل: سرير ومرتبة، دولاب، مكتب وكرسي، ستاير، وأساسيات المطبخ. هات المفارش وحاجتك الشخصية.')
                : p.furnished === 'partial'
                  ? t('Partly furnished: beds and wardrobes are provided. Kitchen equipment is limited.', 'مفروش جزئياً: فيه سراير ودواليب. أدوات المطبخ محدودة.')
                  : t('Unfurnished: fitted kitchen only. Bring your own furniture.', 'على البلاط: المطبخ مركّب بس. هتجيب عفشك.')}</p>
            </div>

            <div className="pd-sec"><h2 className="h3">{t('Rules & conditions', 'القواعد والشروط')}</h2>
              <div className="rules">{rules.map(([ic, r]) => <div key={r} className="rule"><Icon name={ic} size="sm" /><span>{r}</span></div>)}</div>
            </div>

            <div className="pd-sec"><h2 className="h3">{t('Move-in availability', 'مواعيد السكن')}</h2>
              <div className="notice cedar"><Icon name="calendar" /><span><b>{availLabel(i, p.avail)}.</b> {t('Availability is confirmed by the owner when they reply to your request.', 'المالك بيأكد المتاح لما يرد على طلبك.')}</span></div>
            </div>

            <div className="pd-sec"><h2 className="h3">{t('Nearby', 'قريب منك')}</h2>
              <div className="nearby">{nearby.map(([ic, n, tt]) => <div key={n} className="near"><span className="ni"><Icon name={ic} size="sm" /></span><b style={{ fontWeight: 500 }}>{n}</b><span className="t">{tt}</span></div>)}</div>
              <p className="hint" style={{ marginTop: 12 }}><Icon name="info" size="xs" /> {t('Travel times are approximate and will be verified by our team before publishing.', 'أوقات المشوار تقريبية وفريقنا هيتأكد منها قبل النشر.')}</p>
            </div>

            <div className="pd-sec"><h2 className="h3">{t('Meet the owner', 'صاحب المكان')}</h2>
              <div className="owner-card">
                <span className="avatar avatar-lg" style={{ background: 'var(--cedar)', color: 'var(--linen)' }} aria-hidden="true">{lt(o.name).replace('أ. ', '')[0]}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b className="row" style={{ ...GAP('8px'), color: 'var(--cedar)', fontSize: 17 }}>{lt(o.name)} {o.verified && <span className="badge badge-verified" style={{ height: 24 }}><Icon name="verified" />{t('Verified owner', 'مالك متوثق')}</span>}</b>
                  <p className="caption" style={{ marginTop: 4 }}>{lt(o.reply)} · {t(`On MAKANZA since ${o.since}`, `على مكانزا من ${num(o.since)}`)}</p>
                  <p className="hint" style={{ marginTop: 6 }}><Icon name="lock" size="xs" /> {t('Phone number is shared after the owner accepts your request.', 'رقم التليفون بيظهر بعد ما المالك يقبل طلبك.')}</p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={contact}><Icon name="chat" size="sm" />{t('Message', 'رسالة')}</button>
              </div>
            </div>
          </div>

          <aside className="book" aria-label={t('Request this place', 'اطلب المكان ده')}>
            <div className="book-card">
              <div className="row between">
                <div className="price" style={{ fontSize: 28 }}>{money(u.price)}<small> {perUnit(u, true)}</small></div>
                {p.verified && <BadgeVerified />}
              </div>
              <div className="book-sel">
                <Icon name={unitIcon(u)} />
                <div style={{ flex: 1 }}><small className="micro">{t('Selected', 'المختار')}</small><b style={{ display: 'block', color: 'var(--cedar)' }}>{lt(u.name)} · {unitTypeLabel(i, u)}</b></div>
                <a href="#units" className="link" style={{ fontSize: 13.5 }} onClick={toUnits}>{t('Change', 'غيّر')}</a>
              </div>
              <div className="book-grid">
                <div className="field">
                  <label className="label" htmlFor="bkDate">{t('Preferred move-in', 'تاريخ السكن')}</label>
                  <input className="input" id="bkDate" type="date" min={DEMO_TODAY} value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} />
                </div>
                <div className="field">
                  <span className="label" id="bkPeopleL">{t('Tenants', 'الأفراد')}</span>
                  <div className="stepper" role="group" aria-labelledby="bkPeopleL" style={{ width: '100%', justifyContent: 'space-between' }}>
                    <button type="button" disabled={draft.people <= 1} aria-label="-" onClick={() => setDraft((d) => ({ ...d, people: Math.max(1, d.people - 1) }))}><Icon name="minus" size="sm" /></button>
                    <span className="num" aria-live="polite">{num(draft.people)}</span>
                    <button type="button" disabled={draft.people >= 4} aria-label="+" onClick={() => setDraft((d) => ({ ...d, people: Math.min(4, d.people + 1) }))}><Icon name="plus" size="sm" /></button>
                  </div>
                </div>
              </div>
              <div className="stack" style={GAP('10px')}>
                <Link href={bookingHref('viewing')} className="btn btn-primary btn-lg btn-block"><Icon name="calendar" size="sm" />{t('Request a Viewing', 'اطلب معاينة')}</Link>
                <Link href={bookingHref('booking')} className="btn btn-outline btn-block">{t('Request to Book', 'اطلب حجز')}</Link>
                <button type="button" className="btn btn-ghost btn-block" onClick={contact}><Icon name="chat" size="sm" />{t('Contact Owner', 'كلم المالك')}</button>
              </div>
              <div className="notice" style={{ marginTop: 16 }}><Icon name="info" /><span>{t('A request is not a rental contract. Nothing is charged now — the owner confirms availability first.', 'الطلب مش عقد إيجار. مفيش أي دفع دلوقتي — المالك بيأكد المتاح الأول.')}</span></div>
            </div>
          </aside>
        </div>

        <section style={{ paddingBottom: 96 }} aria-labelledby="similar-h">
          <h2 className="h3" id="similar-h" style={{ marginBottom: 20 }}>{t('Similar places', 'أماكن شبهه')}</h2>
          <div className="pgrid">{similar.map((x) => <PropertyCard key={x.id} p={x} />)}</div>
        </section>
      </div>

      <div className="mbook">
        <div>
          <div className="price" style={{ fontSize: 18 }}>{money(u.price)} <small>{priceUnit(i, p)}</small></div>
          <small className="micro">{lt(u.name)} · {unitTypeLabel(i, u)}</small>
        </div>
        <Link href={bookingHref('viewing')} className="btn btn-primary">{t('Request a Viewing', 'اطلب معاينة')}</Link>
      </div>

      <Lightbox p={p} index={lb} onIndex={setLb} onClose={closeLb} />
    </>
  );
}
