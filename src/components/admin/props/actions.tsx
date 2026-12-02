'use client';

/* Property review actions (design a-main.js propApprove/Ok, propReject/Ok, propSuspend/Ok, propReinstate, propReopen, photo). */
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { L } from '@/lib/i18n';
import { TODAY } from '@/lib/admin/dates';
import type { ImgName } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { ReasonModal } from './common';

export function usePropActions() {
  const { t, num } = useI18n();
  const { db, api, p, actions, openOverlay, closeOverlay, confirm, toastMsg } = useAdmin();
  const [modal, setModal] = useState<{ kind: 'reject' | 'suspend'; id: string } | null>(null);

  const photo = (src: ImgName) => openOverlay({
    title: t('Photo', 'صورة'), size: 'lg',
    // eslint-disable-next-line @next/next/no-img-element
    body: <img src={imgSrc(src)} alt="" style={{ width: '100%', borderRadius: 14 }} />,
  });

  const approve = (id: string) => {
    const pr = api.prop(id); if (!pr) return;
    const miss = Object.values(pr.checklist || {}).filter((v) => !v).length;
    const ownerOk = api.own(pr.ownerId)?.status === 'verified';
    openOverlay({
      title: t('Approve & publish?', 'توافق وتنشر؟'), size: 'sm',
      body: <>
        <p className="muted">{t(`“${pr.name.en}” becomes visible to students on MAKANZA.`, `«${pr.name.ar}» هيظهر للطلاب على مكانزا.`)}</p>
        {miss > 0 && <div className="rule-b sm warn"><Icon name="alert" size="sm" /><span>{t(`${miss} checklist item(s) not ticked.`, `${num(miss)} بند في القايمة مش متعلّم.`)}</span></div>}
        {!ownerOk && <div className="rule-b sm warn"><Icon name="alert" size="sm" /><span>{t('The owner isn’t verified yet — verify the owner first.', 'المالك لسه مش موثّق — وثّقه الأول.')}</span></div>}
      </>,
      foot: !ownerOk ? <>
        <button type="button" className="btn btn-ghost" onClick={closeOverlay}>{t('Close', 'قفل')}</button>
        <Link className="btn btn-primary" href={p('owners/' + pr.ownerId)}>{t('Go to owner', 'روح للمالك')}</Link>
      </> : <>
        <button type="button" className="btn btn-ghost" onClick={closeOverlay}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className="btn btn-primary" onClick={() => {
          actions.mutate((d, { log }) => {
            const x = d.properties.find((y) => y.id === id); if (!x) return;
            x.status = 'published'; x.reviewedAt = TODAY; x.reviewNote = null;
            log('approve_property', L('Approved property', 'وافق على عقار'), x.id);
          });
          closeOverlay(); toastMsg(t('Property approved and published', 'العقار اتوافق عليه واتنشر'), 'verified');
        }}>{t('Approve & publish', 'وافق وانشر')}</button>
      </>,
    });
  };

  const reinstate = (id: string) => {
    const pr = api.prop(id); if (!pr) return;
    if (api.own(pr.ownerId)?.status !== 'verified') { toastMsg(t('Reinstate the owner first', 'رجّع المالك الأول'), 'alert'); return; }
    confirm({
      title: t('Reinstate listing?', 'ترجّع الإعلان؟'), body: t('It becomes visible to students again.', 'هيظهر للطلاب تاني.'), label: t('Reinstate', 'رجّعه'),
      onOk: () => {
        actions.mutate((d, { log }) => {
          const x = d.properties.find((y) => y.id === id); if (!x) return;
          x.status = 'published'; x.reviewNote = null;
          log('reinstate_property', L('Reinstated property', 'رجّع عقار'), x.id);
        });
        toastMsg(t('Listing is live again', 'الإعلان رجع'), 'play');
      },
    });
  };

  const reopen = (id: string) => confirm({
    title: t('Move back to review?', 'ترجّعه للمراجعة؟'), body: t('The listing returns to the pending queue.', 'الإعلان هيرجع لقايمة الانتظار.'), label: t('Move to review', 'رجّعه'),
    onOk: () => {
      actions.mutate((d, { log }) => {
        const x = d.properties.find((y) => y.id === id); if (!x) return;
        x.status = 'pending'; x.checklist = { photos: false, docs: false, location: false, pricing: false };
        log('reopen_property', L('Moved property back to review', 'رجّع عقار للمراجعة'), x.id);
      });
      toastMsg(t('Back in the review queue', 'رجع لقايمة المراجعة'));
    },
  });

  const close = () => setModal(null);
  let node: ReactNode = null;
  if (modal?.kind === 'reject') {
    node = <ReasonModal key={'rj' + modal.id} onClose={close} title={t('Reject listing', 'ارفض الإعلان')}
      label={t('What should the owner fix?', 'المالك يصلّح إيه؟')} placeholder={t('e.g. add a clear photo of each room', 'مثلاً: ضيف صورة واضحة لكل أوضة')}
      okLabel={t('Reject listing', 'ارفض')}
      onOk={(v) => {
        actions.mutate((d, { log }) => {
          const x = d.properties.find((y) => y.id === modal.id); if (!x) return;
          x.status = 'rejected'; x.reviewNote = L(v, v); x.reviewedAt = TODAY;
          log('reject_property', L('Rejected property', 'رفض عقار'), x.id);
        });
        close(); toastMsg(t('Listing rejected — owner notified (demo)', 'الإعلان اترفض — المالك اتبلّغ (تجريبي)'), 'close');
      }} />;
  } else if (modal?.kind === 'suspend') {
    const act = db.rentals.filter((r) => r.propertyId === modal.id && (r.status === 'active' || r.status === 'upcoming')).length;
    node = <ReasonModal key={'sp' + modal.id} onClose={close} title={t('Suspend listing?', 'توقف الإعلان؟')}
      intro={<p className="muted">{t('The listing is hidden from search and stops receiving requests.', 'الإعلان هيتخفي من البحث ومش هيستقبل طلبات.')} {act ? t(`${act} active/upcoming rental record(s) are not affected.`, `${num(act)} عقد نشط/قادم مش هيتأثروا.`) : ''}</p>}
      label={t('Reason (internal)', 'السبب (داخلي)')} okLabel={t('Suspend', 'أوقف')}
      onOk={(v) => {
        actions.mutate((d, { log }) => {
          const x = d.properties.find((y) => y.id === modal.id); if (!x) return;
          x.status = 'suspended'; x.reviewNote = L(v, v);
          log('suspend_property', L('Suspended property', 'أوقف عقار'), x.id);
        });
        close(); toastMsg(t('Listing suspended', 'الإعلان اتوقف'), 'pause');
      }} />;
  }

  return {
    photo, approve, reinstate, reopen,
    reject: (id: string) => setModal({ kind: 'reject', id }),
    suspend: (id: string) => setModal({ kind: 'suspend', id }),
    node,
  };
}
