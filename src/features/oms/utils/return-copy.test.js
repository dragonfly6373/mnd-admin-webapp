import { describe, expect, it } from 'vitest';
import { checkInspection, checkShipment, describeReturnRefusal, describeReturnStale, initialInspection, isReplaySafeShipment, mayCancelReturn, mayInspectReturn, mayRecordShipment, newlyAccepted, RETURN_REASON_COPY, returnReasonOf } from './return-copy.js';

const items = [
  { id: 'ri1', lineItemId: 'li1', quantity: 3, receivedQuantity: 1, damagedQuantity: 0 },
  { id: 'ri2', lineItemId: 'li2', quantity: 2, receivedQuantity: 0, damagedQuantity: 0 },
];

describe('return rules', () => {
  it('cancels only while nothing was inspected; inspects while units remain and it is not canceled', () => {
    expect(mayCancelReturn({ status: 'requested', items: [items[1]] })).toBe(true);
    expect(mayCancelReturn({ status: 'requested', items })).toBe(false);
    expect(mayCancelReturn({ status: 'canceled', items: [items[1]] })).toBe(false);
    expect(mayInspectReturn({ status: 'partially_received', items })).toBe(true);
    expect(mayInspectReturn({ status: 'received', items: [{ ...items[0], receivedQuantity: 3 }] })).toBe(false);
    expect(mayInspectReturn({ status: 'canceled', items })).toBe(false);
  });

  it('starts from the stored totals', () => {
    expect(initialInspection(items)).toEqual({ ri1: { received: '1', damaged: '0' }, ri2: { received: '0', damaged: '0' } });
  });

  it('refuses totals below the stored ones, above the request, fractional, or damaged above received', () => {
    const base = initialInspection(items);
    expect(checkInspection(items, { ...base, ri1: { received: '0', damaged: '0' } }).errors.ri1.received).toMatch(/At least 1/);
    expect(checkInspection(items, { ...base, ri2: { received: '3', damaged: '0' } }).errors.ri2.received).toMatch(/At most 2/);
    expect(checkInspection(items, { ...base, ri2: { received: '1.5', damaged: '0' } }).errors.ri2.received).toMatch(/whole number/);
    expect(checkInspection(items, { ...base, ri2: { received: '1', damaged: '2' } }).errors.ri2.damaged).toMatch(/Cannot exceed/);
    expect(checkInspection(items, { ...base, ri1: { received: '2', damaged: '0' }, ri2: { received: '1', damaged: '1' } })).toEqual({
      errors: {},
      lines: [
        { returnItemId: 'ri1', receivedQuantity: 2, damagedQuantity: 0 },
        { returnItemId: 'ri2', receivedQuantity: 1, damagedQuantity: 1 },
      ],
    });
  });

  it('counts only newly accepted undamaged units', () => {
    const lines = [
      { returnItemId: 'ri1', receivedQuantity: 3, damagedQuantity: 1 },
      { returnItemId: 'ri2', receivedQuantity: 1, damagedQuantity: 1 },
    ];
    expect(newlyAccepted(items, lines)).toBe(1); // ri1: 2 accepted now vs 1 before; ri2: none
  });
});

describe('refusal reasons (store-api run 34)', () => {
  const refusal = (reason, message = 'backend text') => ({ kind: 'conflict', message, errors: [{ code: 'DOMAIN_CONFLICT', message, reason }] });
  const CODES = ['returnNotDelivered', 'returnWindowClosed', 'returnQuantityExceeded', 'returnAlreadyInspected', 'returnCanceled', 'returnNotActionable', 'returnNotRefundableAutomatically', 'returnRefundBalanceTooLow', 'returnNoLines', 'returnLineInvalid', 'returnQuantityInvalid', 'returnQuantityOutOfBounds', 'returnNotShippable'];

  it('has staff copy for every documented reason', () => {
    expect(Object.keys(RETURN_REASON_COPY).sort()).toEqual([...CODES].sort());
    for (const code of CODES) expect(describeReturnRefusal(refusal(code))).toBe(RETURN_REASON_COPY[code]);
  });

  it('reads the reason from the error list and falls back to the backend message for an unknown or missing one', () => {
    expect(returnReasonOf(refusal('returnCanceled'))).toBe('returnCanceled');
    expect(returnReasonOf({ errors: [{ code: 'X', message: 'm' }] })).toBeNull();
    expect(describeReturnRefusal(refusal('somethingNew', 'Brand new text'))).toBe('Brand new text');
    expect(describeReturnRefusal({ message: '' })).toBe('The return could not be changed.');
  });

  it('a stale 409 says why and that the return was refreshed; a 404 keeps its own wording', () => {
    expect(describeReturnStale(refusal('returnCanceled'))).toBe(`${RETURN_REASON_COPY.returnCanceled} The return has been refreshed.`);
    expect(describeReturnStale(refusal(undefined, 'Old text'))).toBe('Old text The return has been refreshed.');
    expect(describeReturnStale({ kind: 'not-found' })).toMatch(/no longer in this store/);
  });
});

describe('return shipments rules', () => {
  it('records only while the return is open', () => {
    expect(mayRecordShipment({ status: 'requested' })).toBe(true);
    expect(mayRecordShipment({ status: 'partially_received' })).toBe(true);
    expect(mayRecordShipment({ status: 'received' })).toBe(false);
    expect(mayRecordShipment({ status: 'canceled' })).toBe(false);
    expect(mayRecordShipment(null)).toBe(false);
  });

  it('builds the body from trimmed fields and leaves blank optional ones out', () => {
    const { body, errors } = checkShipment({ method: 'SELF_SHIP', carrierName: ' ', trackingCode: ' T-1 ', shippedAt: '2026-12-01T08:30', note: '' });
    expect(errors).toEqual({});
    expect(body).toEqual({ method: 'SELF_SHIP', trackingCode: 'T-1', shippedAt: new Date('2026-12-01T08:30').toISOString() });
    expect(checkShipment({ method: 'BUYER_DROP_OFF' }).body).toEqual({ method: 'BUYER_DROP_OFF' });
  });

  it('refuses an unknown method, over-long text and an unreadable date, with no body', () => {
    const { body, errors } = checkShipment({ method: 'CARRIER', trackingCode: 'x'.repeat(101), note: 'n'.repeat(501), carrierName: 'c'.repeat(101), shippedAt: 'nope' });
    expect(body).toBeNull();
    expect(Object.keys(errors).sort()).toEqual(['carrierName', 'method', 'note', 'shippedAt', 'trackingCode']);
  });

  it('a replay is harmless only with a tracking code; the refusal reason has our wording', () => {
    expect(isReplaySafeShipment({ method: 'SELF_SHIP', trackingCode: 'T' })).toBe(true);
    expect(isReplaySafeShipment({ method: 'SELF_SHIP' })).toBe(false);
    expect(describeReturnRefusal({ errors: [{ reason: 'returnNotShippable', message: 'x' }] })).toBe(RETURN_REASON_COPY.returnNotShippable);
  });
});
