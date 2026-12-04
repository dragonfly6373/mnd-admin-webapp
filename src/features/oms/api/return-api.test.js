import { describe, expect, it, vi } from 'vitest';
import { cancelReturn, getReturn, inspectReturn, listReturnShipments, listReturns, recordReturnShipment } from './return-api.js';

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

describe('return shipments api', () => {
  it('lists with the signal and treats an empty answer as no shipments', async () => {
    const client = { get: vi.fn(async () => ({ data: null })) };
    const signal = new AbortController().signal;
    expect(await listReturnShipments(client, 's1', 'r/1', signal)).toEqual([]);
    expect(client.get).toHaveBeenCalledWith('/stores/s1/returns/r%2F1/shipments', { signal });
  });

  it('records with the body as given and resolves to the shipment', async () => {
    const client = { post: vi.fn(async () => ({ data: { id: 'sh1' } })) };
    const body = { method: 'SELF_SHIP', trackingCode: 'T1' };
    expect(await recordReturnShipment(client, 's 1', 'r1', body)).toEqual({ id: 'sh1' });
    expect(client.post).toHaveBeenCalledWith('/stores/s%201/returns/r1/shipments', body);
  });
});
