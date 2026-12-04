import { describe, expect, it, vi } from 'vitest';
import { confirmTransferReceived, getPayeeAccount, savePayeeAccount } from './payee-api.js';

const client = () => ({ get: vi.fn(async () => ({ data: { account: null } })), put: vi.fn(async () => ({ data: { account: {} } })), post: vi.fn(async () => ({ data: { status: 'succeeded' } })) });

describe('payee api', () => {
  it('reads and writes the payee account under the store path, with the step-up header on the write', async () => {
    const c = client();
    const signal = new AbortController().signal;
    expect(await getPayeeAccount(c, 's 1', signal)).toEqual({ account: null });
    expect(c.get).toHaveBeenCalledWith('/stores/s%201/payments/payee-account', { signal });
    const body = { bankBin: '970436', accountNumber: '1', accountName: 'A' };
    await savePayeeAccount(c, 's1', body, { headers: { 'X-Step-Up-Token': 'p' } });
    expect(c.put).toHaveBeenCalledWith('/stores/s1/payments/payee-account', body, { headers: { 'X-Step-Up-Token': 'p' } });
  });
  it('confirms a transfer with a POST that has no body, encoding the collection ID', async () => {
    const c = client();
    await confirmTransferReceived(c, 's1', 'pc/1');
    expect(c.post).toHaveBeenCalledWith('/stores/s1/payments/pc%2F1/confirm-received');
  });
});
