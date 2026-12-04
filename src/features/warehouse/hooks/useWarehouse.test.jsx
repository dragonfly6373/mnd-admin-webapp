// Conditional polling of the pick list and the open fulfillment (TASK-057, backend ADR-102 D7): the version on screen goes
// back as If-None-Match and a 304 keeps the copy; a changed version replaces it. Pick conflicts re-read and never overwrite.
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { createQueryClient } from '@common/query/query-client.js';
import { usePick, usePickList, useWarehouseFulfillment } from './useWarehouse.js';

const view = (version, picked = 0) => ({
  fulfillment: { id: 'ful-1', orderId: 'o-1', status: 'PLANNED', items: [{ id: 'fi-1', quantity: 2 }] },
  picks: [{ itemId: 'fi-1', quantity: 2, pickedQuantity: picked, revision: picked }],
  pickComplete: false,
  version,
});
const json = (status, data, errors = []) => new Response(JSON.stringify({ data, meta: null, errors }), { status, headers: { 'Content-Type': 'application/json' } });

function setup(answers) {
  const seen = [];
  const fetchImpl = vi.fn(async (url, init) => {
    seen.push({ method: init.method, url, ifNoneMatch: init.headers.get('If-None-Match'), ifMatch: init.headers.get('If-Match'), body: init.body && JSON.parse(init.body) });
    const next = answers.shift();
    return typeof next === 'function' ? next() : next;
  });
  const client = createHttpClient({ baseUrl: '/api', fetchImpl });
  const queryClient = createQueryClient();
  const wrapper = ({ children }) => (
    <ApiClientProvider client={client}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ApiClientProvider>
  );
  return { seen, wrapper, queryClient };
}

describe('pick list polling', () => {
  it('asks for the version it has; a 304 keeps the copy, a new version replaces it', async () => {
    const page = (version, rows) => json(200, { data: rows, total: rows.length, page: 0, limit: 20, version });
    const { seen, wrapper } = setup([page('v1', [view('PLANNED:0:0')]), new Response(null, { status: 304 }), page('v2', [view('PLANNED:0:1', 1)])]);
    const { result } = renderHook(() => usePickList('s1', { locationId: 'loc-1', page: 0, limit: 20 }), { wrapper });
    await waitFor(() => expect(result.current.data?.version).toBe('v1'));
    const first = result.current.data;
    expect(seen[0].ifNoneMatch).toBeNull();
    expect(seen[0].url).toContain('locationId=loc-1');

    await act(async () => { await result.current.refetch(); });
    expect(seen[1].ifNoneMatch).toBe('W/"v1"');
    expect(result.current.data).toBe(first); // 304: the same copy, no new render data
    expect(result.current.error).toBeNull();

    await act(async () => { await result.current.refetch(); });
    expect(seen[2].ifNoneMatch).toBe('W/"v1"');
    await waitFor(() => expect(result.current.data.version).toBe('v2'));
    expect(result.current.data.rows[0].picks[0].pickedQuantity).toBe(1);
  });

  it('sends nothing until a location is chosen', () => {
    const { seen, wrapper } = setup([]);
    renderHook(() => usePickList('s1', { locationId: '', page: 0, limit: 20 }), { wrapper });
    expect(seen).toEqual([]);
  });
});

describe('open fulfillment', () => {
  it('is read conditionally too, and a pick sends If-Match and replaces the view with the answer', async () => {
    const { seen, wrapper } = setup([json(200, view('PLANNED:0:0')), json(200, view('PLANNED:5:1', 1)), json(200, { data: [], total: 0, page: 0, limit: 20, version: 'x' })]);
    const { result } = renderHook(() => ({ read: useWarehouseFulfillment('s1', 'ful-1'), pick: usePick('s1') }), { wrapper });
    await waitFor(() => expect(result.current.read.data?.version).toBe('PLANNED:0:0'));
    await act(async () => {
      await result.current.pick.mutateAsync({ fulfillmentId: 'ful-1', itemId: 'fi-1', body: { pickedQuantity: '1', expectedPickedQuantity: '0' }, version: 'PLANNED:0:0' });
    });
    const put = seen.find((c) => c.method === 'PUT');
    expect(put.url).toContain('/warehouse/fulfillments/ful-1/items/fi-1/pick');
    expect(put.ifMatch).toBe('W/"PLANNED:0:0"');
    expect(put.body).toEqual({ pickedQuantity: '1', expectedPickedQuantity: '0' });
    await waitFor(() => expect(result.current.read.data.version).toBe('PLANNED:5:1'));
  });

  it('a 409 staleFulfillmentVersion re-reads the view and applies nothing of the old numbers', async () => {
    const stale = () => json(409, null, [{ code: 'DOMAIN_CONFLICT', message: 'stale', reason: 'staleFulfillmentVersion' }]);
    const newer = view('PLANNED:9:3', 2);
    const { seen, wrapper } = setup([json(200, view('PLANNED:0:0')), stale, json(200, newer), json(200, { data: [], total: 0, page: 0, limit: 20, version: 'x' })]);
    const { result } = renderHook(() => ({ read: useWarehouseFulfillment('s1', 'ful-1'), pick: usePick('s1') }), { wrapper });
    await waitFor(() => expect(result.current.read.data?.version).toBe('PLANNED:0:0'));
    await act(async () => {
      await result.current.pick.mutateAsync({ fulfillmentId: 'ful-1', itemId: 'fi-1', body: { pickedQuantity: '1', expectedPickedQuantity: '0' }, version: 'PLANNED:0:0' }).catch(() => {});
    });
    await waitFor(() => expect(result.current.read.data.version).toBe('PLANNED:9:3'));
    expect(result.current.read.data.picks[0].pickedQuantity).toBe(2); // the server's number, not the 1 we tried to save
    expect(seen.filter((c) => c.method === 'PUT')).toHaveLength(1); // never retried with the old numbers
  });
});
