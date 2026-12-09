/* Conversations (`/conversations`, API spec §7). Students open a conversation from a published listing. */
import { apiAll, apiData, api } from './client';

export interface ApiConversation {
  id: number; listing: { id: number; title: string; slug: string } | null; counterpart: { id: number; name: string } | null;
  last_message: { body: string; created_at: string } | string | null; last_message_at: string | null; unread_count: number; created_at: string;
}
export interface ApiMessage { id: number; conversation_id: number; sender_id: number; is_mine: boolean; body: string; created_at: string }

/** Opens (or reuses) the (listing, student) conversation with a first message. */
export const startConversation = (listingId: number, body: string) =>
  apiData<ApiConversation>('/conversations', { method: 'POST', body: { listing_id: listingId, body } });
export const fetchConversations = () => apiAll<ApiConversation>('/conversations');
export const fetchMessages = (id: number) => api<{ data: ApiMessage[] }>(`/conversations/${id}/messages`, { query: { per_page: 50 } });
export const sendMessage = (id: number, body: string) => apiData<ApiMessage>(`/conversations/${id}/messages`, { method: 'POST', body: { body } });
export const markConversationRead = (id: number) => api(`/conversations/${id}/read`, { method: 'POST' });
