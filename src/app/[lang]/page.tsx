import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TYPES, type ImgName, type Listing, type TypeId } from '@/lib/data';
import { fetchListings, fetchUniversities, type UniversityRef } from '@/lib/api/listings';
import { RTYPE_OF, filtersToQuery, type Filters } from '@/lib/filters';
import { isLang, makeI18n } from '@/lib/i18n';
import { imgSrc } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import { Faq } from '@/components/Faq';
import { fetchFaqs } from '@/lib/api/cms';
import { PropertyCard, SecHead } from '@/components/ui';
import { SearchWidget } from '@/components/home/SearchWidget';
import { Collections, FindPlaceButton, QuoteSlider } from '@/components/home/HomeInteractive';

/* eslint-disable @next/next/no-img-element */

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { t, lt, money, num, href, isAr } = makeI18n(lang);
  const search = (f: Partial<Filters>) => href('/search' + filtersToQuery(f));

  // Published listings from the API (server-side, revalidated every minute). Empty when the API is unreachable.
  let LISTINGS: Listing[] = [];
  try { LISTINGS = await fetchListings(lang); } catch { /* render the page without listings */ }
  // Universities from the API; only those with coordinates can be searched by distance (INT-07).
  let UNIS: UniversityRef[] = [];
  try { UNIS = (await fetchUniversities({ lang })).filter((u) => u.latitude != null && u.longitude != null); } catch { /* no university shortcuts */ }
  const featured = LISTINGS.slice().sort((a, b) => +!!b.featured - +!!a.featured || +b.verified - +a.verified).slice(0, 4);
  const popular: { f: Partial<Filters>; img: ImgName; t: string; s: string }[] = [
    ...UNIS.slice(0, 2).map((u, k) => ({ f: { uni: u.id }, img: (k ? 'newcity' : 'campus') as ImgName, t: t(`Accommodation near ${u.name}`, `سكن جنب ${u.name}`), s: t('Pick a distance and search', 'اختار المسافة ودوّر') })),
    { f: { rtype: 'room' }, img: 'hero', t: t('Rooms', 'أوض'), s: t('Private and shared', 'فردي ومشترك') },
    { f: { rtype: 'unit' }, img: 'living', t: t('Whole apartments', 'شقق كاملة'), s: t('Live with friends', 'اسكن مع صحابك') },
    { f: { max: 2500 }, img: 'bunk', t: t('Budget-friendly places', 'أماكن على قد الميزانية'), s: t(`Under ${money(2500)}`, `أقل من ${money(2500)}`) },
    { f: { rtype: 'bed' }, img: 'studio', t: t('Beds in shared rooms', 'سراير في أوض مشتركة'), s: t('Pay for your bed only', 'ادفع تمن سريرك بس') },
  ];

  const catFrom = (k: TypeId) => { const xs = LISTINGS.filter((p) => p.type === k).map((p) => p.price); return xs.length ? Math.min(...xs) : 0; };
  const catCount = (k: TypeId) => LISTINGS.filter((p) => p.type === k).length;
  const designFaqs: [string, string][] = [
    [t('How can I find student accommodation?', 'إزاي ألاقي سكن طلبة؟'), t('Use the search at the top: choose your university or area, type, budget and move-in date. Then filter, compare and save the places you like.', 'استخدم البحث اللي فوق: اختار جامعتك أو المنطقة، والنوع، والميزانية، وتاريخ السكن. وبعدين فلتر وقارن واحفظ اللي عجبك.')],
    [t('Are listings verified?', 'الإعلانات متوثقة؟'), t('Listings with the Verified badge were reviewed by our team — owner identity and that the place matches its photos. Listings without it haven’t been reviewed yet.', 'الإعلانات اللي عليها «متوثق» فريقنا راجعها — هوية المالك وإن المكان زي الصور. اللي من غيرها لسه ما اتراجعتش.')],
    [t('Can I contact the property owner directly?', 'أقدر أكلم صاحب العقار على طول؟'), t('Yes — message owners through MAKANZA. Phone numbers are shared once the owner accepts your request.', 'أيوه — ابعت للمالك من خلال مكانزا. رقم التليفون بيظهر لما المالك يقبل طلبك.')],
    [t('Can I find a shared room?', 'ألاقي أوضة مشتركة؟'), t('Yes. Filter by Shared room or Shared bed — each listing shows which beds are free.', 'أيوه. فلتر بأوضة مشتركة أو سرير — كل إعلان بيوضح السراير الفاضية.')],
    [t('How do I arrange a property viewing?', 'إزاي أحجز معاينة؟'), t('Open a listing, choose a room or bed, and tap Request a viewing. The owner confirms a time with you.', 'افتح الإعلان، اختار أوضة أو سرير، ودوس اطلب معاينة. المالك هيأكد المعاد معاك.')],
    [t('What happens after I submit a booking request?', 'إيه اللي بيحصل بعد طلب الحجز؟'), t('A booking request is not a confirmed rental. The owner reviews and replies; the rental is confirmed only once you both sign the agreement. Track every step in your dashboard.', 'طلب الحجز مش إيجار مؤكد. المالك بيراجع ويرد؛ والإيجار بيتأكد بس لما تمضوا العقد. تابع كل خطوة من لوحتك.')],
  ];
  // FAQs from the CMS (8.1); the design copy is the fallback only when the API is unreachable, like the listings above.
  let faqs = designFaqs;
  try { faqs = (await fetchFaqs(lang)).map((f): [string, string] => [f.question, f.answer]); } catch { /* keep the design FAQs */ }
  const benefits: [IconName, string, string][] = [
    ['verified', t('Verified Listings', 'إعلانات متوثقة'), t('Properties are reviewed to help you find trustworthy accommodation.', 'بنراجع العقارات عشان تلاقي سكن تثق فيه.')],
    ['tag', t('Transparent Pricing', 'أسعار شفافة'), t('Clear prices and details, with no hidden costs.', 'أسعار وتفاصيل واضحة، من غير تكاليف مخفية.')],
    ['compass', t('Easy Discovery', 'بحث سهل'), t('Find accommodation based on your location, budget and needs.', 'لاقي سكن حسب مكانك وميزانيتك واحتياجاتك.')],
    ['chat', t('Real Support', 'دعم حقيقي'), t('A team ready to help before, during and after the rental process.', 'فريق جاهز يساعدك قبل وأثناء وبعد الإيجار.')],
  ];
  const steps: [IconName, string, string][] = [
    ['search', t('Search', 'دوّر'), t('Find accommodation that matches your needs.', 'لاقي السكن اللي يناسب احتياجاتك.')],
    ['eye', t('Explore', 'قارن'), t('Compare properties, photos, prices and details.', 'قارن العقارات والصور والأسعار والتفاصيل.')],
    ['key', t('Connect & Book', 'تواصل واحجز'), t('Contact the owner and arrange your viewing or rental.', 'كلم المالك ورتّب المعاينة أو الإيجار.')],
  ];
  // Locations that have published listings now (from the API listing data), most listings first.
  const locImgs: ImgName[] = ['campus', 'newcity', 'downtown', 'nile'];
  const locCounts = new Map<number, { name: string; n: number }>();
  LISTINGS.forEach((p) => { if (p.locationId) { const c = locCounts.get(p.locationId); locCounts.set(p.locationId, { name: c?.name ?? lt(p.areaLabel), n: (c?.n ?? 0) + 1 }); } });
  const locations = [...locCounts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 4)
    .map(([id, c], k) => ({ k: id, name: c.name, n: c.n, img: locImgs[k], f: { loc: id } as Partial<Filters>, icon: 'pin' as IconName, kind: t('Area', 'منطقة') }));


  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="badge badge-soft"><Icon name="cap" size="sm" />{t('Student housing in Beni Suef', 'سكن طلبة في بني سويف')}</span>
            <h1 className="display">{isAr ? <>لاقي مكان <em>تحس فيه</em> إنك في بيتك.</> : <>Find a place that <em>feels like home.</em></>}</h1>
            <p className="lead" style={{ maxWidth: 520 }}>{t('Discover verified student rooms, shared apartments, and comfortable places to stay in Beni Suef.', 'اكتشف أوض طلبة متوثقة، وشقق مشتركة، وأماكن مريحة تسكن فيها في بني سويف.')}</p>
            <div className="hero-ctas">
              <FindPlaceButton />
              <Link href={href('/student-housing')} className="btn btn-outline btn-lg">{t('Explore Accommodation', 'اتفرج على السكن')}<Icon name="arrowR" size="sm" /></Link>
            </div>
            <div className="trust-row">
              <span><Icon name="verified" />{t('Verified listings', 'إعلانات متوثقة')}</span>
              <span><Icon name="tag" />{t('Clear monthly prices', 'أسعار شهرية واضحة')}</span>
              <span><Icon name="chat" />{t('Real support team', 'فريق دعم حقيقي')}</span>
            </div>
          </div>
          <div className="hero-visual">
            {/* Roofline frame motif — one per layout (Guidelines §05) */}
            <svg className="house-roof" viewBox="0 0 110 26" preserveAspectRatio="none" aria-hidden="true"><path d="M1 24 55 2l54 22" fill="none" stroke="#C4532D" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 6 }} /></svg>
            <div className="house"><img src={imgSrc('hero')} alt={t('A bright furnished student bedroom in morning daylight', 'أوضة طالب مفروشة ومنوّرة بضوء الصبح')} fetchPriority="high" /></div>
            <span className="house-window" aria-hidden="true" />
            <Link href={href('/property/p1')} className="float-card fc1">
              <span className="fc-ic" style={{ background: 'var(--saffron)' }}><Icon name="verified" /></span>
              <span><b style={{ display: 'block', fontSize: 14, color: 'var(--cedar)' }}>{t('Verified listing', 'إعلان متوثق')}</b><small className="micro">{t('Private room · Near BSU', 'أوضة فردي · جنب جامعة بني سويف')}</small></span>
            </Link>
            <div className="float-card fc2">
              <span className="fc-ic" style={{ background: 'var(--cedar-10)', color: 'var(--cedar)' }}><Icon name="bolt" /></span>
              <span><b className="num" style={{ display: 'block', fontSize: 16, color: 'var(--cedar)' }}>{money(4200)}</b><small className="micro">{t('Bills included · sample', 'شامل الفواتير · تجريبي')}</small></span>
            </div>
          </div>
        </div>
      </section>
      <SearchWidget />

      <section className="section-sm" style={{ paddingTop: 'clamp(48px,6vw,80px)' }}>
        <div className="container">
          <SecHead eyebrow={t('Start here', 'ابدأ من هنا')} title={t('Popular Searches', 'عمليات بحث شائعة')} n="01" />
          <div className="ps-grid">
            {popular.map((p, i) => (
              <Link key={p.t} href={search(p.f)} className="ps reveal" style={{ transitionDelay: `${i * 50}ms` }}>
                <span className="ps-img"><img src={imgSrc(p.img)} alt="" loading="lazy" /></span>
                <span><b>{p.t}</b><small>{p.s}</small></span>
                <Icon name="arrowR" className="arr" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section-sm">
        <div className="container">
          <SecHead eyebrow={t('Find your fit', 'اختار اللي يناسبك')} title={t('Explore by Accommodation Type', 'اكتشف حسب نوع السكن')} sub={t('From a single bed to a whole flat — tap a category to see the places.', 'من سرير واحد لشقة كاملة — دوس على النوع وشوف الأماكن.')} n="02" />
          <div className="cat-grid">
            {([['private', 'hero'], ['shared', 'twin'], ['bed', 'bunk'], ['apartment', 'living']] as const).map(([k, im], i) => (
              <Link key={k} href={search({ rtype: RTYPE_OF[k] })} className="cat reveal" style={{ transitionDelay: `${i * 70}ms` }}>
                <img src={imgSrc(im)} alt="" loading="lazy" />
                <span className="cat-ic"><Icon name={TYPES[k].icon} /></span>
                <span className="cat-count num">{t(`${catCount(k)} places`, `${num(catCount(k))} أماكن`)}</span>
                <div className="cat-in">
                  <h3 className="h4">{lt(TYPES[k].plural)}</h3><p>{lt(TYPES[k].desc)}</p>
                  <div className="cat-go"><span>{catFrom(k) ? `${t('From', 'من')} ${money(catFrom(k))}` : t('Coming soon', 'قريباً')}</span><span className="circle"><Icon name="arrowR" size="sm" /></span></div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-sand50 col-sec">
        <div className="container">
          <SecHead eyebrow={t('Trending now', 'الأكتر متابعة')} title={t('What students are looking at', 'الطلبة بيتفرجوا على إيه')} n="03" />
          <div className="reveal"><Collections /></div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SecHead
            eyebrow={t('Featured', 'مختارات')} title={t('Handpicked Places for You', 'أماكن اخترناها ليك')} n="04"
            sub={t('Rooms and flats our team has reviewed — with clear prices and what’s included.', 'أوض وشقق فريقنا راجعها — بأسعار واضحة وكل اللي متضمن.')}
            action={<Link href={href('/search')} className="btn btn-outline">{t('See all places', 'كل الأماكن')}<Icon name="arrowR" size="sm" /></Link>}
          />
          <div className="pgrid">{featured.map((p) => <PropertyCard key={p.id} p={p} className="reveal" />)}</div>
        </div>
      </section>

      <section className="section bg-cedar why">
        <div className="roof-pattern" />
        <div className="container" style={{ position: 'relative' }}>
          <SecHead
            eyebrow={t('Why choose MAKANZA?', 'ليه مكانزا؟')} n="05"
            title={isAr
              ? <>متوثق. <span style={{ color: 'var(--saffron)' }}>واضح.</span> <span style={{ color: 'var(--terracotta-10)' }}>معاك.</span></>
              : <>Verified. <span style={{ color: 'var(--saffron)' }}>Clear.</span> <span style={{ color: 'var(--terracotta-10)' }}>Supported.</span></>}
            sub={t('Every listing checked, every price clear, and a team that answers — before, during and after the move.', 'كل إعلان متراجع، وكل سعر واضح، وفريق بيرد — قبل وأثناء وبعد النقل.')}
          />
          <div className="ben-grid" style={{ marginTop: 0 }}>
            {benefits.map(([ic, h, p], k) => (
              <div key={h} className="ben reveal" style={{ transitionDelay: `${k * 80}ms` }}><span className="bi"><Icon name={ic} size="lg" /></span><h3 className="h4">{h}</h3><p>{p}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SecHead eyebrow={t('How it works', 'إزاي بنشتغل')} title={t('Three steps to your next home', '٣ خطوات لبيتك الجديد')} n="06"
            action={<Link href={href('/how-it-works')} className="link">{t('Learn more', 'اعرف أكتر')}<Icon name="arrowR" size="sm" /></Link>} />
          <div className="steps">
            {steps.map(([ic, h, p], k) => (
              <div key={h} className="step reveal" style={{ transitionDelay: `${k * 120}ms` }}>
                <div className="step-badge">
                  <svg className="roofbg" viewBox="0 0 72 72" aria-hidden="true"><path d="M4 30 36 6l32 24v36a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V30Z" fill="#fff" stroke="#B8A48C" strokeWidth="1.5" /><path d="M4 30 36 6l32 24" fill="none" stroke="#C4532D" strokeWidth="3" /></svg>
                  <Icon name={ic} size="lg" /><span className="step-n">{num(k + 1)}</span>
                </div>
                <div><h3 className="h3" style={{ fontSize: 22 }}>{h}</h3><p>{p}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {locations.length > 0 && (
      <section className="section bg-sand50">
        <div className="container">
          <SecHead eyebrow={t('Neighbourhoods', 'المناطق')} title={t('Popular Locations', 'أماكن مطلوبة')} n="07"
            sub={t('Areas with current listings.', 'مناطق فيها إعلانات حالية.')} />
          <div className="bloc">
            {locations.map(({ k, name, n, img, f, icon, kind }, i) => {
              return (
                <Link key={k} href={search(f)} className="bloc-row reveal">
                  <span className="num bloc-n">0{i + 1}</span>
                  <span className="bloc-img"><img src={imgSrc(img)} alt="" loading="lazy" /></span>
                  <span className="bloc-name"><b>{name}</b><small><Icon name={icon} size="xs" />{kind}</small></span>
                  <span className="bloc-count">{t(`${n} listing${n === 1 ? '' : 's'}`, `${num(n)} إعلان`)}</span>
                  <span className="bloc-go"><Icon name="arrowR" size="sm" /></span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      )}

      <section className="section bg-cedar bquote-sec">
        <div className="container">
          <div className="row between wrap" style={{ ['--gap' as string]: '12px', marginBottom: 28, position: 'relative', zIndex: 1 }}>
            <div className="row" style={{ ['--gap' as string]: '14px' }}><span className="ed-num num">08</span><span className="eyebrow">{t('Student stories', 'تجارب الطلبة')}</span></div>
            <span className="badge badge-sample" style={{ color: '#cfd8d4', borderColor: 'rgba(251,247,241,.3)' }}><Icon name="info" size="xs" />{t('Demonstration content — not real reviews', 'محتوى توضيحي — مش تقييمات حقيقية')}</span>
          </div>
          <QuoteSlider />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="owner reveal">
            <div className="owner-copy">
              <span className="eyebrow" style={{ color: 'var(--saffron)' }}>{t('For property owners', 'لملاك العقارات')}</span>
              <h2 className="h2">{t('Have a property? Let’s help you find the right tenants.', 'عندك عقار؟ خلينا نساعدك تلاقي السكان المناسبين.')}</h2>
              <p style={{ color: '#cfd8d4', fontSize: 17 }}>{t('List your apartment, room, or shared accommodation and connect with students looking for their next home.', 'اعرض شقتك أو أوضتك أو سكنك المشترك، واتواصل مع طلبة بيدوروا على بيتهم الجديد.')}</p>
              <div className="owner-list">
                <span><Icon name="check" />{t('List rooms and beds separately', 'اعرض الأوض والسراير كل واحدة لوحدها')}</span>
                <span><Icon name="check" />{t('Get a Verified badge after review', 'خد علامة «متوثق» بعد المراجعة')}</span>
                <span><Icon name="check" />{t('Manage requests in one place', 'تابع كل الطلبات من مكان واحد')}</span>
              </div>
              <div><Link href={href('/signup?role=owner')} className="btn btn-primary btn-lg">{t('List Your Property', 'اعرض عقارك')}<Icon name="arrowR" size="sm" /></Link></div>
            </div>
            <div className="owner-img"><img src={imgSrc('keys')} alt={t('Keys handed over at an apartment door', 'تسليم مفاتيح على باب شقة')} loading="lazy" /></div>
          </div>
        </div>
      </section>

      {faqs.length > 0 && <section className="section" id="faq" style={{ paddingTop: 0 }}>
        <div className="container">
          <SecHead eyebrow={t('FAQ', 'أسئلة شائعة')} title={t('Questions, answered.', 'أسئلتك، ليها إجابة.')} n="09"
            action={<Link href={href('/contact')} className="btn btn-outline"><Icon name="chat" size="sm" />{t('Contact support', 'كلم الدعم')}</Link>} />
          <div className="bfaq">
            <Faq items={faqs.slice(0, 3)} />
            <Faq items={faqs.slice(3)} defaultOpen={-1} />
          </div>
        </div>
      </section>}
    </>
  );
}
