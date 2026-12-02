'use client';

/* Reviews & ratings — moderation (design ROUTES.reviews + ACT.revOpen / revSet). */
import Link from 'next/link';
import { useState } from 'react';
import { sum } from '@/lib/admin/api';
import { REV_ST } from '@/lib/admin/labels';
import type { Review, ReviewStatus } from '@/lib/admin/types';
import { L } from '@/lib/i18n';
import { Icon } from '@/components/Icon';
import { Overlay, PageHead, StatCard, StatusPill, Stars } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { DataTable } from '../DataTable';
import { KV, MockTag, UserLink } from '../ui';
import { AdminPropCell, useOpenParam, useOpsQuery } from './shared';

export function ReviewsScreen() {
  const { t, lt, num } = useI18n();
  const { db, api, p, fmt, actions, toastMsg, confirm } = useAdmin();
  const q = useOpsQuery();
  const [openId, setOpenId] = useState<string | null>(null);
  useOpenParam(q.open, setOpenId);
  const R = db.reviews, pubd = R.filter((r) => r.status === 'published');
  const r = openId ? R.find((x) => x.id === openId) : undefined;

  const setStatus = (id: string, v: Extract<ReviewStatus, 'hidden' | 'published'>) => {
    const go = () => {
      actions.mutate((d, { log }) => {
        const x = d.reviews.find((y) => y.id === id)!; x.status = v;
        log(v === 'hidden' ? 'hide_review' : 'publish_review', v === 'hidden' ? L('Hid review', 'خبّى تقييم') : L('Published review', 'نشر تقييم'), x.id);
      });
      setOpenId(null);
      toastMsg(v === 'hidden' ? t('Review hidden', 'التقييم اتخفى') : t('Review published', 'التقييم اتنشر'));
    };
    if (v === 'hidden') {
      setOpenId(null);
      confirm({ title: t('Hide this review?', 'تخفي التقييم ده؟'), body: t('It disappears from the property page. The student is not notified.', 'هيختفي من صفحة العقار. الطالب مش هيتبلّغ.'), label: t('Hide', 'اخفي'), danger: true, onOk: go });
    } else go();
  };

  return (
    <>
      <PageHead title={t('Reviews & ratings', 'التقييمات')} sub={t('Only students with a rental record can review. Moderate reported and new reviews here.', 'الطلاب اللي ليهم عقد إيجار بس يقدروا يقيّموا. راجع التقييمات الجديدة والمتبلّغ عنها هنا.')} actions={<MockTag />} />
      <div className="stats">
        <StatCard icon="star" tone="t-saff" value={pubd.length ? num(Math.round(sum(pubd, (x) => x.rating) / pubd.length * 10) / 10) : '—'} label={t('Average rating (published)', 'متوسط التقييم (المنشور)')} />
        <StatCard icon="doc" tone="t-cedar" value={num(R.length)} label={t('All reviews', 'كل التقييمات')} />
        <StatCard icon="clock" tone="t-saff" value={num(R.filter((x) => x.status === 'pending').length)} label={t('Awaiting moderation', 'مستنية مراجعة')} />
        <StatCard icon="flag" tone="t-terra" value={num(R.filter((x) => x.status === 'reported').length)} label={t('Reported', 'متبلّغ عنها')} />
      </div>
      <DataTable<Review>
        id="revs" rows={R} rowKey={(x) => x.id} exportName="reviews" tab={q.tab}
        placeholder={t('Search review text, property, student…', 'دوّر في نص التقييم أو العقار أو الطالب…')}
        search={(x) => `${x.text.en} ${x.text.ar} ${api.prop(x.propertyId)?.name.en} ${api.prop(x.propertyId)?.name.ar} ${api.stu(x.studentId)?.name.en} ${api.stu(x.studentId)?.name.ar}`}
        tabs={[
          { value: 'all', label: t('All', 'الكل'), test: () => true },
          ...Object.entries(REV_ST).map(([k, v]) => ({ value: k, label: lt(v.label), test: (x: Review) => x.status === k })),
        ]}
        filters={[{ key: 'rating', label: t('Any rating', 'أي تقييم'), options: [5, 4, 3, 2, 1].map((n) => [String(n), '★'.repeat(n)] as [string, string]), test: (x, v) => String(x.rating) === v }]}
        dateFilter={{ label: t('Posted', 'اتنشر'), get: (x) => x.at }}
        columns={[
          { key: 'r', header: t('Rating', 'التقييم'), render: (x) => <Stars n={x.rating} size={14} />, sortValue: (x) => x.rating, csv: (x) => x.rating },
          { key: 't', header: t('Review', 'التقييم'), render: (x) => <p className="rv-txt">“{lt(x.text)}”</p>, sortValue: (x) => lt(x.text), csv: (x) => lt(x.text) },
          { key: 'p', header: t('Property · owner', 'العقار · المالك'), render: (x) => <div className="cell-sub"><b>{lt(api.prop(x.propertyId)?.name)}</b><small>{lt(api.own(x.ownerId)?.name)}</small></div>, sortValue: (x) => lt(api.prop(x.propertyId)?.name) },
          { key: 's', header: t('Student', 'الطالب'), render: (x) => lt(api.stu(x.studentId)?.name), sortValue: (x) => lt(api.stu(x.studentId)?.name) },
          { key: 'st', header: t('Moderation', 'المراجعة'), render: (x) => <StatusPill map={REV_ST} k={x.status} />, sortValue: (x) => x.status, csv: (x) => lt(REV_ST[x.status].label) },
        ]}
        onRowClick={(x) => setOpenId(x.id)}
      />
      {r && (
        <Overlay kind="drawer" onClose={() => setOpenId(null)} title={`${t('Review', 'تقييم')} · ${r.id}`}
          body={<>
            <div className="dw-sec"><Stars n={r.rating} size={18} /> <StatusPill map={REV_ST} k={r.status} /></div>
            <blockquote className="rv-q">“{lt(r.text)}”</blockquote>
            {r.reportReason && <div className="rule-b sm warn"><Icon name="flag" size="sm" /><span><b>{t('Report', 'البلاغ')}:</b> {lt(r.reportReason)}</span></div>}
            <Link href={p(`properties/${r.propertyId}`)} className="dw-prop"><AdminPropCell p={api.prop(r.propertyId)} sub="" /></Link>
            <KV rows={[
              [t('Student', 'الطالب'), <UserLink key="s" u={api.stu(r.studentId)} sub="" />],
              [t('Owner', 'المالك'), <UserLink key="o" u={api.own(r.ownerId)} sub="" />],
              [t('Posted', 'اتنشر'), fmt.fdate(r.at.slice(0, 10))],
              [t('Verified stay', 'إقامة مؤكدة'), <><Icon name="check" size="xs" /> {api.rental(r.rentalId)?.ref}</>],
            ]} />
          </>}
          foot={<>
            {r.status !== 'hidden' && <button type="button" className="btn btn-ghost" onClick={() => setStatus(r.id, 'hidden')}><Icon name="eyeOff" size="sm" />{t('Hide', 'اخفي')}</button>}
            {r.status !== 'published' && <button type="button" className="btn btn-primary" onClick={() => setStatus(r.id, 'published')}><Icon name="check" size="sm" />{t('Publish', 'انشر')}</button>}
          </>}
        />
      )}
    </>
  );
}
