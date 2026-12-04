import { describe, expect, it, vi } from 'vitest';
import { clearRiskHold, listFulfillments, listLocationProviders, planFulfillment, transitionFulfillment } from './fulfillment-api.js';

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
    await transitionFulfillment(client, 's1', 'f1', 'handoff');
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/fulfillments/f1/handoff');
    await transitionFulfillment(client, 's1', 'f1', 'pack', { ifMatch: 'W/"PLANNED:0:1"' }); // the Warehouse area (backend ADR-102 D7)
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/fulfillments/f1/pack', undefined, { headers: { 'If-Match': 'W/"PLANNED:0:1"' } });
    await clearRiskHold(client, 's1', 'f1', 'Checked');
    expect(client.post).toHaveBeenLastCalledWith('/stores/s1/fulfillments/f1/risk-clearance', { reason: 'Checked' });
    await expect(transitionFulfillment(client, 's1', 'f1', 'risk-clearance')).rejects.toThrow('Unknown fulfillment transition');
  });

  it('reads a location’s providers as a plain list', async () => {
    const client = { get: vi.fn(async () => ({ data: [{ id: 'SELF_DELIVERY', isSelfDelivery: true }], meta: null })) };
    const signal = new AbortController().signal;
    expect(await listLocationProviders(client, 's1', 'loc/1', signal)).toEqual([{ id: 'SELF_DELIVERY', isSelfDelivery: true }]);
    expect(client.get).toHaveBeenCalledWith('/stores/s1/stock-locations/loc%2F1/fulfillment-providers', { signal });
    client.get.mockResolvedValueOnce({ data: null, meta: null });
    expect(await listLocationProviders(client, 's1', 'loc1')).toEqual([]);
  });
});
