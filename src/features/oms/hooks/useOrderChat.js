import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import * as api from '../api/order-chat-api.js';
import { orderKeys } from './useOrders.js';

const conversationsKey = (storeId) => orderKeys.list({ kind: 'conversations', storeId });
const messagesKey = (storeId, conversationId) => orderKeys.detail({ kind: 'messages', id: conversationId, storeId });

/**
 * The order's conversation, found in the store's latest conversations (the store has no per-order read). No polling:
 * the default stale time and a refetch on window focus keep it current (TASK-049). `null` data = none found.
 */
export function useOrderConversation(storeId, orderId) {
  const client = useApiClient();
  return useQuery({
    queryKey: conversationsKey(storeId),
    queryFn: ({ signal }) => api.listConversations(client, storeId, signal),
    select: (rows) => rows.find((c) => c.orderId === orderId) ?? null,
  });
}

/** Messages, newest page first; every further page is older. Refreshed on window focus only. */
export function useConversationMessages(storeId, conversationId) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: messagesKey(storeId, conversationId),
    queryFn: ({ signal, pageParam }) => api.listMessages(client, storeId, conversationId, { cursor: pageParam }, signal),
    initialPageParam: null,
    getNextPageParam: (last) => last.cursor ?? undefined,
  });
}

/**
 * Sends a reply. Not replay-safe (no key): the caller locks after an unknown outcome and says to reload first. Every
 * outcome but a success refreshes the thread too, because a 404 or 409 means the screen was stale.
 */
export function useSendOrderMessage(storeId, conversationId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: messagesKey(storeId, conversationId) });
    queryClient.invalidateQueries({ queryKey: conversationsKey(storeId) });
  };
  return useMutation({ mutationFn: (text) => api.sendMessage(client, storeId, conversationId, text), onSettled: refresh });
}
