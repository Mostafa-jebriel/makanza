'use client';

/* Reviews & ratings — moderation (matrix 6.11, task 3.1 / D71). Live API:
   GET /admin/reviews (+ ?filter[reported]=1 to mark reviews with abuse reports),
   POST /admin/reviews/{id}/hide {reason ≤500} (published only), POST …/restore (hidden only),
   DELETE /admin/reviews/{id} (moderator delete). Backend statuses: published | hidden. */
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { adminReviews, deleteReview, hideReview, restoreReview, type ApiAdminReview } from '@/lib/api/admin';
import { REV_API_ST, ABUSE_TARGET } from '@/lib/admin/labels';
import { Icon } from '@/components/Icon';
import { Overlay, PageHead, Pill, StatCard, StatusPill, Stars } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV } from '../ui';
import { useOpenParam, useOpsQuery } from './shared';
import { LiveState, TextPrompt, apiErrText, day, useLive, useStaff } from './live';

type Row = ApiAdminReview & { reported: boolean };

export function ReviewsScreen() {
  const { t, lt, num } = useI18n();
  const { p, fmt, toastMsg, confirm } = useAdmin();
  const { has } = useStaff();
  const canMod = has('reviews.moderate');
  const q = useOpsQuery();
  const load = useCallback(async (): Promise<Row[]> => {
    const [all, reported] = await Promise.all([adminReviews(), adminReviews({ reported: true })]);
    const rep = new Set(reported.map((r) => r.id));
    return all.map((r) => ({ ...r, reported: rep.has(r.id) }));
  }, []);
  const live = useLive<Row>(load);
  const [openId, setOpenId] = useState<number | null>(null);
  const [hiding, setHiding] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useOpenParam(q.open, (id) => setOpenId(Number(id) || null));
  const R = live.rows, pubd = R.filter((r) => r.status === 'published');
  const r = openId != null ? R.find((x) => x.id === openId) : undefined;
  const keep = (x: ApiAdminReview) => live.replace({ ...x, reported: R.find((y) => y.id === x.id)?.reported ?? false });

  const restore = async (id: number) => {
    setBusy(true);
    try { keep(await restoreReview(id)); toastMsg(t('Review published again', 'التقييم اتنشر تاني')); }
    catch (e) { toastMsg(apiErrText(e, t('Could not restore the review', 'معرفناش نرجّع التقييم')), 'alert'); }
    finally { setBusy(false); }
  };
  const remove = (id: number) => confirm({
    title: t('Delete this review?', 'تمسح التقييم ده؟'),
    body: t('The review is removed for everyone. This is recorded in the audit log.', 'التقييم هيتشال عند الكل. ده بيتسجّل في سجل النشاط.'),
    label: t('Delete', 'امسح'), danger: true,
    onOk: async () => {
      try { await deleteReview(id); live.remove(id); setOpenId(null); toastMsg(t('Review deleted', 'التقييم اتمسح')); }
      catch (e) { toastMsg(apiErrText(e, t('Could not delete the review', 'معرفناش نمسح التقييم')), 'alert'); }
    },
  });
  const target = (x: Row) => `${lt(ABUSE_TARGET[x.reviewable_type])} #${x.reviewable_id}`;

  return (
    <>
      <PageHead title={t('Reviews & ratings', 'التقييمات')} sub={t('Only students with a rental record can review. Hide, restore or delete reviews here; reviews with abuse reports are marked.', 'الطلاب اللي ليهم عقد إيجار بس يقدروا يقيّموا. اخفي أو رجّع أو امسح التقييمات من هنا؛ التقييمات المتبلّغ عنها متعلّمة.')} />
      <LiveState live={live}>
        <div className="stats">
          <StatCard icon="star" tone="t-saff" value={pubd.length ? num(Math.round(pubd.reduce((s, x) => s + x.rating, 0) / pubd.length * 10) / 10) : '—'} label={t('Average rating (published)', 'متوسط التقييم (المنشور)')} />
          <StatCard icon="doc" tone="t-cedar" value={num(R.length)} label={t('All reviews', 'كل التقييمات')} />
          <StatCard icon="eyeOff" tone="t-saff" value={num(R.filter((x) => x.status === 'hidden').length)} label={t('Hidden', 'مخفية')} />
          <StatCard icon="flag" tone="t-terra" value={num(R.filter((x) => x.reported).length)} label={t('With abuse reports', 'عليها بلاغات')} />
        </div>
        <DataTable<Row>
          id="revs" rows={R} rowKey={(x) => String(x.id)} exportName="reviews" tab={q.tab}
          placeholder={t('Search review text or author…', 'دوّر في نص التقييم أو الكاتب…')}
          search={(x) => `${x.id} ${x.comment ?? ''} ${x.author?.name ?? ''}`}
          tabs={[
            { value: 'all', label: t('All', 'الكل'), test: () => true },
            { value: 'reported', label: t('Reported', 'متبلّغ عنها'), test: (x) => x.reported },
            ...Object.entries(REV_API_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (x: Row) => x.status === k })),
          ]}
          filters={[
            { key: 'rating', label: t('Any rating', 'أي تقييم'), options: [5, 4, 3, 2, 1].map((n) => [String(n), '★'.repeat(n)] as [string, string]), test: (x, v) => String(x.rating) === v },
            { key: 'type', label: t('Any target', 'أي نوع'), options: [['property', lt(ABUSE_TARGET.property)], ['user', lt(ABUSE_TARGET.user)]], test: (x, v) => x.reviewable_type === v },
          ]}
          dateFilter={{ label: t('Posted', 'اتنشر'), get: (x) => day(x.created_at) }}
          columns={[
            { key: 'r', header: t('Rating', 'التقييم'), render: (x) => <Stars n={x.rating} size={14} />, sortValue: (x) => x.rating, csv: (x) => x.rating },
            { key: 't', header: t('Review', 'التقييم'), render: (x) => <p className="rv-txt">{x.comment ? `“${x.comment}”` : <span className="muted-s">{t('(no text)', '(من غير نص)')}</span>}</p>, sortValue: (x) => x.comment ?? '', csv: (x) => x.comment ?? '' },
            { key: 'p', header: t('About', 'عن'), render: (x) => target(x), sortValue: (x) => `${x.reviewable_type}${x.reviewable_id}`, csv: target },
            { key: 's', header: t('Author', 'الكاتب'), render: (x) => x.author?.name ?? '—', sortValue: (x) => x.author?.name ?? '' },
            { key: 'at', header: t('Posted', 'اتنشر'), render: (x) => <span className="muted-s">{fmt.fdate(day(x.created_at))}</span>, sortValue: (x) => x.created_at, csv: (x) => x.created_at },
            { key: 'st', header: t('Status', 'الحالة'), render: (x) => <><StatusPill map={REV_API_ST} k={x.status} />{x.reported && <> <Pill tone="danger" dot={false}>{t('Reported', 'متبلّغ عنه')}</Pill></>}</>, sortValue: (x) => x.status, csv: (x) => lt(REV_API_ST[x.status]?.label) },
          ]}
          onRowClick={(x) => setOpenId(x.id)}
        />
      </LiveState>
      {r && hiding == null && (
        <Overlay kind="drawer" onClose={() => setOpenId(null)} title={`${t('Review', 'تقييم')} #${r.id}`}
          body={<>
            <div className="dw-sec"><Stars n={r.rating} size={18} /> <StatusPill map={REV_API_ST} k={r.status} /> {r.reported && <Pill tone="danger" dot={false}>{t('Reported', 'متبلّغ عنه')}</Pill>}</div>
            <blockquote className="rv-q">{r.comment ? `“${r.comment}”` : t('(no text)', '(من غير نص)')}</blockquote>
            {r.reported && <div className="rule-b sm warn"><Icon name="flag" size="sm" /><span>{t('This review has abuse reports.', 'التقييم ده عليه بلاغات.')} <Link className="link" href={p('reports')}>{t('Open reports', 'افتح البلاغات')}</Link></span></div>}
            <KV rows={[
              [t('Author', 'الكاتب'), r.author?.name ?? '—'],
              [t('About', 'عن'), target(r)],
              [t('Rental', 'الإيجار'), r.rental_id ? `#${r.rental_id}` : '—'],
              [t('Posted', 'اتنشر'), fmt.fdate(day(r.created_at))],
            ]} />
            {!canMod && <p className="muted-s">{t('Your role can view reviews but not moderate them.', 'دورك يقدر يشوف التقييمات بس مايقدرش يعدّل عليها.')}</p>}
          </>}
          foot={canMod ? <>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => remove(r.id)}><Icon name="trash" size="sm" />{t('Delete', 'امسح')}</button>
            {r.status === 'published' && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setHiding(r.id)}><Icon name="eyeOff" size="sm" />{t('Hide', 'اخفي')}</button>}
            {r.status === 'hidden' && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => restore(r.id)}><Icon name="check" size="sm" />{t('Publish again', 'انشر تاني')}</button>}
          </> : undefined}
        />
      )}
      {hiding != null && (
        <TextPrompt title={t('Hide this review?', 'تخفي التقييم ده؟')} body={t('It disappears from public pages. The reason is saved in the audit log.', 'هيختفي من الصفحات العامة. السبب بيتسجّل في سجل النشاط.')}
          label={t('Reason', 'السبب')} required max={500} okLabel={t('Hide', 'اخفي')} danger
          onClose={() => setHiding(null)}
          onSubmit={async (reason) => {
            try { keep(await hideReview(hiding, reason)); toastMsg(t('Review hidden', 'التقييم اتخفى')); return null; }
            catch (e) { return apiErrText(e, t('Could not hide the review', 'معرفناش نخفي التقييم')); }
          }} />
      )}
    </>
  );
}
