import { describe, expect, it, vi } from 'vitest';
import { capturePayment, getOrderPayments, refundPayment } from './payment-api.js';

const client = () => ({ get: vi.fn(async () => ({ data: { collections: [] } })), post: vi.fn(async () => ({ data: { status: 'succeeded' } })) });

describe('payment api', () => {
  it('reads an order payments under the store path', async () => {
    const api = client();
    const signal = new AbortController().signal;
    expect(await getOrderPayments(api, 's 1', 'o/1', signal)).toEqual({ collections: [] });
    expect(api.get).toHaveBeenCalledWith('/stores/s%201/orders/o%2F1/payments', { signal });
  });

  it('sends capture and refund with the idempotency key next to any step-up header', async () => {
    const api = client();
    await capturePayment(api, { paymentId: 'pay_1', amount: '10.00' }, { operationKey: 'k1' });
    expect(api.post).toHaveBeenLastCalledWith('/payments/capture', { paymentId: 'pay_1', amount: '10.00' }, { headers: { 'Idempotency-Key': 'k1' } });
    await refundPayment(api, { paymentId: 'pay_1', amount: '5' }, { operationKey: 'k2', headers: { 'X-Step-Up-Token': 'proof' } });
    expect(api.post).toHaveBeenLastCalledWith('/payments/refund', { paymentId: 'pay_1', amount: '5' }, { headers: { 'X-Step-Up-Token': 'proof', 'Idempotency-Key': 'k2' } });
  });
});
