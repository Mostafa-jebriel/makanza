'use client';

/* Property photo manager (design p-wizard.js photoManager): upload, reorder, cover, alt text and removal,
   all through `/landlord/properties/{id}/images` (INT-08). The server re-encodes and validates every image. */
import { IMAGE_MAX_PER_PROPERTY, IMAGE_MAX_PER_UPLOAD, checkImageFiles, deleteImage, reorderImages, setCoverImage, updateImageAlt, uploadImages } from '@/lib/api/owner';
import { ApiError } from '@/lib/api/client';
import { useState } from 'react';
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
  const [altFor, setAltFor] = useState<string | null>(null);
  const [altDraft, setAltDraft] = useState('');
  const [altBusy, setAltBusy] = useState(false);

  const list = p.photos;
  const coverId = p.coverPhotoId;
  const setList = (l: Photo[]) => actions.mutate((d) => { const x = d.properties.find((q) => q.id === p.id); if (x) { x.photos = l; x.updatedAt = OWNER_TODAY; } });
  const setCover = (id: string | undefined) => actions.mutate((d) => { const x = d.properties.find((q) => q.id === p.id); if (x) x.coverPhotoId = id; });

  const move = (id: string, v: number) => {
    const i = list.findIndex((x) => x.id === id), j = i + v * (isAr ? -1 : 1);
    if (j < 0 || j >= list.length) return;
    const l = list.slice(); [l[i], l[j]] = [l[j], l[i]]; setList(l); saveOrder(l);
  };
  const pid = Number(p.id);
  const apiErr = (e: unknown) => toast(e instanceof ApiError ? e.field() ?? e.message : t('Could not update the photos', 'مقدرناش نحدّث الصور'), 'alert');
  /** Persist the current order (`PUT …/images/order` needs every image id). */
  const saveOrder = (l: Photo[]) => { if (l.every((x) => /^\d+$/.test(x.id))) actions.remote(reorderImages(pid, l.map((x) => Number(x.id)))).catch(apiErr); };
  const cover = (id: string) => { setCover(id); actions.remote(setCoverImage(pid, Number(id))).then(() => toast(t('Cover photo updated', 'صورة الغلاف اتغيرت'), 'star'), apiErr); };
  const del = (id: string) => {
    const l = list.filter((x) => x.id !== id);
    actions.mutate((d) => {
      const x = d.properties.find((q) => q.id === p.id); if (!x) return;
      x.photos = l; x.updatedAt = OWNER_TODAY;
      if (x.coverPhotoId === id) x.coverPhotoId = l[0]?.id;
    });
    actions.remote(deleteImage(pid, Number(id))).then(() => toast(t('Photo removed', 'الصورة اتشالت'), 'trash'), apiErr);
  };
  const reorder = (from: string, to: string) => {
    const l = list.slice(); const a = l.findIndex((x) => x.id === from), b = l.findIndex((x) => x.id === to);
    if (a < 0 || b < 0) return;
    const [m] = l.splice(a, 1); l.splice(b, 0, m); setList(l); saveOrder(l);
  };

  /** Upload to `POST /landlord/properties/{id}/images` (re-encoded and validated by the backend). */
  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const { ok, rejected } = checkImageFiles(files);
    if (rejected) toast(t(`${rejected} file(s) skipped — use JPG, PNG or WebP up to 5 MB`, `${num(rejected)} ملف اتشال — استخدم JPG أو PNG أو WebP لحد ٥ ميجا`), 'alert');
    if (!ok.length) return;
    const imgs = ok.slice(0, IMAGE_MAX_PER_UPLOAD);
    if (ok.length > imgs.length) toast(t(`Only ${IMAGE_MAX_PER_UPLOAD} photos can be uploaded at once — the rest were skipped`, `ينفع ترفع ${num(IMAGE_MAX_PER_UPLOAD)} صورة بس في المرة — الباقي اتشال`), 'alert');
    const ph: Photo = { id: `up-${Date.now().toString(36)}`, src: URL.createObjectURL(imgs[0]), progress: 50 };
    setPending((s) => [...s, ph]);
    actions.remote(uploadImages(pid, imgs))
      .then(() => toast(t(imgs.length === 1 ? 'Photo uploaded' : `${imgs.length} photos uploaded`, imgs.length === 1 ? 'الصورة اترفعت' : `${num(imgs.length)} صور اترفعت`), 'image'), apiErr)
      .finally(() => { setPending((s) => s.filter((x) => x.id !== ph.id)); URL.revokeObjectURL(ph.src); });
  };

  /** Alt text (`PATCH …/images/{id}`), shown to screen-reader users on the listing. */
  const openAlt = (ph: Photo) => { setAltFor(ph.id); setAltDraft(ph.alt ?? ''); };
  const saveAlt = () => {
    if (!altFor) return;
    setAltBusy(true);
    actions.remote(updateImageAlt(pid, Number(altFor), altDraft))
      .then(() => { setAltFor(null); toast(t('Photo description saved', 'وصف الصورة اتحفظ'), 'check'); }, apiErr)
      .finally(() => setAltBusy(false));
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
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <Icon name="upload" /><b style={{ color: 'var(--cedar)' }}>{t('Drop photos here or click to upload', 'اسحب الصور هنا أو دوس للرفع')}</b>
        <span className="muted-s">{t(`JPG, PNG or WebP · up to 5 MB each · at least 800×600 · up to ${IMAGE_MAX_PER_PROPERTY} photos per property`, `JPG أو PNG أو WebP · لحد ٥ ميجا للصورة · ٨٠٠×٦٠٠ على الأقل · لحد ${num(IMAGE_MAX_PER_PROPERTY)} صورة للعقار`)}</span>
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
                <img src={ph.src} alt={ph.alt ?? ''} />
                <span className="num-b num">{num(i + 1)}</span>
                {ph.id === coverId && <span className="badge badge-verified cover-b"><Icon name="star" />{t('Cover', 'الغلاف')}</span>}
                {busy ? (
                  <div className="prog"><span className="num">{num(Math.round(ph.progress!))}%</span><i style={{ width: `${ph.progress}%` }} /></div>
                ) : (
                  <div className="acts">
                    <button type="button" onClick={() => move(ph.id, -1)} aria-label={t('Move earlier', 'قدّم')} disabled={i === 0}><Icon name="arrowL" /></button>
                    <button type="button" onClick={() => move(ph.id, 1)} aria-label={t('Move later', 'أخّر')} disabled={i >= list.length - 1}><Icon name="arrowR" /></button>
                    <button type="button" onClick={() => cover(ph.id)} aria-label={t('Set as cover', 'اجعلها غلاف')} title={t('Set as cover', 'اجعلها غلاف')}><Icon name="star" /></button>
                    <button type="button" onClick={() => openAlt(ph)} aria-label={t('Photo description', 'وصف الصورة')} title={ph.alt ? ph.alt : t('Add a description', 'ضيف وصف')}><Icon name="edit" /></button>
                    <button type="button" onClick={() => del(ph.id)} aria-label={t('Remove', 'شيل')} style={{ color: 'var(--rust)' }}><Icon name="trash" /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : <p className="muted-s">{t('No photos yet.', 'لسه مفيش صور.')}</p>}
      {altFor && list.some((x) => x.id === altFor) && (
        <form className="stack" style={{ ['--gap' as string]: '8px' }} onSubmit={(e) => { e.preventDefault(); saveAlt(); }}>
          <label htmlFor="ph-alt"><b>{t(`Description of photo ${list.findIndex((x) => x.id === altFor) + 1}`, `وصف الصورة ${num(list.findIndex((x) => x.id === altFor) + 1)}`)}</b></label>
          <input id="ph-alt" className="input" maxLength={190} value={altDraft} autoFocus onChange={(e) => setAltDraft(e.target.value)}
            placeholder={t('e.g. Bright bedroom with a desk by the window', 'مثلاً: أوضة نوم منورة فيها مكتب جنب الشباك')} />
          <span className="muted-s">{t('Read aloud to blind and low-vision visitors. Leave empty to remove it.', 'بيتقري للزوار المكفوفين وضعاف النظر. سيبه فاضي عشان تشيله.')}</span>
          <div className="row" style={{ ['--gap' as string]: '8px' }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={altBusy}>{altBusy ? t('Saving…', 'جاري الحفظ…') : t('Save', 'احفظ')}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAltFor(null)} disabled={altBusy}>{t('Cancel', 'إلغاء')}</button>
          </div>
        </form>
      )}
    </div>
  );
}
