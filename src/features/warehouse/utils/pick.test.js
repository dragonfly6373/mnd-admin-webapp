import { describe, expect, it } from 'vitest';
import { ApiRequestError, ErrorKind, errorReason as errorReasonOf } from '@common/api/api-error.js';
import { checkPicked, compareQuantity, describePickFailure, normalizeQuantity, pickBody, pickProgress, pickRows } from './pick.js';

const refusal = (kind, status, reason) => new ApiRequestError({ kind, status, errors: [{ code: 'DOMAIN_CONFLICT', message: 'x', reason }] });

describe('quantities', () => {
  it('normalizes and compares exact decimals', () => {
    expect(normalizeQuantity(' 1,50 ')).toBe('1.5');
    expect(normalizeQuantity('007')).toBe('7');
    expect(normalizeQuantity('-1')).toBeNull();
    expect(normalizeQuantity('1e3')).toBeNull();
    expect(compareQuantity('0.1', 0.1)).toBe(0);
    expect(compareQuantity('0.30000000000000001', '0.3')).toBe(1); // beyond what a float can tell apart
  });

  it('checks a pick against the planned quantity', () => {
    expect(checkPicked('2', 2)).toEqual({ quantity: '2' });
    expect(checkPicked('2.5', 2).error).toMatch(/at most 2/);
    expect(checkPicked('abc', 2).error).toMatch(/Enter a number/);
    expect(pickBody('1', '0.0')).toEqual({ pickedQuantity: '1', expectedPickedQuantity: '0' });
  });
});

describe('views', () => {
  const view = {
    fulfillment: { items: [{ id: 'fi-1', title: 'Cup' }, { id: 'fi-2', title: 'Plate' }] },
    picks: [{ itemId: 'fi-1', quantity: 2, pickedQuantity: 2, revision: 1 }, { itemId: 'fi-2', quantity: 3, pickedQuantity: 1, revision: 1 }],
    pickComplete: false,
  };
  it('joins picks with items and counts finished items', () => {
    expect(pickRows(view).map((r) => [r.id, r.item.title])).toEqual([['fi-1', 'Cup'], ['fi-2', 'Plate']]);
    expect(pickProgress(view)).toEqual({ items: 2, done: 1, complete: false });
  });
});

describe('describePickFailure: branches on the stable reason, never the message', () => {
  it('a stale version or quantity reloads and applies nothing', () => {
    expect(describePickFailure(refusal(ErrorKind.CONFLICT, 409, 'staleFulfillmentVersion'))).toMatchObject({ reload: true, title: expect.stringContaining('this fulfillment changed') });
    expect(describePickFailure(refusal(ErrorKind.CONFLICT, 409, 'stalePickedQuantity'))).toMatchObject({ reload: true, title: expect.stringContaining('another station') });
    expect(describePickFailure(refusal(ErrorKind.CONFLICT, 409, 'fulfillmentNotPickable'))).toMatchObject({ reload: true });
  });
  it('an unknown 409 reason still reloads; a 400 over-pick does not; 404 and 403 differ', () => {
    expect(describePickFailure(refusal(ErrorKind.CONFLICT, 409, 'somethingNew'))).toMatchObject({ reload: true });
    expect(describePickFailure(refusal(ErrorKind.VALIDATION, 400, 'pickedExceedsQuantity'))).toMatchObject({ reload: false });
    expect(describePickFailure(refusal(ErrorKind.NOT_FOUND, 404))).toMatchObject({ reload: true });
    expect(describePickFailure(refusal(ErrorKind.FORBIDDEN, 403))).toMatchObject({ reload: false });
    expect(describePickFailure(new ApiRequestError({ kind: ErrorKind.SERVER, status: 500 }))).toBeNull();
  });
  it('the message text plays no part', () => {
    const error = new ApiRequestError({ kind: ErrorKind.CONFLICT, status: 409, errors: [{ code: 'DOMAIN_CONFLICT', message: 'staleFulfillmentVersion' }] });
    expect(describePickFailure(error).title).toBe('Not saved: this fulfillment changed'); // generic 409 wording, found by kind
    expect(errorReasonOf(error)).toBeNull();
  });
});

