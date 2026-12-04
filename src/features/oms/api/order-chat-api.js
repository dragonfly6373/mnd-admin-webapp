// Seller side of the order chat (TASK-049; backend E21-T02, ADR-084 A3; ChatStoreController, ChatService):
// - `GET /stores/{storeId}/order-conversations?limit=` (`order.read`; limit 1-100, default 30) -> [{ id, orderId,
//   storeId, createdAt, lastMessageAt }], newest activity first, no text. `?orderId=` (store E21-T09) returns only that
//   order's conversation: an empty list when there is none or the order is another store's (never a 404). `limit` is
//   ignored when `orderId` is given.
// - `GET …/{conversationId}/messages?cursor=&limit=` (`order.read`; limit 1-100, default 30) -> [{ id, sender:
//   'buyer'|'seller', text, createdAt }], NEWEST first; the envelope's `meta.cursor` asks for the next (older) page and
//   is absent on the last one. Hidden (moderated) messages are not returned.
// - `POST …/{conversationId}/messages` (`order.manage`) { text } -> 201 the message. The text is trimmed and must be 1 to
//   1000 characters. Refusals carry a stable `errors[].reason`: invalidText (400), orderClosed (409),
//   conversationNotStarted (409, a seller never starts a conversation), rateLimited (429, 20 a minute); 404 for another
//   store's conversation.

export const MESSAGE_MAX = 1000;
const base = (storeId) => `/stores/${encodeURIComponent(storeId)}/order-conversations`;

/**
 * The order's conversation, or `null` when the buyer has not written. The store filters by `orderId`; the row is still
 * matched on `orderId` here, so a store that ignores the parameter can never show another order's thread.
 */
export async function findOrderConversation(client, storeId, orderId, signal) {
  const { data } = await client.get(base(storeId), { signal, query: { orderId } });
  return (data ?? []).find((c) => c.orderId === orderId) ?? null;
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
