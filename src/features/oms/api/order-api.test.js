import { describe, expect, it, vi } from 'vitest';
import { cancelUncollected, getOrderChanges, listOrders } from './order-api.js';

const client = (data) => ({ get: vi.fn(async () => ({ data, meta: null })) });

describe('order api', () => {
  it('reads the page from the body and leaves empty filters out of the query', async () => {
    const api = client({ data: [{ id: 'o1' }], total: 41, page: 2, limit: 20 });
    const signal = new AbortController().signal;
    expect(await listOrders(api, 's 1', { status: '', q: '1042', page: 2 }, signal)).toEqual({ rows: [{ id: 'o1' }], total: 41, page: 2, limit: 20 });
    expect(api.get).toHaveBeenCalledWith('/stores/s%201/orders', {
      query: { status: undefined, fulfillmentStatus: undefined, createdFrom: undefined, createdTo: undefined, salesChannelId: undefined, customerId: undefined, q: '1042', page: 2, limit: 20 },
      signal,
    });
  });

  it('passes repeated statuses through and encodes path segments', async () => {
    const api = client({ data: [], total: 0, page: 0, limit: 20 });
    await listOrders(api, 's1', { status: ['pending', 'requires_action'] });
    expect(api.get.mock.calls[0][1].query.status).toEqual(['pending', 'requires_action']);
    const history = client({ orderId: 'o/1', changes: [] });
    await getOrderChanges(history, 's1', 'o/1');
    expect(history.get.mock.calls[0][0]).toBe('/stores/s1/orders/o%2F1/changes');
  });

  it('cancels uncollected with the reason, or with no body without one (backend E08-T15)', async () => {
    const api = { post: vi.fn(async () => ({ data: { id: 'o/1', status: 'canceled' }, meta: null })) };
    expect(await cancelUncollected(api, 's1', 'o/1', 'Buyer never came')).toEqual({ id: 'o/1', status: 'canceled' });
    expect(api.post).toHaveBeenCalledWith('/stores/s1/orders/o%2F1/cancel-uncollected', { reason: 'Buyer never came' });
    await cancelUncollected(api, 's1', 'o1', null);
    expect(api.post).toHaveBeenLastCalledWith('/stores/s1/orders/o1/cancel-uncollected', undefined);
  });
});
