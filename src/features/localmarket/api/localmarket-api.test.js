import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import * as api from './localmarket-api.js';

const json = (data, meta = null) => new Response(JSON.stringify({ data, meta, errors: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });

/** `respond` builds a fresh Response per call (a body can be read only once). */
function client(respond = () => json({})) {
  const fetchImpl = vi.fn(async () => respond());
  return { http: createHttpClient({ baseUrl: '/api', fetchImpl, createRequestId: () => 'r' }), fetchImpl };
}
const last = (fetchImpl) => {
  const [url, init] = fetchImpl.mock.calls.at(-1);
  return { url, method: init.method, body: init.body && JSON.parse(init.body) };
};

describe('local market API (contract: mnd-store-api modules/localmarket at 9ec88be)', () => {
  it('listStallQueue defaults to PENDING and reads pagination from the envelope meta', async () => {
    const { http, fetchImpl } = client(() => json([{ id: 'st1' }], { total: 41, page: 2, limit: 20, cursor: null }));
    const result = await api.listStallQueue(http, { status: 'VERIFIED', page: 2, limit: 20 });
    expect(last(fetchImpl).url).toBe('/api/system/local-market/stall-applications?status=VERIFIED&page=2&limit=20');
    expect(result).toEqual({ rows: [{ id: 'st1' }], total: 41, page: 2, limit: 20 });
    await api.listStallQueue(http);
    expect(last(fetchImpl).url).toBe('/api/system/local-market/stall-applications?status=PENDING&page=0&limit=20');
  });

  it('review actions post the documented bodies to encoded stall paths', async () => {
    const { http, fetchImpl } = client();
    await api.approveStall(http, 'st/1', { documentLast4: 'A1B2', stockLocationId: 'sloc_1', dailyFeeOverride: '' });
    expect(last(fetchImpl)).toEqual({ method: 'POST', url: '/api/system/local-market/stalls/st%2F1/approve', body: { documentLast4: 'A1B2', stockLocationId: 'sloc_1' } });
    await api.approveStall(http, 'st1', { documentLast4: 'A1B2', stockLocationId: 'sloc_1', dailyFeeOverride: '15000' });
    expect(last(fetchImpl).body.dailyFeeOverride).toBe('15000'); // whole VND as a string, never a float
    await api.reviewStallWithReason(http, 'st1', 'reject', 'Blurry photo');
    expect(last(fetchImpl)).toEqual({ method: 'POST', url: '/api/system/local-market/stalls/st1/reject', body: { reason: 'Blurry photo' } });
    await api.reviewStallWithReason(http, 'st1', 'suspend', 'Complaints');
    expect(last(fetchImpl).url).toBe('/api/system/local-market/stalls/st1/suspend');
    await api.reinstateStall(http, 'st1');
    expect(last(fetchImpl)).toMatchObject({ method: 'POST', url: '/api/system/local-market/stalls/st1/reinstate' });
    expect(fetchImpl.mock.calls.at(-1)[1].body).toBeUndefined();
  });

  it('the stall profile is read and patched under the store', async () => {
    const { http, fetchImpl } = client(() => json({ id: 'st1' }));
    expect(await api.fetchStallProfile(http, 's1')).toEqual({ id: 'st1' });
    expect(last(fetchImpl)).toMatchObject({ method: 'GET', url: '/api/stores/s1/local-market/stall' });
    await api.updateStallProfile(http, 's1', { unitLabel: '' });
    expect(last(fetchImpl)).toEqual({ method: 'PATCH', url: '/api/stores/s1/local-market/stall', body: { unitLabel: '' } });
  });
});
