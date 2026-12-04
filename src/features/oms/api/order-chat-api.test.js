import { describe, expect, it, vi } from 'vitest';
import { listConversations, listMessages, sendMessage } from './order-chat-api.js';

describe('order chat api', () => {
  it('lists the latest 100 conversations and one page of messages with the cursor from meta', async () => {
    const get = vi.fn(async (path) => (path.endsWith('/messages') ? { data: [{ id: 'm1' }], meta: { cursor: 'c2' } } : { data: [{ id: 'c1' }], meta: null }));
    const client = { get };
    const signal = new AbortController().signal;
    expect(await listConversations(client, 's 1', signal)).toEqual([{ id: 'c1' }]);
    expect(get).toHaveBeenCalledWith('/stores/s%201/order-conversations', { signal, query: { limit: 100 } });
    expect(await listMessages(client, 's1', 'c/1', { cursor: 'c1' }, signal)).toEqual({ items: [{ id: 'm1' }], cursor: 'c2' });
    expect(get).toHaveBeenLastCalledWith('/stores/s1/order-conversations/c%2F1/messages', { signal, query: { limit: 30, cursor: 'c1' } });
    await listMessages(client, 's1', 'c1', {}, signal);
    expect(get).toHaveBeenLastCalledWith('/stores/s1/order-conversations/c1/messages', { signal, query: { limit: 30 } });
  });
  it('posts only the text', async () => {
    const post = vi.fn(async () => ({ data: { id: 'm9' } }));
    expect(await sendMessage({ post }, 's1', 'c1', 'Hi')).toEqual({ id: 'm9' });
    expect(post).toHaveBeenCalledWith('/stores/s1/order-conversations/c1/messages', { text: 'Hi' });
  });
});
