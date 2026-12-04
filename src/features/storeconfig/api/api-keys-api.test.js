import { describe, expect, it, vi } from 'vitest';
import { createApiKey, listApiKeys, revokeApiKey, updateApiKey } from './api-keys-api.js';

describe('api keys api', () => {
  it('reads, creates, patches and revokes under the store path with the step-up header on writes', async () => {
    const client = { get: vi.fn(async () => ({ data: null })), post: vi.fn(async () => ({ data: { token: 't' } })), patch: vi.fn(async () => ({ data: { id: 'k' } })), delete: vi.fn(async () => ({ data: { id: 'k' } })) };
    const headers = { 'X-Step-Up-Token': 'proof' };
    const signal = new AbortController().signal;
    expect(await listApiKeys(client, 's 1', signal)).toEqual([]);
    expect(client.get).toHaveBeenCalledWith('/stores/s%201/publishable-keys', { signal });
    expect(await createApiKey(client, 's1', { title: 'A' }, { headers })).toEqual({ token: 't' });
    expect(client.post).toHaveBeenCalledWith('/stores/s1/publishable-keys', { title: 'A' }, { headers });
    await updateApiKey(client, 's1', 'k/1', { addSalesChannelIds: ['c'] }, { headers });
    expect(client.patch).toHaveBeenCalledWith('/stores/s1/publishable-keys/k%2F1', { addSalesChannelIds: ['c'] }, { headers });
    await revokeApiKey(client, 's1', 'k1', { headers });
    expect(client.delete).toHaveBeenCalledWith('/stores/s1/publishable-keys/k1', { headers });
  });
});
