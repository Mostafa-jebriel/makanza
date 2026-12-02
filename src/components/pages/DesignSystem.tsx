/* eslint-disable @next/next/no-img-element -- official vector logo files, served unmodified */
import type { CSSProperties, ReactNode } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import { byId, TYPES, type Listing } from '@/lib/data';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { BadgeVerified, FavButton, PropertyCard, PropertyCardSkeleton, RoofFrame, StatusPill } from '@/components/ui';
import { DemoStepper, ToastDemoButton, ToggleChip } from './DsInteractive';
import '@/styles/pages.css';

const gap = (v: string | number, extra?: CSSProperties) => ({ '--gap': typeof v === 'number' ? `${v}px` : v, ...extra }) as CSSProperties;

const ICON_NAMES: IconName[] = ['home', 'search', 'pin', 'cap', 'calendar', 'users', 'user', 'wallet', 'heart', 'verified', 'bed', 'bunk', 'sofa', 'building', 'door', 'wifi', 'snow', 'bolt', 'key', 'chat', 'phone', 'mail', 'bell', 'gear', 'filter', 'sliders', 'map', 'grid', 'star', 'globe', 'check', 'clock', 'doc', 'utensils', 'washer', 'book', 'shield', 'tag', 'eye', 'info', 'alert', 'sparkle', 'move', 'community', 'card', 'lock', 'share', 'camera', 'route', 'walk', 'bus', 'shop'];

function Swatch({ name, token, hex, role, use, dark }: { name: string; token: string; hex: string; role: string; use?: string; dark?: boolean }) {
  return (
    <div className="sw">
      <div className="sw-c" style={{ background: `var(--${token})`, color: dark ? 'var(--linen)' : 'var(--ink)' }}>
        <span>{name}</span><span style={{ fontSize: 12, opacity: 0.8 }}>{hex}</span>
      </div>
      <div className="sw-b"><b>{role}</b>{use}</div>
    </div>
  );
}

function Sec({ id, n, title, children }: { id: string; n: string; title: string; children: ReactNode }) {
  return (
    <section className="ds-sec" id={`ds-${id}`}>
      <div className="row" style={gap(14)}>
        <span className="num" style={{ color: 'var(--terracotta)', fontWeight: 700 }}>{n}</span>
        <h2 className="h2" style={{ fontSize: 30 }}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

export function DesignSystem({ lang }: { lang: Lang }) {
  const { t, lt } = makeI18n(lang);
  const cards = [byId('p1'), byId('p3')].filter((p): p is Listing => !!p);

  const nav: [string, string][] = [
    ['color', t('Colour', 'الألوان')], ['type', t('Typography', 'الخطوط')], ['logo', t('Logo', 'الشعار')],
    ['icons', t('Icons', 'الأيقونات')], ['buttons', t('Buttons', 'الأزرار')], ['forms', t('Forms', 'الفورمز')],
    ['cards', t('Cards', 'الكروت')], ['feedback', t('Feedback', 'الحالات')], ['tokens', t('Tokens', 'التوكنز')],
  ];

  const pairs: [string, string, string][] = [
    ['Ink / Linen', '15.6:1', t('AAA · body', 'AAA · النص الأساسي')],
    ['Cedar / Linen', '11.6:1', t('AAA · headings, buttons', 'AAA · العناوين والأزرار')],
    ['Linen / Cedar', '11.6:1', t('AAA · dark sections', 'AAA · الأقسام الغامقة')],
    ['White / Terracotta', '4.5:1', t('AA · button labels (≥15px semibold)', 'AA · كلام الأزرار (≥١٥px سيمي بولد)')],
    ['Terracotta / Linen', '4.3:1', t('AA large text only · display, icons', 'AA للنص الكبير بس · العناوين الكبيرة والأيقونات')],
    ['Rust / Linen', '5.6:1', t('AA · small coloured text', 'AA · النص الملون الصغير')],
    ['Saffron / Cedar', '5.7:1', t('AA · accents on dark', 'AA · التمييز على الغامق')],
    ['Ink / Saffron', '7.7:1', t('AAA · badges', 'AAA · الشارات')],
    ['Olive / Linen', '5.6:1', t('AA · secondary text', 'AA · النص الثانوي')],
  ];

  const typeRows: [string, ReactNode][] = [
    ['Display · Sora Bold 56', <span key="d" className="display" style={{ fontSize: 56 }}>One roof</span>],
    ['Heading · Sora Bold 40', <span key="h" className="h2" style={{ fontSize: 40 }}>Find your place</span>],
    ['Subheading · Sora SemiBold 28', <span key="s" className="h3" style={{ fontSize: 28 }}>Furnished rooms near campus</span>],
    ['Body · Inter Regular 18', <span key="b" style={{ fontSize: 18 }}>Verified listings, clear contracts and real support.</span>],
    ['Caption · Inter Medium 14', <span key="c" className="caption">Bills included · ≈ 5 min to campus</span>],
    ['Arabic · Readex Pro', <span key="a" style={{ fontFamily: 'var(--font-ar)', fontSize: 34, fontWeight: 600, color: 'var(--cedar)' }} dir="rtl">أهلاً بيك في بيتك الجديد</span>],
    ['Arabic body · Readex Pro 18', <span key="ab" style={{ fontFamily: 'var(--font-ar)', fontSize: 18 }} dir="rtl">إعلانات متوثقة، وعقود واضحة، ودعم حقيقي.</span>],
  ];

  const lockups: [string, string, string][] = [
    ['2-Stacked/makanza-stacked-full-colour.svg', t('Stacked · primary logo', 'رأسي · الشعار الأساسي'), t('Min 80px wide', 'أقل عرض ٨٠px')],
    ['3-Symbol/makanza-symbol-full-colour.svg', t('Symbol', 'الرمز'), t('Min 24px · favicon below that', 'أقل حجم ٢٤px · تحت كده favicon')],
    ['4-Wordmark/makanza-wordmark-full-colour.svg', t('Wordmark', 'الاسم المكتوب'), t('Tight horizontal spaces', 'للمساحات الأفقية الضيقة')],
  ];
  const arLockups: [string, string][] = [
    ['5-Bilingual-Arabic/makanza-bilingual-full-colour.svg', t('Bilingual · Latin first, Arabic below', 'ثنائي اللغة · اللاتيني فوق والعربي تحت')],
    ['6-Arabic-First/makanza-arabic-first-full-colour.svg', t('Arabic-first · right-to-left', 'العربي الأول · من اليمين للشمال')],
  ];
  const proposal = t('Proposal — confirm spelling', 'مقترح — لازم نأكد الإملاء');

  const tokens: [string, string, string][] = [
    ['--r-card', '16px', t('Cards, panels, images', 'الكروت والبانلز والصور')],
    ['--r-btn', '12px', t('Buttons, inputs', 'الأزرار والخانات')],
    ['--s1…s9', '4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96', t('Spacing scale', 'مقياس المسافات')],
    ['--container', '1240px', t('Max content width', 'أقصى عرض للمحتوى')],
    ['--shadow-1', '0 2px 8px -2px ink/6%', t('Resting cards', 'الكروت في الوضع العادي')],
    ['--shadow-2', '0 12px 32px -12px ink/18%', t('Hover', 'الهوفر')],
    ['--shadow-3', '0 24px 56px -16px ink/26%', t('Popovers, booking card', 'البوب أوفر وكارت الحجز')],
    ['Grid', '12-col desktop · 8 tablet · 4 mobile', t('Gutter 24 / 16', 'الفاصل ٢٤ / ١٦')],
    ['Breakpoints', '1200 · 1080 · 860 · 560', t('Laptop · tablet · mobile', 'لابتوب · تابلت · موبايل')],
    ['Touch target', '≥ 44 × 44px', t('All interactive elements', 'كل العناصر التفاعلية')],
  ];

  return (
    <>
      <section className="page-hero bg-sand50">
        <div className="container">
          <RoofFrame />
          <span className="eyebrow">MAKANZA · {t('Design System v1.0', 'نظام التصميم ١٫٠')}</span>
          <h1 className="display">{t('One roof, one language.', 'سقف واحد، لغة واحدة.')}</h1>
          <p className="lead" style={{ maxWidth: 680 }}>{t('Tokens, components and patterns behind the MAKANZA website — built directly on the Brand Guidelines v1.0.', 'التوكنز والمكونات والأنماط اللي ورا موقع مكانزا — مبنية على دليل الهوية ١٫٠.')}</p>
          <nav className="ds-nav" aria-label={t('Design system sections', 'أقسام نظام التصميم')}>
            {nav.map(([k, l]) => <a key={k} href={`#ds-${k}`} className="chip chip-sm">{l}</a>)}
          </nav>
        </div>
      </section>

      <div className="container" style={{ paddingBottom: 96 }}>
        <Sec id="color" n="01" title={t('Colour', 'الألوان')}>
          <div className="swatches">
            <Swatch name="Cedar" token="cedar" hex="#183A37" role={t('Primary · 28%', 'أساسي · ٢٨٪')} use={t('Navigation, headings, dark surfaces, structure', 'التنقل والعناوين والأسطح الداكنة')} dark />
            <Swatch name="Terracotta" token="terracotta" hex="#C4532D" role={t('Secondary · 12%', 'ثانوي · ١٢٪')} use={t('The one main action per screen, selected states', 'الأكشن الأساسي في كل شاشة والاختيار')} dark />
            <Swatch name="Saffron" token="saffron" hex="#E8A33D" role={t('Accent · 6%', 'مميز · ٦٪')} use={t('Status only: Verified, New, Available', 'للحالة بس: متوثق، جديد، متاح')} />
          </div>
          <div className="swatches sm" style={{ marginTop: 16 }}>
            <Swatch name="Ink" token="ink" hex="#13211F" role={t('Text', 'النص')} dark />
            <Swatch name="Olive Grey" token="olive" hex="#5C6660" role={t('Labels', 'التسميات')} dark />
            <Swatch name="Rust" token="rust" hex="#A8441F" role={t('Small text', 'نص صغير')} dark />
            <Swatch name="Clay" token="clay" hex="#B8A48C" role={t('Lines', 'الخطوط')} />
            <Swatch name="Sand" token="sand" hex="#EFE3D0" role={t('Panels', 'البانلز')} />
            <Swatch name="Linen" token="linen" hex="#FBF7F1" role={t('Background', 'الخلفية')} />
          </div>
          <div className="prop-bar" role="img" aria-label={t('Colour proportions: Linen & Sand 50%, Cedar 28%, Terracotta 12%, Saffron 6%, Olive Grey 4%', 'نسب الألوان: لينن وساند ٥٠٪، سيدر ٢٨٪، تيراكوتا ١٢٪، زعفران ٦٪، زيتوني رمادي ٤٪')}>
            <div style={{ flex: 50, background: 'linear-gradient(90deg,var(--linen),var(--sand))', color: 'var(--cedar)' }}>Linen &amp; Sand 50%</div>
            <div style={{ flex: 28, background: 'var(--cedar)', color: 'var(--linen)' }}>Cedar 28%</div>
            <div style={{ flex: 12, background: 'var(--terracotta)', color: 'var(--white)' }}>12%</div>
            <div style={{ flex: 6, background: 'var(--saffron)' }}>6%</div>
            <div style={{ flex: 4, background: 'var(--olive)' }} />
          </div>
          <table className="token-table" style={{ marginTop: 28 }}>
            <thead><tr><th>{t('Pair', 'الزوج')}</th><th>{t('Contrast', 'التباين')}</th><th>{t('Use', 'الاستخدام')}</th></tr></thead>
            <tbody>{pairs.map(([p, c, u]) => <tr key={p}><td>{p}</td><td><code>{c}</code></td><td>{u}</td></tr>)}</tbody>
          </table>
        </Sec>

        <Sec id="type" n="02" title={t('Typography', 'الخطوط')}>
          {typeRows.map(([k, v]) => (
            <div key={k} className="type-row">
              <span className="caption">{k}</span>
              <div style={{ fontFamily: k.startsWith('Arabic') ? 'var(--font-ar)' : 'inherit' }}>{v}</div>
            </div>
          ))}
        </Sec>

        <Sec id="logo" n="03" title={t('Logo', 'الشعار')}>
          <div className="logo-demo">
            <div style={{ background: 'var(--linen)', border: '1px solid rgba(184,164,140,.4)' }}><Logo variant="horizontal-full-colour" height={44} /></div>
            <div style={{ background: 'var(--cedar)' }}><Logo variant="horizontal-reversed" height={44} /></div>
            <div style={{ background: 'var(--terracotta)' }}><Logo variant="horizontal-white" height={44} /></div>
          </div>
          <div className="ds-lockups">
            {lockups.map(([f, h, p]) => (
              <figure key={f} className="ds-lockup">
                <img src={`/brand/logo/${f}`} alt={`MAKANZA — ${h}`} />
                <figcaption className="caption"><b style={{ display: 'block', color: 'var(--cedar)' }}>{h}</b>{p}</figcaption>
              </figure>
            ))}
          </div>
          <p className="ds-proposal"><Icon name="info" size="sm" />{t('Arabic lockups', 'الشعارات العربية')} · {proposal}</p>
          <div className="ds-lockups">
            {arLockups.map(([f, h]) => (
              <figure key={f} className="ds-lockup">
                <span className="badge badge-sample">{proposal}</span>
                <img src={`/brand/logo/${f}`} alt={`MAKANZA / مكانزا — ${h}`} />
                <figcaption className="caption">{h}</figcaption>
              </figure>
            ))}
          </div>
          <div className="grid" style={gap(16, { gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', marginTop: 20 })}>
            {([
              [t('Header', 'الهيدر'), t('Horizontal full-colour logo, 30px tall (≥120px wide).', 'الشعار الأفقي الملون، ارتفاع ٣٠px (عرض ≥١٢٠px).')],
              [t('Clear space', 'المساحة الفاضية'), t('¼ of the symbol height on every side.', 'ربع ارتفاع الرمز من كل ناحية.')],
              [t('Minimum size', 'أقل حجم'), t('Symbol 24px · horizontal 120px · stacked 80px.', 'الرمز ٢٤px · الأفقي ١٢٠px · الرأسي ٨٠px.')],
              [t('Favicon', 'الأيقونة'), t('Official simplified favicon.svg below 24px.', 'favicon.svg المبسط الرسمي تحت ٢٤px.')],
              [t('Arabic UI', 'الواجهة العربية'), t('Latin logo in product UI; bilingual lockup is a proposal.', 'الشعار اللاتيني في الواجهة؛ الشعار ثنائي اللغة لسه مقترح.')],
            ] as [string, string][]).map(([h, p]) => (
              <div key={h} className="panel"><b style={{ color: 'var(--cedar)' }}>{h}</b><p className="hint" style={{ marginTop: 6 }}>{p}</p></div>
            ))}
          </div>
        </Sec>

        <Sec id="icons" n="04" title={t('Iconography', 'الأيقونات')}>
          <p className="muted" style={{ margin: '-12px 0 20px' }}>{t('24px grid · 2px stroke · rounded ends · Cedar on light, Linen on dark, Terracotta for active only.', 'شبكة ٢٤px · خط ٢px · أطراف مدورة · سيدر على الفاتح، لينن على الغامق، تيراكوتا للنشط بس.')}</p>
          <div className="ic-grid">{ICON_NAMES.map((n) => <div key={n} className="ic-cell"><Icon name={n} />{n}</div>)}</div>
        </Sec>

        <Sec id="buttons" n="05" title={t('Buttons', 'الأزرار')}>
          <div className="ds-box stack" style={gap(20)}>
            <div className="ds-demo">
              <button type="button" className="btn btn-primary btn-lg"><Icon name="search" size="sm" />Primary · Terracotta</button>
              <button type="button" className="btn btn-cedar btn-lg">Cedar</button>
              <button type="button" className="btn btn-outline btn-lg">Outline</button>
              <button type="button" className="btn btn-ghost btn-lg">Ghost</button>
            </div>
            <div className="ds-demo">
              <button type="button" className="btn btn-primary">Default 48</button>
              <button type="button" className="btn btn-primary btn-sm">Small 40</button>
              <button type="button" className="btn btn-primary is-loading" aria-busy="true">Loading</button>
              <button type="button" className="btn btn-primary" disabled>Disabled</button>
              <button type="button" className="icon-btn" aria-label={t('Icon button', 'زرار أيقونة')}><Icon name="heart" /></button>
              <FavButton id="p1" style={{ position: 'static' }} />
            </div>
            <div className="ds-demo" style={{ background: 'var(--cedar)', padding: 20, borderRadius: 12 }}>
              <button type="button" className="btn btn-light">Light on Cedar</button>
              <button type="button" className="btn btn-outline-light">Outline light</button>
              <button type="button" className="btn btn-primary">Primary</button>
            </div>
            <p className="hint">{t('12px radius · 44px minimum touch target · one Terracotta action per screen.', 'زوايا ١٢px · أقل مساحة لمس ٤٤px · أكشن تيراكوتا واحد في الشاشة.')}</p>
          </div>
        </Sec>

        <Sec id="forms" n="06" title={t('Forms & selection', 'الفورمز والاختيار')}>
          <div className="ds-box form-grid">
            <div className="field"><label className="label" htmlFor="ds-f1">{t('Default', 'عادي')}</label><input className="input" id="ds-f1" placeholder={t('Where do you study?', 'بتدرس فين؟')} /></div>
            <div className="field is-valid"><label className="label" htmlFor="ds-f2">{t('Valid', 'صحيح')}</label><input className="input" id="ds-f2" defaultValue={t('Salma Ahmed', 'سلمى أحمد')} /></div>
            <div className="field has-error"><label className="label" htmlFor="ds-f3">{t('Error', 'غلط')}</label><input className="input" id="ds-f3" defaultValue="0123" dir="ltr" aria-invalid="true" aria-describedby="ds-f3-err" /><span className="err" id="ds-f3-err"><Icon name="alert" size="xs" />{t('Enter a valid Egyptian mobile number.', 'اكتب رقم موبايل مصري صحيح.')}</span></div>
            <div className="field"><label className="label" htmlFor="ds-f4">{t('Select', 'اختيار')}</label><select className="select" id="ds-f4"><option>{lt(TYPES.private.name)}</option></select></div>
            <div className="field"><span className="label">{t('Chips', 'الشيبس')}</span>
              <div className="fchips">
                <ToggleChip defaultOn><Icon name="bed" size="xs" />{t('Private', 'لوحدك')}</ToggleChip>
                <ToggleChip>{t('Shared', 'مشترك')}</ToggleChip>
                <ToggleChip>{t('Bills included', 'شامل الفواتير')}</ToggleChip>
              </div>
            </div>
            <div className="field"><span className="label">{t('Controls', 'عناصر التحكم')}</span>
              <div className="row wrap" style={gap(16)}>
                <label className="check"><input type="checkbox" defaultChecked />{t('Check', 'اختيار')}</label>
                <label className="check"><input type="radio" defaultChecked name="dsr" />{t('Radio', 'راديو')}</label>
                <span className="switch"><input type="checkbox" defaultChecked aria-label={t('Switch', 'سويتش')} /></span>
                <DemoStepper minusLabel={t('Decrease', 'قلّل')} plusLabel={t('Increase', 'زوّد')} minus={<Icon name="minus" size="sm" />} plus={<Icon name="plus" size="sm" />} />
              </div>
            </div>
          </div>
        </Sec>

        <Sec id="cards" n="07" title={t('Cards & badges', 'الكروت والشارات')}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', alignItems: 'start' }}>
            {cards.map((p) => <PropertyCard key={p.id} p={p} />)}
            <PropertyCardSkeleton />
          </div>
          <div className="ds-demo" style={{ marginTop: 24 }}>
            <BadgeVerified />
            <span className="badge badge-new">{t('New', 'جديد')}</span>
            <span className="badge badge-soft"><Icon name="bed" />{lt(TYPES.private.name)}</span>
            <span className="badge badge-cedar">Cedar</span>
            <span className="badge badge-sample">{t('Sample listing', 'إعلان تجريبي')}</span>
          </div>
          <div className="ds-demo" style={{ marginTop: 12 }}>
            {(['pending', 'review', 'scheduled', 'confirmed', 'declined', 'active'] as const).map((s) => <StatusPill key={s} s={s} />)}
          </div>
        </Sec>

        <Sec id="feedback" n="08" title={t('Feedback & motion', 'الحالات والحركة')}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
            <div className="ds-box stack" style={gap(12)}>
              <b style={{ color: 'var(--cedar)' }}>Toast</b>
              <ToastDemoButton>{t('Show toast', 'اعرض توست')}</ToastDemoButton>
              <div className="notice"><Icon name="info" /><span>{t('Notice · Saffron tint for important context.', 'تنبيه · خلفية زعفران فاتحة للمعلومات المهمة.')}</span></div>
              <div className="notice cedar"><Icon name="calendar" /><span>{t('Notice · Cedar tint for neutral info.', 'تنبيه · خلفية سيدر فاتحة للمعلومات العادية.')}</span></div>
            </div>
            <div className="ds-box">
              <b style={{ color: 'var(--cedar)' }}>{t('Motion', 'الحركة')}</b>
              <p className="hint" style={{ marginTop: 8 }}>{t('Ease cubic-bezier(.2,.7,.2,1). 150–250ms for UI feedback, 350–500ms for pages and sheets. Cards lift 6px on hover; heart pops with a ring; roofline draws in on hero; content reveals on scroll. Respects “reduce motion”.', 'إيز cubic-bezier(.2,.7,.2,1). ١٥٠–٢٥٠ms للتفاعل، ٣٥٠–٥٠٠ms للصفحات. الكروت بتترفع ٦px؛ القلب بينبض؛ خط السقف بيترسم في الهيرو؛ المحتوى بيظهر مع السكرول. بيحترم «تقليل الحركة».')}</p>
            </div>
            <div className="ds-box">
              <b style={{ color: 'var(--cedar)' }}>{t('Roofline motif', 'موتيف خط السقف')}</b>
              <div style={{ height: 90, marginTop: 12, borderRadius: 10, background: 'var(--cedar)', position: 'relative', overflow: 'hidden' }}><div className="roof-pattern" style={{ opacity: 0.14 }} /></div>
              <p className="hint" style={{ marginTop: 10 }}>{t('Pattern on Cedar sections; one roofline frame per layout (hero, page titles).', 'باترن في أقسام السيدر؛ إطار سقف واحد في كل صفحة.')}</p>
            </div>
          </div>
        </Sec>

        <Sec id="tokens" n="09" title={t('Tokens', 'التوكنز')}>
          <table className="token-table">
            <thead><tr><th>Token</th><th>{t('Value', 'القيمة')}</th><th>{t('Use', 'الاستخدام')}</th></tr></thead>
            <tbody>{tokens.map(([k, v, u]) => <tr key={k}><td><code>{k}</code></td><td>{v}</td><td>{u}</td></tr>)}</tbody>
          </table>
        </Sec>
      </div>
    </>
  );
}
