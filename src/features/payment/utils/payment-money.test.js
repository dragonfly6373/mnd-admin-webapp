import { describe, expect, it } from 'vitest';
import { balancesOf, checkAmount, currencyDigits, fromMinor, isAwaitingProvider, newOperationKey, paymentState, reconcileOutcome, toMinor } from './payment-money.js';

const payment = (overrides = {}) => ({ id: 'pay_1', currencyCode: 'usd', amount: 100.5, canceledAt: null, capturedAt: null, captures: [], refunds: [], ...overrides });

describe('payment money', () => {
  it('uses the currency standard fraction digits', () => {
    expect(currencyDigits('vnd')).toBe(0);
    expect(currencyDigits('USD')).toBe(2);
    expect(currencyDigits('KWD')).toBe(3);
    expect(currencyDigits('??')).toBeNull();
  });

  it('converts exactly between decimals and minor units', () => {
    expect(toMinor(100.5, 2)).toBe(10050n);
    expect(toMinor('0.1', 2)).toBe(10n);
    expect(toMinor('12.000', 2)).toBe(1200n);
    expect(toMinor('12.345', 2)).toBeNull();
    expect(toMinor(1250000, 0)).toBe(1250000n);
    expect(toMinor(1e21, 0)).toBeNull(); // exponent form: not exact here
    expect(fromMinor(10050n, 2)).toBe('100.50');
    expect(fromMinor(5n, 2)).toBe('0.05');
    expect(fromMinor(1250000n, 0)).toBe('1250000');
  });

  it('reserves awaiting captures and refunds, and never counts declined ones', () => {
    const p = payment({
      captures: [
        { amount: 40, status: 'succeeded' },
        { amount: 10.25, status: 'requires_reconciliation' },
        { amount: 50, status: 'failed' },
      ],
      refunds: [{ amount: 5.1, status: 'succeeded' }, { amount: 1, status: 'requires_reconciliation' }, { amount: 30, status: 'failed' }],
    });
    // 0.1 + 0.2 style float sums would drift; these are exact.
    expect(balancesOf(p)).toEqual({ digits: 2, captured: 4000n, capturable: 5025n, refundable: 3390n });
    expect(balancesOf(payment({ canceledAt: '2026-11-20T00:00:00Z' })).capturable).toBe(0n);
  });

  it('describes a payment from its timestamps and captures', () => {
    expect(paymentState(payment(), balancesOf(payment())).label).toBe('Authorized');
    const partly = payment({ captures: [{ amount: 1, status: 'succeeded' }] });
    expect(paymentState(partly, balancesOf(partly)).label).toBe('Partly captured');
    expect(paymentState(payment({ capturedAt: 'x' }), balancesOf(payment())).label).toBe('Captured');
    expect(paymentState(payment({ canceledAt: 'x' }), balancesOf(payment())).label).toBe('Canceled');
  });

  it('checks an amount against the currency precision and the balance', () => {
    const usd = { digits: 2, max: 10050n, currency: 'USD' };
    expect(checkAmount(' 100,5 ', usd)).toEqual({ error: null, value: '100.50' });
    expect(checkAmount('', usd).error).toBe('Enter an amount.');
    expect(checkAmount('1e3', usd).error).toBe('Enter an amount such as 120000 or 12.50.');
    expect(checkAmount('1.005', usd).error).toBe('USD amounts have at most 2 decimal places.');
    expect(checkAmount('0', usd).error).toBe('Enter an amount above 0.');
    expect(checkAmount('100.51', usd).error).toBe('Enter at most 100.50 USD.');
    const vnd = { digits: 0, max: 1250000n, currency: 'VND' };
    expect(checkAmount('1250000', vnd).value).toBe('1250000');
    expect(checkAmount('100.5', vnd).error).toBe('VND amounts have no decimal places.');
  });

  it('makes operation keys the backend accepts', () => {
    const key = newOperationKey('refund');
    expect(key).toMatch(/^[A-Za-z0-9._:-]{1,200}$/);
    expect(key).not.toBe(newOperationKey('refund'));
  });
});

describe('reconcile wording', () => {
  it('only an attempt awaiting the provider can be asked about', () => {
    expect(isAwaitingProvider({ status: 'requires_reconciliation' })).toBe(true);
    expect(isAwaitingProvider({ status: 'succeeded' })).toBe(false);
    expect(isAwaitingProvider(null)).toBe(false);
  });

  it('says settled, declined (released) or still waiting, by the answer status', () => {
    expect(reconcileOutcome('capture', 'succeeded')).toMatchObject({ tone: 'success', title: 'The capture went through' });
    expect(reconcileOutcome('refund', 'failed')).toMatchObject({ tone: 'warning', title: 'The refund was declined' });
    expect(reconcileOutcome('refund', 'failed').body).toMatch(/released/);
    expect(reconcileOutcome('capture', 'requires_reconciliation')).toMatchObject({ tone: 'info', title: 'Still waiting for the provider' });
    expect(reconcileOutcome('capture', undefined).tone).toBe('info');
  });
});
