'use client';

/* Landlord card + "Message landlord" modal (design p-home.js landlordCard, main.js msgLandlord/quickMsg/sendMsg/callNote).
   D65: the message goes to the (listing, student) conversation — reused if it exists, otherwise opened (`POST /conversations`,
   published listings only). Without a listing there is no button. */
import { useCallback, useState, useSyncExternalStore } from 'react';
import type { Landlord } from '@/lib/student/types';
import { ApiError } from '@/lib/api/client';
import { fetchConversations, sendMessage, startConversation } from '@/lib/api/messaging';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { Field } from '@/components/portal/ui';

/* The overlay's body and footer are separate nodes, so the draft lives in a tiny store shared by both. */
interface Draft { text: string; err: string | null }
function createDraft() {
  let s: Draft = { text: '', err: null };
  const ls = new Set<() => void>();
  return {
    get: () => s,
    set: (patch: Partial<Draft>) => { s = { ...s, ...patch }; ls.forEach((l) => l()); },
    sub: (l: () => void) => { ls.add(l); return () => { ls.delete(l); }; },
  };
}
type DraftStore = ReturnType<typeof createDraft>;
const useDraft = (d: DraftStore) => useSyncExternalStore(d.sub, d.get, d.get);
const MSG_ID = 'msgText';
const focusMsg = () => setTimeout(() => (document.getElementById(MSG_ID) as HTMLTextAreaElement | null)?.focus(), 0);

function MsgBody({ d }: { d: DraftStore }) {
  const { t } = useI18n();
  const { text, err } = useDraft(d);
  const quick = [
    t('When can someone check the water heater?', 'إمتى حد يقدر يشوف السخان؟'),
    t('I’ll pay the remaining rent on Saturday.', 'هدفع باقي الإيجار السبت.'),
    t('Can I get a copy of my rental agreement?', 'ممكن نسخة من العقد؟'),
  ];
  return (
    <>
      <Field label={t('Message', 'الرسالة')} htmlFor={MSG_ID} error={err}>
        <textarea className="textarea" id={MSG_ID} placeholder={t('Hi, …', 'أهلاً، …')} value={text} aria-invalid={!!err}
          onChange={(e) => d.set({ text: e.target.value, err: null })} />
      </Field>
      <div className="row wrap" style={{ ['--gap' as string]: '6px', marginTop: 10 }}>
        {quick.map((q) => (
          <button key={q} type="button" className="chip chip-sm" onClick={() => { const v = d.get().text; d.set({ text: (v ? v + ' ' : '') + q, err: null }); focusMsg(); }}>{q}</button>
        ))}
      </div>
    </>
  );
}

/** Reply in the existing conversation for this listing, or open one (the API allows opening only for a published listing). */
async function deliver(listingId: number, body: string) {
  const existing = (await fetchConversations()).find((c) => c.listing?.id === listingId);
  if (existing) await sendMessage(existing.id, body);
  else await startConversation(listingId, body);
}

function MsgFoot({ d, listingId }: { d: DraftStore; listingId: number }) {
  const { t } = useI18n();
  const { toast } = useApp();
  const { closeOverlay } = usePortal();
  const [loading, setLoading] = useState(false);
  const send = () => {
    const text = d.get().text.trim();
    if (text.length < 3) { d.set({ err: t('Write a short message.', 'اكتب رسالة قصيرة.') }); focusMsg(); return; }
    if (loading) return;
    setLoading(true);
    deliver(listingId, text).then(
      () => { closeOverlay(); toast(t('Message sent to your landlord', 'الرسالة اتبعتت للمالك'), 'send'); },
      (e: unknown) => {
        setLoading(false);
        const gone = e instanceof ApiError && e.status === 404;
        toast(gone ? t('You can’t start a new conversation — this listing is no longer public. Call or WhatsApp your landlord instead.', 'مينفعش تبدأ محادثة جديدة — الإعلان مبقاش متاح. كلّم المالك أو ابعتله واتساب.')
          : e instanceof ApiError ? e.field() ?? e.message : t('Could not send the message', 'مقدرناش نبعت الرسالة'), 'alert');
      },
    );
  };
  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={closeOverlay}>{t('Cancel', 'إلغاء')}</button>
      <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} disabled={loading} aria-busy={loading} onClick={send}><Icon name="send" size="sm" />{t('Send', 'ابعت')}</button>
    </>
  );
}

/** Opens the design's "Message <landlord>" modal. */
export function useMessageLandlord() {
  const { t, lt } = useI18n();
  const { openOverlay } = usePortal();
  return useCallback((l: Landlord, listingId: number) => {
    const d = createDraft();
    openOverlay({
      title: t('Message ', 'رسالة لـ') + lt(l.name),
      sub: t('Sent through MAKANZA. Don’t share payment card details in messages.', 'بتتبعت من خلال مكانزا. متبعتش بيانات كارت في الرسايل.'),
      body: <MsgBody d={d} />,
      foot: <MsgFoot d={d} listingId={listingId} />,
    });
  }, [openOverlay, t, lt]);
}

/** Landlord avatar: the design swaps avatar colour #2 for Cedar on Linen. */
function LandlordAvatar({ initials, size }: { initials: string; size: number }) {
  return <span className="av" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.36), background: 'var(--cedar)', color: 'var(--linen)' }}>{initials}</span>;
}

export function LandlordCard({ l, compact, listingId }: { l: Landlord | null; compact?: boolean; listingId?: number }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const message = useMessageLandlord();
  if (!l) return null;
  const wa = l.phone && l.whatsapp ? `https://wa.me/${l.phone.replace(/\D/g, '')}` : null;
  return (
    <div className={`ll ${compact ? 'll-c' : ''}`}>
      <LandlordAvatar initials={l.initials} size={compact ? 44 : 60} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <b className="row" style={{ ['--gap' as string]: '8px' }}>
          {lt(l.name)}
          {l.verified && <span className="badge badge-verified" style={{ height: 22 }}><Icon name="verified" />{t('Verified', 'متوثق')}</span>}
        </b>
        <small className="muted-s">{t('Your landlord', 'المالك')}{lt(l.reply) ? ' · ' + lt(l.reply) : ''}</small>
        {!compact && (
          <dl className="kv" style={{ marginTop: 10 }}>
            <div><dt>{t('Phone', 'الموبايل')}</dt><dd dir="ltr">{l.phone ? l.phone : <span className="muted-s">{t('Not shared', 'مش متاح')}</span>}</dd></div>
            <div><dt>{t('Email', 'الإيميل')}</dt><dd>{l.email ? l.email : <span className="muted-s">{t('Not provided', 'مش متوفر')}</span>}</dd></div>
          </dl>
        )}
      </div>
      <div className="ll-acts">
        {listingId && <button type="button" className="btn btn-cedar btn-sm" onClick={() => message(l, listingId)}><Icon name="chat" size="sm" />{t('Message', 'رسالة')}</button>}
        {l.phone && (
          <a className="btn btn-outline btn-sm" href={`tel:${l.phone.replace(/\s/g, '')}`} onClick={() => toast(t('Calling ', 'بيتصل بـ ') + l.phone, 'phone')}>
            <Icon name="phone" size="sm" />{t('Call', 'اتصال')}
          </a>
        )}
        {wa && <a className="btn btn-outline btn-sm" href={wa} target="_blank" rel="noopener noreferrer" title={`WhatsApp ${l.phone}`}><Icon name="whatsapp" size="sm" />WhatsApp</a>}
      </div>
    </div>
  );
}
