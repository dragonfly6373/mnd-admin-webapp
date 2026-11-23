import { describe, expect, it, vi } from 'vitest';
import { addGroupMember, createGroup, listGroupMembers, listGroups, removeGroupMember } from './customer-group-api.js';

const client = (data) => ({
  get: vi.fn(async () => ({ data, meta: null })),
  post: vi.fn(async () => ({ data, meta: null })),
  put: vi.fn(async () => ({ data, meta: null })),
  delete: vi.fn(async () => ({ data: null, meta: null })),
});

describe('customer group api', () => {
  it('lists the store groups by storeId query, and creates with storeId and name only', async () => {
    const api = client([{ id: 'g1', name: 'VIP' }]);
    const signal = new AbortController().signal;
    expect(await listGroups(api, 's1', signal)).toEqual([{ id: 'g1', name: 'VIP' }]);
    expect(api.get).toHaveBeenCalledWith('/customer-groups', { query: { storeId: 's1' }, signal });
    await createGroup(api, { storeId: 's1', name: 'Wholesale' });
    expect(api.post).toHaveBeenCalledWith('/customer-groups', { storeId: 's1', name: 'Wholesale' });
  });

  it('encodes group and customer IDs in member paths; PUT sends no body', async () => {
    const api = client([]);
    expect(await listGroupMembers(api, 'g/1')).toEqual([]);
    expect(api.get.mock.calls[0][0]).toBe('/customer-groups/g%2F1/customers');
    await addGroupMember(api, 'g/1', 'c 1');
    expect(api.put).toHaveBeenCalledWith('/customer-groups/g%2F1/customers/c%201');
    await removeGroupMember(api, 'g/1', 'c 1');
    expect(api.delete).toHaveBeenCalledWith('/customer-groups/g%2F1/customers/c%201');
  });

  it('treats a missing list body as empty', async () => {
    expect(await listGroups(client(null), 's1')).toEqual([]);
    expect(await listGroupMembers(client(null), 'g1')).toEqual([]);
  });
});
