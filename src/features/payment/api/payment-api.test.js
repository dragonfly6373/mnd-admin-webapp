import { describe, expect, it, vi } from 'vitest';
import { capturePayment, getOrderPayments, listReconciliationWorklist, reconcileOperation, refundPayment } from './payment-api.js';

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

describe('reconcile api', () => {
  it('posts without a body to the capture or refund of the payment, encoding every ID', async () => {
    const c = client();
    await reconcileOperation(c, 's 1', 'capture', 'pay/1', 'cap 1');
    expect(c.post).toHaveBeenLastCalledWith('/stores/s%201/payments/pay%2F1/captures/cap%201/reconcile');
    await reconcileOperation(c, 's1', 'refund', 'pay_1', 'ref_1');
    expect(c.post).toHaveBeenLastCalledWith('/stores/s1/payments/pay_1/refunds/ref_1/reconcile');
  });
});

describe('reconciliation worklist api', () => {
  it('reads one page under the store path and normalizes the envelope', async () => {
    const c = { get: vi.fn(async () => ({ data: [{ operationId: 'cap_1' }], meta: { total: 41, page: 1, limit: 20 } })) };
    const signal = new AbortController().signal;
    expect(await listReconciliationWorklist(c, 's 1', { page: 1, limit: 20 }, signal)).toEqual({ rows: [{ operationId: 'cap_1' }], total: 41, page: 1, limit: 20 });
    expect(c.get).toHaveBeenCalledWith('/stores/s%201/payment-reconciliation-worklist', { query: { page: 1, limit: 20 }, signal });
  });

  it('falls back to the asked page and an empty list', async () => {
    const c = { get: vi.fn(async () => ({ data: null })) };
    expect(await listReconciliationWorklist(c, 's1')).toEqual({ rows: [], total: 0, page: 0, limit: 30 });
  });
});

describe('worklist operationKind (TASK-053)', () => {
  it('sends operationKind only for capture or refund', async () => {
    const c = { get: vi.fn(async () => ({ data: [], meta: { total: 0 } })) };
    await listReconciliationWorklist(c, 's1', { page: 0, limit: 30, operationKind: 'refund' });
    expect(c.get.mock.calls[0][1].query).toEqual({ page: 0, limit: 30, operationKind: 'refund' });
    await listReconciliationWorklist(c, 's1', { page: 0, limit: 30, operationKind: 'Refund' });
    expect(c.get.mock.calls[1][1].query).toEqual({ page: 0, limit: 30 });
  });
});
