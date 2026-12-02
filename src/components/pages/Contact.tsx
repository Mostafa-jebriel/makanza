import type { CSSProperties } from 'react';
import { makeI18n, type Lang } from '@/lib/i18n';
import { Icon, type IconName } from '@/components/Icon';
import { PageHero } from './PageHero';
import { ContactForm } from './ContactForm';

export function Contact({ lang }: { lang: Lang }) {
  const { t } = makeI18n(lang);
  const info: [IconName, string, string][] = [
    ['globe', 'Makanza.com', t('Website', 'الموقع')],
    ['phone', `[${t('Support phone', 'رقم الدعم')}]`, t('Placeholder — add official number', 'مكان الرقم الرسمي')],
    ['mail', `[${t('Support email', 'إيميل الدعم')}]`, t('Placeholder — add official email', 'مكان الإيميل الرسمي')],
    ['pin', t('Beni Suef, Egypt', 'بني سويف، مصر'), t('Service area', 'منطقة الخدمة')],
    ['clock', t('Sat – Thu · 10:00 – 20:00', 'السبت – الخميس · ١٠ ص – ٨ م'), t('Sample hours', 'مواعيد تجريبية')],
  ];
  return (
    <>
      <PageHero
        eyebrow={t('Contact us', 'تواصل معانا')}
        title={t('We’re here to help.', 'إحنا هنا عشان نساعدك.')}
        sub={t('Questions about a listing, a request or listing your property? Send us a message.', 'عندك سؤال عن إعلان أو طلب أو عايز تعرض عقارك؟ ابعتلنا.')}
      />
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container contact-grid">
          <div className="reveal">
            {info.map(([i, b, s], k) => (
              <div key={i} className="ci" style={k === info.length - 1 ? ({ border: 0 } as CSSProperties) : undefined}>
                <Icon name={i} />
                <div><b style={{ display: 'block' }}>{b}</b><small className="hint">{s}</small></div>
              </div>
            ))}
          </div>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
