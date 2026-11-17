// Representative query + mutation for the cache-key / invalidation convention (.rules/RULES.md §9).
// `widgets` is a test-only example feature: no real endpoint is implied.
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiClientProvider, useApiClient } from '../api/ApiClientProvider.jsx';
import { createHttpClient } from '../api/http-client.js';
import { createQueryClient } from './query-client.js';
import { createQueryKeys } from './query-keys.js';

// --- What a feature would put in features/<domain>/api/ and export from its index.js ---
const widgetKeys = createQueryKeys('widgets');

function useWidgets(params) {
  const api = useApiClient();
  return useQuery({
    queryKey: widgetKeys.list(params),
    queryFn: ({ signal }) => api.get('/widgets', { query: params, signal }).then((r) => r.data),
  });
}

function useWidget(id) {
  const api = useApiClient();
  return useQuery({
    queryKey: widgetKeys.detail(id),
    queryFn: ({ signal }) => api.get(`/widgets/${id}`, { signal }).then((r) => r.data),
  });
}

function useCreateWidget() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input) => api.post('/widgets', input).then((r) => r.data),
    // A create changes every list, but no existing detail.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: widgetKeys.lists() }),
  });
}
// --- end example feature ---

function setup() {
  const store = [{ id: 'w1', name: 'First' }];
  const fetchImpl = vi.fn(async (url, init) => {
    const json = (status, data) => new Response(JSON.stringify({ data, meta: null, errors: [] }), {
      status, headers: { 'Content-Type': 'application/json' },
    });
    if (init.method === 'POST') {
      const created = { id: `w${store.length + 1}`, ...JSON.parse(init.body) };
      store.push(created);
      return json(201, created);
    }
    if (url.startsWith('/api/widgets/')) return json(200, store.find((w) => url.endsWith(w.id)));
    return json(200, [...store]);
  });
  const queryClient = createQueryClient();
  const httpClient = createHttpClient({ baseUrl: '/api', fetchImpl, createRequestId: () => 'r' });
  const wrapper = ({ children }) => (
    <ApiClientProvider client={httpClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ApiClientProvider>
  );
  const callsTo = (pattern) => fetchImpl.mock.calls.filter(([url, init]) => init.method === 'GET' && pattern.test(url)).length;
  return { wrapper, queryClient, callsTo };
}

describe('query/mutation convention', () => {
  it('a create mutation invalidates and refetches lists, but leaves details cached', async () => {
    const { wrapper, queryClient, callsTo } = setup();
    const { result } = renderHook(
      () => ({ list: useWidgets({ page: 1 }), detail: useWidget('w1'), create: useCreateWidget() }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.list.isSuccess && result.current.detail.isSuccess).toBe(true));
    expect(result.current.list.data).toHaveLength(1);
    expect(callsTo(/\/api\/widgets\?page=1$/)).toBe(1);
    expect(callsTo(/\/api\/widgets\/w1$/)).toBe(1);

    await act(() => result.current.create.mutateAsync({ name: 'Second' }));

    await waitFor(() => expect(result.current.list.data).toHaveLength(2));
    expect(callsTo(/\/api\/widgets\?page=1$/)).toBe(2); // list refetched
    expect(callsTo(/\/api\/widgets\/w1$/)).toBe(1); // detail untouched
    expect(queryClient.getQueryState(widgetKeys.detail('w1')).isInvalidated).toBe(false);
  });

  it('useApiClient fails loudly outside the provider instead of silently using a global client', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // React logs the thrown render error
    expect(() => renderHook(() => useApiClient())).toThrow(/inside <ApiClientProvider>/);
  });
});
