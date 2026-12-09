'use client';

/* ==========================================================
   Conversations inbox (2.3 / D70, matrix 6.02) — shared by the student and owner portals.
   API: GET /conversations, GET /conversations/{id}/messages, POST …/messages, POST …/read.
   Students open conversations from a listing (D65); both roles reply here. No realtime: "Refresh" reloads.
   Load failures are shown as errors, never as an empty inbox.
   ========================================================== */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { EmptyState, PageHead } from '@/components/portal/ui';
import { ApiError } from '@/lib/api/client';
import { fetchConversations, fetchMessages, markConversationRead, sendMessage, type ApiConversation, type ApiMessage } from '@/lib/api/messaging';

const preview = (c: ApiConversation) => (typeof c.last_message === 'string' ? c.last_message : c.last_message?.body ?? '');
const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.field() ?? e.message : fallback);

export function Inbox({ role }: { role: 'student' | 'owner' }) {
  const { t, lang, href } = useI18n();
  const { toast } = useApp();
  const when = useCallback((iso: string | null) => (iso ? new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''), [lang]);

  const [list, setList] = useState<ApiConversation[] | null>(null);
  const [listErr, setListErr] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<ApiMessage[] | null>(null);
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadList = useCallback(() => {
    setListErr(null);
    fetchConversations().then(setList, (e) => setListErr(errText(e, t('Conversations could not be loaded.', 'معرفناش نحمّل المحادثات.'))));
  }, [t]);
  useEffect(() => { loadList(); }, [loadList]);

  const loadThread = useCallback((id: number) => {
    setMsgErr(null);
    fetchMessages(id).then(
      (r) => {
        const rows = r.data.slice().reverse(); // the API returns newest first
        setMsgs(rows);
        const last = rows[rows.length - 1];
        if (last) markConversationRead(id).then(() => setList((l) => l?.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)) ?? l), () => undefined);
      },
      (e) => setMsgErr(errText(e, t('Messages could not be loaded.', 'معرفناش نحمّل الرسايل.'))),
    );
  }, [t]);
  const open = (id: number) => { setOpenId(id); setMsgs(null); setText(''); loadThread(id); };
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs]);

  const send = () => {
    const body = text.trim();
    if (!openId || !body || sending) return;
    setSending(true);
    sendMessage(openId, body).then(
      (m) => {
        setSending(false); setText('');
        setMsgs((x) => [...(x ?? []), m]);
        setList((l) => l?.map((c) => (c.id === openId ? { ...c, last_message: m, last_message_at: m.created_at } : c)) ?? l);
      },
      (e) => { setSending(false); toast(errText(e, t('Could not send the message', 'مقدرناش نبعت الرسالة')), 'alert'); },
    );
  };

  const current = list?.find((c) => c.id === openId) ?? null;
  const intro = role === 'student'
    ? t('Your conversations with landlords. Start one with “Message” on a listing or your landlord card.', 'محادثاتك مع الملاك. ابدأ محادثة من زر «رسالة» في الإعلان أو بطاقة المالك.')
    : t('Conversations students started about your listings. Owners can reply but can’t start a conversation.', 'المحادثات اللي الطلاب بدأوها عن إعلاناتك. المالك يقدر يرد بس مينفعش يبدأ محادثة.');

  return (
    <>
      <PageHead title={t('Messages', 'الرسايل')} sub={intro}
        actions={<button type="button" className="btn btn-ghost" onClick={() => { loadList(); if (openId) loadThread(openId); }}><Icon name="refresh" size="sm" />{t('Refresh', 'تحديث')}</button>} />
      {listErr ? (
        <div className="notice" role="alert"><Icon name="alert" /><span style={{ flex: 1 }}>{listErr}</span><button type="button" className="btn btn-outline btn-sm" onClick={loadList}>{t('Try again', 'حاول تاني')}</button></div>
      ) : list === null ? (
        <p className="muted-s" role="status">{t('Loading conversations…', 'بنحمّل المحادثات…')}</p>
      ) : !list.length ? (
        <EmptyState title={t('No conversations yet', 'مفيش محادثات لسه')}
          body={role === 'student' ? t('Message a landlord from a listing and the conversation will appear here.', 'ابعت رسالة لمالك من إعلان والمحادثة هتظهر هنا.') : t('When a student messages you about a listing, it will appear here.', 'لما طالب يبعتلك رسالة عن إعلان هتظهر هنا.')}
          action={role === 'student' ? <Link href={href('/search')} className="btn btn-outline"><Icon name="search" size="sm" />{t('Find a place', 'دوّر على مكان')}</Link> : undefined} />
      ) : (
        <div className="grid-2 grid-side">
          <section className="c">
            <div className="c-b feed" role="list" aria-label={t('Conversations', 'المحادثات')}>
              {list.map((c) => (
                <button key={c.id} type="button" role="listitem" className="feed-i" aria-current={c.id === openId || undefined} onClick={() => open(c.id)}
                  style={{ width: '100%', textAlign: 'start', background: c.id === openId ? 'var(--sand)' : 'transparent', border: 0, cursor: 'pointer', borderRadius: 8, paddingInline: 8 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ color: 'var(--cedar)' }}>{c.counterpart?.name ?? '—'}</b>
                    <small>{c.listing?.title ?? t('Listing no longer available', 'الإعلان مبقاش متاح')}</small>
                    <small style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{preview(c)}</small>
                  </span>
                  <span style={{ textAlign: 'end' }}>
                    <small>{when(c.last_message_at)}</small>
                    {c.unread_count > 0 && <span className="badge" aria-label={t(`${c.unread_count} unread`, `${c.unread_count} مش مقروءة`)}>{c.unread_count}</span>}
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section className="c">
            {!current ? (
              <div className="c-b"><p className="muted-s">{t('Choose a conversation to read and reply.', 'اختار محادثة عشان تقراها وترد.')}</p></div>
            ) : <>
              <div className="c-h"><div><h2>{current.counterpart?.name ?? '—'}</h2><p>{current.listing?.title ?? ''}</p></div></div>
              <div className="c-b">
                {msgErr ? (
                  <div className="notice" role="alert"><Icon name="alert" /><span style={{ flex: 1 }}>{msgErr}</span><button type="button" className="btn btn-outline btn-sm" onClick={() => loadThread(current.id)}>{t('Try again', 'حاول تاني')}</button></div>
                ) : msgs === null ? (
                  <p className="muted-s" role="status">{t('Loading messages…', 'بنحمّل الرسايل…')}</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto', paddingBlock: 4 }} aria-live="polite">
                    {msgs.map((m) => (
                      <div key={m.id} style={{ alignSelf: m.is_mine ? 'flex-end' : 'flex-start', maxWidth: '80%', background: m.is_mine ? 'var(--cedar)' : 'var(--sand)', color: m.is_mine ? 'var(--linen)' : 'var(--ink)', padding: '8px 12px', borderRadius: 12 }}>
                        <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</div>
                        <small style={{ opacity: 0.75, fontSize: 11.5 }}>{when(m.created_at)}</small>
                      </div>
                    ))}
                    <div ref={endRef} />
                  </div>
                )}
                <form style={{ marginTop: 14 }} noValidate onSubmit={(e) => { e.preventDefault(); send(); }}>
                  <label className="label" htmlFor="inboxText">{t('Reply', 'رد')}</label>
                  <textarea id="inboxText" className="textarea" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
                    placeholder={t('Write a message… Don’t share payment card details.', 'اكتب رسالة… متبعتش بيانات كارت.')} />
                  <div className="row" style={{ ['--gap' as string]: '8px', marginTop: 8, justifyContent: 'flex-end' }}>
                    <button type="submit" className={`btn btn-primary ${sending ? 'is-loading' : ''}`} disabled={sending || !text.trim()} aria-busy={sending}><Icon name="send" size="sm" />{t('Send', 'ابعت')}</button>
                  </div>
                </form>
              </div>
            </>}
          </section>
        </div>
      )}
    </>
  );
}
