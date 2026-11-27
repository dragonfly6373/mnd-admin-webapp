import { describe, expect, it, vi } from 'vitest';
import { clearRiskHold, findShippingOptions, listFulfillments, planFulfillment, transitionFulfillment } from './fulfillment-api.js';

const pageOf = (data, total = data.length, page = 0, limit = 100) => ({ data: { data, total, page, limit }, meta: null });

describe('fulfillment api', () => {
  it('reads the page from the body and leaves empty filters out of the query', async () => {
    const client = { get: vi.fn(async () => pageOf([{ id: 'f1' }], 41, 2, 20)) };
    const signal = new AbortController().signal;
    expect(await listFulfillments(client, 's 1', { status: 'PACKED', orderId: '', page: 2 }, signal)).toEqual({ rows: [{ id: 'f1' }], total: 41, page: 2, limit: 20 });
    expect(client.get).toHaveBeenCalledWith('/stores/s%201/fulfillments', {
      query: { orderId: undefined, locationId: undefined, providerId: undefined, status: 'PACKED', page: 2, limit: 20 },
      signal,
    });
  });

  it('plans with the Idempotency-Key header; transitions post without a body; clearance sends the reason', async () => {
    const client = { post: vi.fn(async () => ({ data: { id: 'f1' } })) };
    await planFulfillment(client, 's1', 'o/1', { locationId: 'l1' }, 'key-1');
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/orders/o%2F1/fulfillments', { locationId: 'l1' }, { headers: { 'Idempotency-Key': 'key-1' } });
    await transitionFulfillment(client, 's1', 'f1', 'ship');
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/fulfillments/f1/ship');
    await clearRiskHold(client, 's1', 'f1', 'Checked');
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/fulfillments/f1/risk-clearance', { reason: 'Checked' });
    await expect(transitionFulfillment(client, 's1', 'f1', 'risk-clearance')).rejects.toThrow('Unknown fulfillment transition');
  });

  it('finds options by ID across pages and stops once all are found or the list ends', async () => {
    const rows = Array.from({ length: 250 }, (_, i) => ({ id: `so${i}` }));
    const client = { get: vi.fn(async (_, { query }) => pageOf(rows.slice(query.page * 100, query.page * 100 + 100), rows.length, query.page)) };
    const found = await findShippingOptions(client, 's1', ['so5', 'so150']);
    expect([...found.keys()]).toEqual(['so5', 'so150']);
    expect(client.get).toHaveBeenCalledTimes(2);
    const missing = await findShippingOptions(client, 's1', ['nope']);
    expect(missing.size).toBe(0);
    expect(client.get).toHaveBeenCalledTimes(5); // three more pages: the list ends at 250
  });
});
