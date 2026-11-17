import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import * as api from './moderation-api.js';

const ok = (data) => new Response(JSON.stringify({ data, meta: null, errors: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });

/** `respond` builds a fresh Response per call (a body can be read only once). */
function client(respond = () => ok({ data: [], total: 0, page: 0, limit: 20 })) {
  const fetchImpl = vi.fn(async () => respond());
  return { http: createHttpClient({ baseUrl: '/api', fetchImpl, createRequestId: () => 'r' }), fetchImpl };
}
const last = (fetchImpl) => {
  const [url, init] = fetchImpl.mock.calls.at(-1);
  return { url, method: init.method, body: init.body && JSON.parse(init.body) };
};

describe('moderation API (contract: mnd-store-api modules/feedback)', () => {
  it('listReviews builds the query, encodes the store ID, and unwraps pagination nested inside data', async () => {
    const { http, fetchImpl } = client(() => ok({ data: [{ id: 'r1' }], total: 41, page: 2, limit: 20 }));
    const result = await api.listReviews(http, 'store/1', { status: 'hidden', reported: true, page: 2, limit: 20 });
    expect(last(fetchImpl).url).toBe('/api/stores/store%2F1/reviews?status=hidden&reported=true&page=2&limit=20');
    expect(result).toEqual({ rows: [{ id: 'r1' }], total: 41, page: 2, limit: 20 });
    await api.listReviews(http, 's1');
    expect(last(fetchImpl).url).toBe('/api/stores/s1/reviews?page=0&limit=20'); // both statuses, not reported-only
  });

  it('moderateReview, putReply and resolveReport send the documented bodies', async () => {
    const { http, fetchImpl } = client(() => ok({}));
    await api.moderateReview(http, 's1', 'r1', { action: 'HIDE', reasonCode: 'spam', note: '  ' });
    expect(last(fetchImpl)).toMatchObject({ method: 'POST', url: '/api/stores/s1/reviews/r1/moderation', body: { action: 'HIDE', reasonCode: 'spam' } });
    await api.putReply(http, 's1', 'r1', { body: 'Thanks!' });
    expect(last(fetchImpl)).toMatchObject({ method: 'PUT', url: '/api/stores/s1/reviews/r1/reply', body: { body: 'Thanks!' } });
    await api.putReply(http, 's1', 'r1', { body: 'Thanks again', version: 3 });
    expect(last(fetchImpl).body).toEqual({ body: 'Thanks again', version: 3 });
    await api.resolveReport(http, 's1', 'rp1', 'DISMISS');
    expect(last(fetchImpl)).toMatchObject({ method: 'POST', url: '/api/stores/s1/review-reports/rp1/resolution', body: { outcome: 'DISMISS' } });
  });

  it('deleteReply accepts 204; listReports defaults to open', async () => {
    const { http, fetchImpl } = client(() => new Response(null, { status: 204 }));
    await expect(api.deleteReply(http, 's1', 'r1')).resolves.toBeUndefined();
    expect(last(fetchImpl)).toMatchObject({ method: 'DELETE', url: '/api/stores/s1/reviews/r1/reply' });
    const reports = client();
    await api.listReports(reports.http, 's1');
    expect(last(reports.fetchImpl).url).toBe('/api/stores/s1/review-reports?status=open&page=0&limit=20');
  });
});
