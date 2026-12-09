'use client';

/* Wizard photo manager (design B2 p-wizard.js photoManager): pick zone, thumbnails, reorder (buttons + drag & drop),
   cover selection and removal. Photos stay in the browser until the property is saved, then they are uploaded. */
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp } from '@/components/providers/AppProvider';
import type { WzPhoto } from './store';

export interface PhotoManagerProps {
  list: WzPhoto[];
  coverId: string | null;
  onFiles: (files: FileList | File[]) => void;
  /** replace the list (reorder / remove) */
  onSet: (list: WzPhoto[]) => void;
  onCover: (id: string | null) => void;
}

export function PhotoManager({ list, coverId, onFiles, onSet, onCover }: PhotoManagerProps) {
  const { i18n, toast } = useApp();
  const { t, num } = i18n;
  const input = useRef<HTMLInputElement>(null);
  const [dropOver, setDropOver] = useState(false);
  const [overId, setOverId] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);

  const move = (id: string, v: number) => {
    const i = list.findIndex((x) => x.id === id), j = i + v;
    if (j < 0 || j >= list.length) return;
    const l = list.slice(); [l[i], l[j]] = [l[j], l[i]]; onSet(l);
  };
  const del = (id: string) => {
    const l = list.filter((x) => x.id !== id); onSet(l);
    if (coverId === id) onCover(l[0]?.id ?? null);
    toast(t('Photo removed', 'الصورة اتشالت'), 'trash');
  };
  const reorder = (from: string, to: string) => {
    const l = list.slice(); const a = l.findIndex((x) => x.id === from), b = l.findIndex((x) => x.id === to);
    if (a < 0 || b < 0) return;
    const [m] = l.splice(a, 1); l.splice(b, 0, m); onSet(l);
  };

  return (
    <div className="stack" style={{ ['--gap' as string]: '16px' }}>
      <label className={`drop ${dropOver ? 'is-over' : ''}`} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropOver(true); } }}
        onDragLeave={() => setDropOver(false)}
        onDrop={(e) => { setDropOver(false); if (e.dataTransfer.files.length) { e.preventDefault(); onFiles(e.dataTransfer.files); } }}>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { if (e.target.files) onFiles(e.target.files); e.target.value = ''; }} />
        <Icon name="upload" /><b style={{ color: 'var(--cedar)' }}>{t('Drop photos here or click to upload', 'اسحب الصور هنا أو دوس للرفع')}</b>
        <span className="muted-s">{t('JPG, PNG or WebP · up to 5 MB each · at least 800×600 · up to 20 photos · uploaded when you save', 'JPG أو PNG أو WebP · لحد ٥ ميجا للصورة · ٨٠٠×٦٠٠ على الأقل · لحد ٢٠ صورة · بتترفع لما تحفظ')}</span>
        <span className="btn btn-outline btn-sm" style={{ pointerEvents: 'none' }}><Icon name="image" size="sm" />{t('Choose files', 'اختار صور')}</span>
      </label>
      {list.length ? (
        <div className="photos">
          {list.map((ph, i) => {
            const loading = ph.progress !== undefined && ph.progress < 100;
            return (
              <div key={ph.id} className={`photo-t ${ph.id === coverId ? 'is-cover' : ''} ${overId === ph.id ? 'drag-over' : ''}`} draggable={!loading} tabIndex={0}
                aria-label={`${t('Photo', 'صورة')} ${i + 1}`}
                onDragStart={(e) => { dragId.current = ph.id; e.dataTransfer.effectAllowed = 'move'; }}
                onDragOver={(e) => { if (dragId.current) { e.preventDefault(); setOverId(ph.id); } }}
                onDragLeave={() => setOverId((o) => (o === ph.id ? null : o))}
                onDrop={(e) => { setOverId(null); if (dragId.current && dragId.current !== ph.id) { e.preventDefault(); reorder(dragId.current, ph.id); } dragId.current = null; }}
                onDragEnd={() => { dragId.current = null; setOverId(null); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.src} alt="" />
                <span className="num-b num">{num(i + 1)}</span>
                {ph.id === coverId && <span className="badge badge-verified cover-b"><Icon name="star" />{t('Cover', 'الغلاف')}</span>}
                {loading ? (
                  <div className="prog"><span className="num">{num(Math.round(ph.progress!))}%</span><i style={{ width: `${ph.progress}%` }} /></div>
                ) : (
                  <div className="acts">
                    <button type="button" onClick={() => move(ph.id, -1)} aria-label={t('Move earlier', 'قدّم')} disabled={i === 0}><Icon name="arrowL" /></button>
                    <button type="button" onClick={() => move(ph.id, 1)} aria-label={t('Move later', 'أخّر')} disabled={i === list.length - 1}><Icon name="arrowR" /></button>
                    <button type="button" onClick={() => { onCover(ph.id); toast(t('Cover photo updated', 'صورة الغلاف اتغيرت'), 'star'); }}
                      aria-label={t('Set as cover', 'اجعلها غلاف')} title={t('Set as cover', 'اجعلها غلاف')}><Icon name="star" /></button>
                    <button type="button" onClick={() => del(ph.id)} aria-label={t('Remove', 'شيل')} style={{ color: 'var(--rust)' }}><Icon name="trash" /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : <p className="muted-s">{t('No photos yet.', 'لسه مفيش صور.')}</p>}
    </div>
  );
}
