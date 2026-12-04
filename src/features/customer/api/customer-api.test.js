import { describe, expect, it, vi } from 'vitest';
import { getCustomer, listContactPhones, listCustomers } from './customer-api.js';

const client = (data) => ({ get: vi.fn(async () => ({ data, meta: null })) });

describe('customer api', () => {
  it('reads the page from the body and leaves empty filters out of the query', async () => {
    const api = client({ data: [{ id: 'c1' }], total: 41, page: 2, limit: 20 });
    const signal = new AbortController().signal;
    expect(await listCustomers(api, 's 1', { q: 'Lan', relation: '', groupId: '', page: 2 }, signal)).toEqual({ rows: [{ id: 'c1' }], total: 41, page: 2, limit: 20 });
    expect(api.get).toHaveBeenCalledWith('/stores/s%201/customers', {
      query: { q: 'Lan', groupId: undefined, relation: undefined, hasAccount: undefined, createdFrom: undefined, createdTo: undefined, page: 2, limit: 20 },
      signal,
    });
  });

  it('sends hasAccount false (not only true) and encodes the customer ID', async () => {
    const api = client({ data: [], total: 0, page: 0, limit: 20 });
    await listCustomers(api, 's1', { hasAccount: false });
    expect(api.get.mock.calls[0][1].query.hasAccount).toBe(false);
    const one = client({ id: 'c/1' });
    expect(await getCustomer(one, 's1', 'c/1')).toEqual({ id: 'c/1' });
    expect(one.get.mock.calls[0][0]).toBe('/stores/s1/customers/c%2F1');
  });
});

describe('contact phones api', () => {
  it('reads the staff list under the customer and encodes both IDs', async () => {
    const client = { get: vi.fn(async () => ({ data: [{ id: 'cp1' }] })) };
    const signal = new AbortController().signal;
    expect(await listContactPhones(client, 's 1', 'c/1', signal)).toEqual([{ id: 'cp1' }]);
    expect(client.get).toHaveBeenCalledWith('/stores/s%201/customers/c%2F1/contact-phones', { signal });
  });

  it('treats an empty answer as no phones', async () => {
    expect(await listContactPhones({ get: async () => ({ data: null }) }, 's1', 'c1')).toEqual([]);
  });
});
