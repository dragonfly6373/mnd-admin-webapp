// Seller side of the order chat (TASK-049; backend E21-T02, ADR-084 A3; ChatStoreController, ChatService):
// - `GET /stores/{storeId}/order-conversations?limit=` (`order.read`; limit 1-100, default 30) -> [{ id, orderId,
//   storeId, createdAt, lastMessageAt }], newest activity first, no text and no order filter.
// - `GET …/{conversationId}/messages?cursor=&limit=` (`order.read`; limit 1-100, default 30) -> [{ id, sender:
//   'buyer'|'seller', text, createdAt }], NEWEST first; the envelope's `meta.cursor` asks for the next (older) page and
//   is absent on the last one. Hidden (moderated) messages are not returned.
// - `POST …/{conversationId}/messages` (`order.manage`) { text } -> 201 the message. The text is trimmed and must be 1 to
//   1000 characters. Refusals carry a stable `errors[].reason`: invalidText (400), orderClosed (409),
//   conversationNotStarted (409, a seller never starts a conversation), rateLimited (429, 20 a minute); 404 for another
//   store's conversation.

export const MESSAGE_MAX = 1000;
export const CONVERSATION_PAGE = 100;

const base = (storeId) => `/stores/${encodeURIComponent(storeId)}/order-conversations`;

/** The store's most recent conversations (at most 100): there is no per-order read. */
export async function listConversations(client, storeId, signal) {
  const { data } = await client.get(base(storeId), { signal, query: { limit: CONVERSATION_PAGE } });
  return data ?? [];
}

/** One page of messages, newest first: `{ items, cursor }` (`cursor` null on the last page). */
export async function listMessages(client, storeId, conversationId, { cursor, limit = 30 } = {}, signal) {
  const { data, meta } = await client.get(`${base(storeId)}/${encodeURIComponent(conversationId)}/messages`, {
    signal,
    query: { limit, ...(cursor ? { cursor } : {}) },
  });
  return { items: data ?? [], cursor: meta?.cursor ?? null };
}

export async function sendMessage(client, storeId, conversationId, text) {
  const { data } = await client.post(`${base(storeId)}/${encodeURIComponent(conversationId)}/messages`, { text });
  return data;
}
