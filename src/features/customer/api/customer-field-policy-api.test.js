import { describe, expect, it, vi } from 'vitest';
import { getFieldPolicy, saveFieldPolicy } from './customer-field-policy-api.js';

const POLICY = { storeId: 's/1', email: true, phone: false, addresses: true, addressPhone: false, riskScore: false, updatedAt: null };
const client = () => ({
  get: vi.fn(async () => ({ data: POLICY, meta: null })),
  put: vi.fn(async () => ({ data: POLICY, meta: null })),
});

describe('customer field policy api', () => {
  it('reads the store policy with an encoded store ID', async () => {
    const api = client();
    const signal = new AbortController().signal;
    expect(await getFieldPolicy(api, 's/1', signal)).toEqual(POLICY);
    expect(api.get).toHaveBeenCalledWith('/stores/s%2F1/customer-field-policy', { signal });
  });

  it('sends all five flags as booleans and nothing else, with the step-up headers', async () => {
    const api = client();
    const headers = { 'X-Step-Up-Token': 'proof' };
    await saveFieldPolicy(api, 's1', { ...POLICY, email: 1, phone: undefined }, { headers });
    expect(api.put).toHaveBeenCalledWith(
      '/stores/s1/customer-field-policy',
      { email: true, phone: false, addresses: true, addressPhone: false, riskScore: false },
      { headers },
    );
  });
});
