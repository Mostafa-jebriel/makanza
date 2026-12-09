'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import Link from 'next/link';
import { useI18n } from '@/components/providers/AppProvider';

/** The listing could not be loaded (server or network error — a missing listing is the 404 page instead). */
export default function PropertyError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const retry = () => startTransition(() => { router.refresh(); reset(); });
  return (
    <section className="section">
      <div className="container empty" role="alert" style={{ maxWidth: 640 }}>
        <h1 className="h2">{t('We couldn’t load this place', 'معرفناش نحمّل المكان ده')}</h1>
        <p className="muted" style={{ margin: '10px 0 20px' }}>{t('Something went wrong on our side or with your connection. Please try again.', 'حصلت مشكلة عندنا أو في الاتصال. حاول تاني.')}</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={retry}>{t('Try again', 'حاول تاني')}</button>
          <Link href={href('/search')} className="btn btn-outline">{t('Explore Properties', 'اكتشف العقارات')}</Link>
        </div>
      </div>
    </section>
  );
}
