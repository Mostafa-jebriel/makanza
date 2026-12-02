'use client';

/* Property photo manager (design p-wizard.js photoManager + phMove/phCover/phDel + drag & drop + simulateUpload).
   Uploads are local previews only (FileReader) with a fake progress bar; keep the {id, src, progress} shape
   when replacing with real storage uploads. */
import { useEffect, useRef, useState } from 'react';
import { OWNER_TODAY } from '@/lib/owner/api';
import type { OwnerProperty, Photo } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useOwner } from '@/components/owner/OwnerPortal';

export function PhotoManager({ p }: { p: OwnerProperty }) {
  const { t, num, isAr } = useI18n();
  const { toast } = useApp();
  const { actions } = useOwner();
  const [pending, setPending] = useState<Photo[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [dropOver, setDropOver] = useState(false);
  const timers = useRef<ReturnType<typeof setInterval>[]>([]);
  useEffect(() => () => timers.current.forEach(clearInterval), []);

  const list = p.photos;
  const coverId = p.coverPhotoId;
  const setList = (l: Photo[]) => actions.mutate((d) => { const x = d.properties.find((q) => q.id === p.id); if (x) { x.photos = l; x.updatedAt = OWNER_TODAY; } });
  const setCover = (id: string | undefined) => actions.mutate((d) => { const x = d.properties.find((q) => q.id === p.id); if (x) x.coverPhotoId = id; });

  const move = (id: string, v: number) => {
    const i = list.findIndex((x) => x.id === id), j = i + v * (isAr ? -1 : 1);
    if (j < 0 || j >= list.length) return;
    const l = list.slice(); [l[i], l[j]] = [l[j], l[i]]; setList(l);
  };
  const cover = (id: string) => { setCover(id); toast(t('Cover photo updated', 'صورة الغلاف اتغيرت'), 'star'); };
  const del = (id: string) => {
    const l = list.filter((x) => x.id !== id);
    actions.mutate((d) => {
      const x = d.properties.find((q) => q.id === p.id); if (!x) return;
      x.photos = l; x.updatedAt = OWNER_TODAY;
      if (x.coverPhotoId === id) x.coverPhotoId = l[0]?.id;
    });
    toast(t('Photo removed', 'الصورة اتشالت'), 'trash');
  };
  const reorder = (from: string, to: string) => {
    const l = list.slice(); const a = l.findIndex((x) => x.id === from), b = l.findIndex((x) => x.id === to);
    if (a < 0 || b < 0) return;
    const [m] = l.splice(a, 1); l.splice(b, 0, m); setList(l);
  };

  const upload = (files: FileList | null) => {
    if (!files) return;
    [...files].filter((f) => f.type.startsWith('image/')).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const ph: Photo = { id: `ph-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, src: String(reader.result), progress: 0 };
        setPending((s) => [...s, ph]);
        let prog = 0;
        const tm = setInterval(() => {
          prog = Math.min(100, prog + 8 + Math.random() * 18);
          if (prog >= 100) {
            clearInterval(tm);
            setPending((s) => s.filter((x) => x.id !== ph.id));
            actions.mutate((d) => {
              const x = d.properties.find((q) => q.id === p.id); if (!x) return;
              x.photos = [...x.photos, { id: ph.id, src: ph.src }]; x.updatedAt = OWNER_TODAY;
              if (!x.coverPhotoId) x.coverPhotoId = ph.id;
            });
            toast(t('Photo uploaded (stored locally for this demo)', 'الصورة اترفعت (محفوظة محلياً للتجربة)'), 'image');
          } else setPending((s) => s.map((x) => (x.id === ph.id ? { ...x, progress: prog } : x)));
        }, 180);
        timers.current.push(tm);
      };
      reader.readAsDataURL(file);
    });
  };

  const all = [...list, ...pending];
  return (
    <div className="stack" style={{ ['--gap' as string]: '16px' }}>
      <label
        className={`drop ${dropOver ? 'is-over' : ''}`}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropOver(true); } }}
        onDragLeave={() => setDropOver(false)}
        onDrop={(e) => { setDropOver(false); if (e.dataTransfer.files.length) { e.preventDefault(); upload(e.dataTransfer.files); } }}
      >
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <Icon name="upload" /><b style={{ color: 'var(--cedar)' }}>{t('Drop photos here or click to upload', 'اسحب الصور هنا أو دوس للرفع')}</b>
        <span className="muted-s">{t('JPG or PNG · up to 10 MB each · at least one photo per room recommended', 'JPG أو PNG · لحد ١٠ ميجا للصورة · يفضل صورة لكل أوضة')}</span>
        <span className="btn btn-outline btn-sm" style={{ pointerEvents: 'none' }}><Icon name="image" size="sm" />{t('Choose files', 'اختار صور')}</span>
      </label>
      {all.length ? (
        <div className="photos">
          {all.map((ph, i) => {
            const busy = ph.progress !== undefined && ph.progress < 100;
            return (
              <div
                key={ph.id}
                className={`photo-t ${ph.id === coverId ? 'is-cover' : ''} ${overId === ph.id ? 'drag-over' : ''}`}
                draggable={!busy}
                tabIndex={0}
                aria-label={`${t('Photo', 'صورة')} ${i + 1}`}
                onDragStart={(e) => { setDragId(ph.id); e.dataTransfer.effectAllowed = 'move'; }}
                onDragOver={(e) => { if (dragId) { e.preventDefault(); setOverId(ph.id); } }}
                onDragLeave={() => setOverId((o) => (o === ph.id ? null : o))}
                onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== ph.id) reorder(dragId, ph.id); setDragId(null); setOverId(null); }}
                onDragEnd={() => { setDragId(null); setOverId(null); }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.src} alt="" />
                <span className="num-b num">{num(i + 1)}</span>
                {ph.id === coverId && <span className="badge badge-verified cover-b"><Icon name="star" />{t('Cover', 'الغلاف')}</span>}
                {busy ? (
                  <div className="prog"><span className="num">{num(Math.round(ph.progress!))}%</span><i style={{ width: `${ph.progress}%` }} /></div>
                ) : (
                  <div className="acts">
                    <button type="button" onClick={() => move(ph.id, -1)} aria-label={t('Move earlier', 'قدّم')} disabled={i === 0}><Icon name="arrowL" /></button>
                    <button type="button" onClick={() => move(ph.id, 1)} aria-label={t('Move later', 'أخّر')} disabled={i >= list.length - 1}><Icon name="arrowR" /></button>
                    <button type="button" onClick={() => cover(ph.id)} aria-label={t('Set as cover', 'اجعلها غلاف')} title={t('Set as cover', 'اجعلها غلاف')}><Icon name="star" /></button>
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
