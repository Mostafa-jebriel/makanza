'use client';

/* ==========================================================
   Student review form (2.3 / D70, matrix 6.07) on the rental detail page.
   `POST /reviews` (property or its owner, active/ended rental only), `PATCH /reviews/{id}`, `DELETE /reviews/{id}`.
   Own reviews come from `GET /reviews`; a failed load is shown, never treated as "no review".
   ========================================================== */
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Field, Stars } from '@/components/portal/ui';
import { usePortal } from '@/components/portal/StudentPortal';
import { ApiError } from '@/lib/api/client';
import { createReview, deleteReview, ownReviews, updateReview, type ApiOwnReview } from '@/lib/api/portal';
import type { Rental } from '@/lib/student/types';

type Subject = { type: 'property' | 'user'; id: number; label: string };
const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.field() ?? e.message : fallback);

export function RentalReviews({ r }: { r: Rental }) {
  const { t } = useI18n();
  const [mine, setMine] = useState<ApiOwnReview[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    ownReviews().then((all) => setMine(all.filter((x) => x.rental_id === Number(r.id))), (e) => setErr(errText(e, t('Your reviews could not be loaded.', 'معرفناش نحمّل تقييماتك.'))));
  }, [r.id, t]);
  useEffect(() => { load(); }, [load]);

  const subjects: Subject[] = [
    ...(r.propertyApiId ? [{ type: 'property' as const, id: r.propertyApiId, label: t('The place', 'المكان') }] : []),
    ...(r.ownerApiId ? [{ type: 'user' as const, id: r.ownerApiId, label: t('Your landlord', 'المالك') }] : []),
  ];
  if (!subjects.length) return null;

  return (
    <section className="c">
      <div className="c-h"><div><h2>{t('Your reviews', 'تقييماتك')}</h2><p>{t('Reviews are published right away and can be moderated by MAKANZA.', 'التقييمات بتتنشر على طول وممكن مكانزا تراجعها.')}</p></div></div>
      <div className="c-b">
        {err ? (
          <div className="notice" role="alert"><Icon name="alert" /><span style={{ flex: 1 }}>{err}</span><button type="button" className="btn btn-outline btn-sm" onClick={load}>{t('Try again', 'حاول تاني')}</button></div>
        ) : mine === null ? (
          <p className="muted-s" role="status">{t('Loading…', 'جاري التحميل…')}</p>
        ) : subjects.map((s) => (
          <ReviewItem key={s.type} r={r} s={s} review={mine.find((x) => x.reviewable_type === s.type && x.reviewable_id === s.id)} onChange={load} />
        ))}
      </div>
    </section>
  );
}

function ReviewItem({ r, s, review, onChange }: { r: Rental; s: Subject; review?: ApiOwnReview; onChange: () => void }) {
  const { t } = useI18n();
  const { toast } = useApp();
  const { confirm } = usePortal();
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const start = () => { setRating(review?.rating ?? 0); setComment(review?.comment ?? ''); setErr(''); setEditing(true); };

  const save = () => {
    if (busy) return;
    if (rating < 1) { setErr(t('Choose a rating from 1 to 5 stars.', 'اختار تقييم من ١ لـ ٥ نجوم.')); return; }
    setBusy(true);
    const body = { rating, comment: comment.trim() || null };
    const call = review ? updateReview(review.id, body) : createReview({ rental_id: Number(r.id), reviewable_type: s.type, reviewable_id: s.id, ...body });
    call.then(
      () => { setBusy(false); setEditing(false); toast(review ? t('Review updated', 'التقييم اتعدّل') : t('Review published', 'التقييم اتنشر')); onChange(); },
      (e) => { setBusy(false); toast(errText(e, t('Could not save the review', 'مقدرناش نحفظ التقييم')), 'alert'); },
    );
  };
  const remove = () => {
    if (!review || busy) return;
    confirm({
      title: t('Delete this review?', 'تمسح التقييم ده؟'), body: t('It will no longer be shown. This can’t be undone.', 'مش هيظهر تاني. مينفعش ترجّعه.'),
      label: t('Delete', 'امسح'), danger: true,
      onOk: () => {
        setBusy(true);
        deleteReview(review.id).then(
          () => { setBusy(false); toast(t('Review deleted', 'التقييم اتمسح'), 'close'); onChange(); },
          (e) => { setBusy(false); toast(errText(e, t('Could not delete the review', 'مقدرناش نمسح التقييم')), 'alert'); },
        );
      },
    });
  };

  const canWrite = r.status === 'active' || r.status === 'completed';
  return (
    <div className="feed-i" style={{ display: 'block' }}>
      <b style={{ color: 'var(--cedar)' }}>{s.label}</b>
      {editing ? (
        <form className="fg" style={{ marginTop: 8 }} noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field className="full" label={t('Rating', 'التقييم')} req error={err}>
            <div className="row" role="radiogroup" aria-label={t('Rating', 'التقييم')} style={{ ['--gap' as string]: '4px' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t(`${n} stars`, `${n} نجوم`)} className="icon-btn"
                  onClick={() => { setRating(n); setErr(''); }}><Icon name="star" className={n <= rating ? '' : 'off'} /></button>
              ))}
            </div>
          </Field>
          <Field className="full" label={t('Comment (optional)', 'تعليق (اختياري)')} htmlFor={`rv-${s.type}`}>
            <textarea id={`rv-${s.type}`} className="textarea" rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <div className="full row" style={{ ['--gap' as string]: '8px' }}>
            <button type="submit" className={`btn btn-primary btn-sm ${busy ? 'is-loading' : ''}`} disabled={busy}><Icon name="check" size="sm" />{review ? t('Save', 'احفظ') : t('Publish review', 'انشر التقييم')}</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setEditing(false)}>{t('Cancel', 'إلغاء')}</button>
          </div>
        </form>
      ) : review ? (
        <div style={{ marginTop: 6 }}>
          <Stars n={review.rating} />
          {review.status !== 'published' && <small className="muted-s"> · {review.status === 'hidden' ? t('Hidden by MAKANZA', 'مخفي من مكانزا') : review.status}</small>}
          {review.comment && <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{review.comment}</p>}
          {review.status === 'published' && (
            <div className="row" style={{ ['--gap' as string]: '8px', marginTop: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={start}><Icon name="edit" size="sm" />{t('Edit', 'عدّل')}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={remove}><Icon name="trash" size="sm" />{t('Delete', 'امسح')}</button>
            </div>
          )}
        </div>
      ) : canWrite ? (
        <div style={{ marginTop: 6 }}><button type="button" className="btn btn-outline btn-sm" onClick={start}><Icon name="star" size="sm" />{t('Write a review', 'اكتب تقييم')}</button></div>
      ) : (
        <p className="muted-s" style={{ marginTop: 6 }}>{t('Reviews are possible once the rental is active or ended.', 'التقييم متاح لما الإيجار يبقى نشط أو منتهي.')}</p>
      )}
    </div>
  );
}
