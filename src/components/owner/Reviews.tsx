'use client';

/* Reviews & ratings (design B2 p-more.js ROUTES.reviews): rating summary + per-review owner response. */
import { useCallback, useRef, useState } from 'react';
import { OWNER_TODAY } from '@/lib/owner/api';
import type { Review } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { Avatar, avIndex, EmptyState, Field, Overlay, PageHead, Stars, useFakeLoad } from '@/components/portal/ui';
import { useOwner } from './OwnerPortal';

export function Reviews() {
  const { t, num, lt } = useI18n();
  const { db, api, fmt } = useOwner();
  const [editing, setEditing] = useState<string | null>(null);
  const close = useCallback(() => setEditing(null), []);

  const l = db.reviews.slice().sort((a, b) => b.date.localeCompare(a.date));
  const avg = l.reduce((s, r) => s + r.rating, 0) / (l.length || 1);
  const cur = editing ? db.reviews.find((r) => r.id === editing) : undefined;

  return (
    <>
      <PageHead
        title={t('Reviews & Ratings', 'التقييمات')}
        sub={t('What tenants say about your properties. A short, kind reply builds trust with future students.', 'رأي السكان في عقاراتك. رد قصير ولطيف بيبني ثقة مع الطلبة الجايين.')}
      />
      {!l.length ? (
        <section className="c">
          <EmptyState title={t('No reviews yet', 'مفيش تقييمات لسه')} body={t('Tenants can review a property after they’ve lived there. Their reviews will show up here.', 'السكان يقدروا يقيّموا العقار بعد ما يسكنوا فيه. التقييمات هتظهر هنا.')} />
        </section>
      ) : (
        <div className="grid-2 grid-side">
          <section className="c c-b" style={{ padding: 24 }}>
            <div className="big-rating num">{num(Math.round(avg * 10) / 10)}</div>
            <div style={{ margin: '8px 0 4px' }}><Stars n={Math.round(avg)} size={20} /></div>
            <p className="muted-s">{t(`${l.length} reviews`, `${num(l.length)} تقييمات`)}</p>
            <div className="stack" style={{ ['--gap' as string]: '8px', marginTop: 18 }}>
              {[5, 4, 3, 2, 1].map((n) => {
                const c = l.filter((r) => r.rating === n).length;
                return (
                  <div key={n} className="rbar">
                    <span className="num">{num(n)}★</span>
                    <div className="bar"><i style={{ width: `${l.length ? (c / l.length) * 100 : 0}%`, background: 'var(--saffron)' }} /></div>
                    <span className="num">{num(c)}</span>
                  </div>
                );
              })}
            </div>
          </section>
          <div className="stack" style={{ ['--gap' as string]: '14px' }}>
            {l.map((r) => {
              const s = api.stu(r.studentId), pr = api.prop(r.propertyId);
              return (
                <article key={r.id} className="c rv-card">
                  <div className="row between wrap" style={{ ['--gap' as string]: '10px' }}>
                    <div className="row" style={{ ['--gap' as string]: '12px' }}>
                      {s && <Avatar initials={s.initials} size={42} i={avIndex(s.id)} />}
                      <div><b>{s ? lt(s.name) : '—'}</b><div className="muted-s">{pr ? lt(pr.name) : '—'} · {fmt.fdate(r.date)}</div></div>
                    </div>
                    <Stars n={r.rating} />
                  </div>
                  <p style={{ marginTop: 12, lineHeight: 1.65, fontSize: 15.5 }}>{lt(r.text)}</p>
                  {r.response ? (
                    <div className="rv-resp">
                      <div className="row between wrap" style={{ ['--gap' as string]: '8px' }}>
                        <b style={{ color: 'var(--cedar)', fontSize: 13 }}><Icon name="reply" size="xs" /> {t('Your response', 'ردك')} · {fmt.fdate(r.response.at)}</b>
                        <button type="button" className="link" style={{ fontSize: 13 }} onClick={() => setEditing(r.id)}><Icon name="edit" size="xs" />{t('Edit', 'تعديل')}</button>
                      </div>
                      <p style={{ marginTop: 4 }}>{r.response.text}</p>
                    </div>
                  ) : (
                    <div style={{ marginTop: 12 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(r.id)}><Icon name="reply" size="sm" />{t('Respond', 'رد')}</button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
      {cur && <ResponseForm key={cur.id} review={cur} onClose={close} />}
    </>
  );
}

function ResponseForm({ review, onClose }: { review: Review; onClose: () => void }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { actions, api } = useOwner();
  const [text, setText] = useState(review.response?.text ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [loading, run] = useFakeLoad();
  const ref = useRef<HTMLTextAreaElement>(null);
  const isEdit = !!review.response;
  const s = api.stu(review.studentId);

  const submit = () => {
    if (text.trim().length < 5) {
      setErr(t('Write a short response', 'اكتب رد قصير'));
      ref.current?.focus();
      toast(t('Write a short response', 'اكتب رد قصير'), 'alert');
      return;
    }
    run(() => {
      actions.mutate((db) => {
        const r = db.reviews.find((x) => x.id === review.id);
        if (r) r.response = { text: text.trim(), at: OWNER_TODAY };
      });
      onClose();
      // Replies have no API field or endpoint (matrix 6.10): the reply is shown on this screen only and is not published.
      toast(t('Shown on this screen only — replies to reviews can’t be published yet', 'ظاهر في الشاشة دي بس — الرد على التقييمات مينفعش يتنشر لسه'), 'info');
    });
  };

  return (
    <Overlay
      onClose={onClose}
      title={isEdit ? t('Edit your response', 'عدّل ردك') : t('Respond to review', 'رد على التقييم')}
      sub={s ? lt(s.name) : undefined}
      body={
        <>
          {/* D67: no backend for review replies — kept visible, marked not available yet. */}
          <div className="notice" style={{ marginBottom: 14 }}><Icon name="info" /><span><b>{t('Not available yet.', 'مش متاح لسه.')}</b> {t('Replies can’t be published to students yet — your reply stays on this screen only.', 'الردود مينفعش تتنشر للطلاب لسه — ردك بيفضل على الشاشة دي بس.')}</span></div>
          <blockquote className="muted" style={{ marginBottom: 14, lineHeight: 1.6 }}>“{lt(review.text)}”</blockquote>
          <Field label={t('Your response', 'ردك')} htmlFor="respText" error={err}>
            <textarea ref={ref} id="respText" className="textarea" style={{ minHeight: 110 }} value={text}
              onChange={(e) => { setText(e.target.value); if (err) setErr(null); }}
              placeholder={t('Thank the student and address any concern…', 'اشكر الطالب ورد على أي ملاحظة…')} />
          </Field>
        </>
      }
      foot={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
          <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading} onClick={submit}>
            <Icon name="send" size="sm" />{isEdit ? t('Update response', 'حدّث الرد') : t('Publish response', 'انشر الرد')}
          </button>
        </>
      }
    />
  );
}
