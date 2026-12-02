'use client';

import Link from 'next/link';
import { useI18n } from '@/components/providers/AppProvider';

/** Branded 404, rendered inside the site layout (prototype `pageNotFound`). */
export function NotFound() {
  const { t, href } = useI18n();
  return (
    <section className="section">
      <title>{`${t('Page not found', 'الصفحة مش موجودة')} · MAKANZA`}</title>
      <div className="container empty" style={{ maxWidth: 640 }}>
        <svg className="empty-art" viewBox="0 0 120 96" aria-hidden="true">
          <path d="M10 44 60 8l50 36" fill="none" style={{ stroke: 'var(--terracotta)' }} strokeWidth="5" />
          <path d="M26 90V50l34 30 34-30v40" fill="none" style={{ stroke: 'var(--cedar)' }} strokeWidth="5" />
        </svg>
        <h1 className="h2">{t('This page has moved out', 'الصفحة دي عزّلت')}</h1>
        <p className="muted" style={{ margin: '10px 0 20px' }}>{t('We couldn’t find what you were looking for.', 'ملقيناش اللي بتدور عليه.')}</p>
        <Link href={href('/')} className="btn btn-primary">{t('Back home', 'رجوع للرئيسية')}</Link>
      </div>
    </section>
  );
}
