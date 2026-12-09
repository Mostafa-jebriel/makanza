'use client';

/* 7.2-E: live queue of property ownership verification requests (`properties.verify`), shown on the
   Properties screen while that screen itself is still mock data (its connection is roadmap 7.3). */
import { useCallback, useState } from 'react';
import { verificationQueue, type ApiVerificationRequest } from '@/lib/api/admin';
import { useI18n } from '@/components/providers/AppProvider';
import { useAdmin } from '../AdminPortal';
import { LiveState, TextPrompt, useLive, useStaff } from '../ops/live';
import { Section } from '../ui';
import { VerificationList, saveDecision, type VerificationAsk } from '../verify/VerificationList';

export function LiveOwnershipQueue() {
  const { has } = useStaff();
  return has('properties.verify') ? <Queue /> : null;
}

function Queue() {
  const { t, num } = useI18n();
  const { toastMsg, confirm } = useAdmin();
  const load = useCallback(() => verificationQueue('property_ownership'), []);
  const live = useLive<ApiVerificationRequest>(load);
  const [ask, setAsk] = useState<{ kind: VerificationAsk; id: number } | null>(null);

  const approve = (id: number) => confirm({
    title: t('Approve this ownership proof?', 'توافق على إثبات الملكية ده؟'),
    body: t('The property counts as verified. This is recorded in the audit log.', 'العقار هيتحسب موثّق. ده بيتسجّل في سجل النشاط.'),
    label: t('Approve', 'وافق'),
    onOk: async () => {
      const e = await saveDecision(id, 'approve', null, t('Could not approve', 'معرفناش نوافق'));
      if (e) toastMsg(e, 'alert'); else { toastMsg(t('Ownership approved', 'الملكية اتقبلت')); live.reload(); }
    },
  });

  return (
    <div style={{ marginBottom: 20 }}>
      <Section title={t('Ownership verification', 'توثيق الملكية')}
        sub={t(`Live · ${num(live.rows.length)} waiting for review`, `مباشر · ${num(live.rows.length)} مستني مراجعة`)}>
        <LiveState live={live}>
          <VerificationList rows={live.rows} showSubject empty={t('Nothing waiting for review.', 'مفيش حاجة مستنية مراجعة.')} onApprove={approve} onAsk={(kind, id) => setAsk({ kind, id })} />
        </LiveState>
      </Section>
      {ask && (
        <TextPrompt
          title={ask.kind === 'vreject' ? t('Reject this ownership proof?', 'ترفض إثبات الملكية ده؟') : t('Ask for more information?', 'تطلب معلومات زيادة؟')}
          body={ask.kind === 'vreject'
            ? t('The owner sees your note and can send a new request.', 'المالك هيشوف ملاحظتك ويقدر يبعت طلب جديد.')
            : t('The request closes and the owner is asked to send a new one with what is missing.', 'الطلب هيتقفل والمالك هيتطلب منه يبعت طلب جديد باللي ناقص.')}
          label={t('Note to the owner', 'ملاحظة للمالك')} required max={500}
          okLabel={ask.kind === 'vreject' ? t('Reject', 'ارفض') : t('Ask', 'اطلب')} danger={ask.kind === 'vreject'}
          onClose={() => setAsk(null)}
          onSubmit={async (note) => {
            const e = await saveDecision(ask.id, ask.kind, note, t('Could not save the decision', 'معرفناش نحفظ القرار'));
            if (!e) { toastMsg(ask.kind === 'vreject' ? t('Ownership rejected', 'الملكية اترفضت') : t('More information requested', 'اتطلبت معلومات زيادة')); live.reload(); }
            return e;
          }}
        />
      )}
    </div>
  );
}
