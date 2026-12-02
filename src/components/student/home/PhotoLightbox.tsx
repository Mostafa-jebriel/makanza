'use client';

/* Accommodation photo viewer (design main.js openLb / lbPrev / lbNext / lbClose).
   Arrow keys follow reading direction (mirrored in RTL), Escape or a backdrop click closes,
   focus goes to the close button and returns to the opener afterwards. */
import { useEffect, useRef } from 'react';
import type { ImgName } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

export function PhotoLightbox({ photos, index, onIndex, onClose }: { photos: ImgName[]; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const { t, num, isAr } = useI18n();
  const open = index !== null && photos.length > 0;
  const n = photos.length;
  const i = index ?? 0;
  const closeRef = useRef<HTMLButtonElement>(null);
  const go = (d: number) => onIndex((i + d + n) % n);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => { document.body.style.overflow = ''; opener?.focus?.(); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onIndex((i + (isAr ? -1 : 1) + n) % n);
      else if (e.key === 'ArrowLeft') onIndex((i + (isAr ? 1 : -1) + n) % n);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, i, n, isAr, onClose, onIndex]);

  return (
    <div className={`lightbox ${open ? 'is-open' : ''}`} id="lb" role="dialog" aria-modal="true" aria-label={t('Photo gallery', 'معرض الصور')} aria-hidden={!open}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {open && (
        <>
          <button ref={closeRef} type="button" className="icon-btn lb-close" onClick={onClose} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
          <button type="button" className="lb-nav lb-prev" onClick={() => go(-1)} aria-label={t('Previous', 'السابق')}><Icon name="chevL" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={i} src={imgSrc(photos[i])} alt="" />
          <button type="button" className="lb-nav lb-next" onClick={() => go(1)} aria-label={t('Next', 'التالي')}><Icon name="chevR" /></button>
          <div className="lb-count num" aria-live="polite">{num(i + 1)} / {num(n)}</div>
        </>
      )}
    </div>
  );
}
