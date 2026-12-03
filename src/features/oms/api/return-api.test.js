import { describe, expect, it, vi } from 'vitest';
import { cancelReturn, getReturn, inspectReturn, listReturns } from './return-api.js';

describe('return api', () => {
  it('reads the page from the envelope meta and leaves an empty status out', async () => {
    const client = { get: vi.fn(async () => ({ data: [{ id: 'r1' }], meta: { total: 41, page: 2, limit: 20 } })) };
    const signal = new AbortController().signal;
    expect(await listReturns(client, 's 1', { status: '', page: 2 }, signal)).toEqual({ rows: [{ id: 'r1' }], total: 41, page: 2, limit: 20 });
    expect(client.get).toHaveBeenCalledWith('/stores/s%201/returns', { query: { status: undefined, page: 2, limit: 20 }, signal });
  });

  it('reads one return, inspects with the lines as given and cancels without a body', async () => {
    const client = { get: vi.fn(async () => ({ data: { id: 'r/1' } })), post: vi.fn(async () => ({ data: { id: 'r/1' } })) };
    await getReturn(client, 's1', 'r/1');
    expect(client.get).toHaveBeenCalledWith('/stores/s1/returns/r%2F1', { signal: undefined });
    const lines = [{ returnItemId: 'ri1', receivedQuantity: 2, damagedQuantity: 1 }];
    await inspectReturn(client, 's1', 'r/1', lines);
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/returns/r%2F1/inspect', { lines });
    await cancelReturn(client, 's1', 'r/1');
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/returns/r%2F1/cancel');
  });
});
