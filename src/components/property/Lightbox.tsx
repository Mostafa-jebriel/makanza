'use client';

import { useEffect, useRef } from 'react';
import type { Listing } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

/** Full-screen photo viewer. Arrow keys follow reading direction (mirrored in RTL); Escape closes. */
export function Lightbox({ p, index, onIndex, onClose }: { p: Listing; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const { t, lt, num, isAr } = useI18n();
  const open = index !== null;
  const n = p.imgs.length;
  const closeRef = useRef<HTMLButtonElement>(null);
  const idx = index ?? 0;
  const go = (d: number) => onIndex((idx + d + n) % n);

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
      else if (e.key === 'ArrowRight') onIndex((idx + (isAr ? -1 : 1) + n) % n);
      else if (e.key === 'ArrowLeft') onIndex((idx + (isAr ? 1 : -1) + n) % n);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, idx, n, isAr, onClose, onIndex]);

  return (
    <div
      className={`lightbox ${open ? 'is-open' : ''}`}
      role="dialog" aria-modal="true" aria-label={t('Photo gallery', 'معرض الصور')} aria-hidden={!open}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {open && (
        <>
          <button ref={closeRef} type="button" className="icon-btn lb-close" onClick={onClose} aria-label={t('Close', 'إغلاق')}><Icon name="close" /></button>
          <button type="button" className="lb-nav lb-prev" onClick={() => go(-1)} aria-label={t('Previous', 'السابق')}><Icon name="chevL" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={idx} src={imgSrc(p.imgs[idx])} alt={`${lt(p.title)} — ${idx + 1}`} />
          <button type="button" className="lb-nav lb-next" onClick={() => go(1)} aria-label={t('Next', 'التالي')}><Icon name="chevR" /></button>
          <div className="lb-count num" aria-live="polite">{num(idx + 1)} / {num(n)}</div>
          <div className="lb-thumbs">
            {p.imgs.map((im, k) => (
              <button key={k} type="button" className={k === idx ? 'is-on' : ''} aria-current={k === idx} aria-label={`${t('Open photo', 'افتح الصورة')} ${num(k + 1)}`} onClick={() => onIndex(k)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imgSrc(im)} alt="" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
