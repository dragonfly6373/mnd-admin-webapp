import { describe, expect, it } from 'vitest';
import { checkPlan, defaultLocation, MethodProblem, methodChoices, plannableItems, providerOf, remainingOf, toPlanDraft } from './fulfillment-plan.js';

const item = (id, quantity, fulfilledQuantity, extra = {}) => ({ orderItemId: id, title: id, quantity, fulfilledQuantity, ...extra });
const ORDER = {
  id: 'ord_1',
  items: [item('oi1', 2, 1), item('oi2', '1.5', '0'), item('oi3', 3, 3)],
  shippingMethods: [
    { id: 'sm1', name: 'Standard', shippingOptionId: 'so1', providerId: 'ghtk' },
    { id: 'sm2', name: 'Stall', shippingOptionId: null, providerId: 'SELF_DELIVERY' },
    { id: 'sm4', name: 'Unassigned', shippingOptionId: 'so4', providerId: null },
  ],
};
const STANDARD_ONLY = { ...ORDER, shippingMethods: ORDER.shippingMethods.filter((m) => m.id !== 'sm2') };

describe('fulfillment plan', () => {
  it('counts what is still unfulfilled exactly, and leaves fully fulfilled lines out', () => {
    expect(remainingOf(item('a', '0.3', '0.1'))).toBe(200000000000000000n); // 0.2 at 18 digits, no float error
    expect(remainingOf(item('a', 1, 2))).toBe(0n); // never negative
    expect(plannableItems(ORDER).map(({ item: i, remaining }) => [i.orderItemId, remaining])).toEqual([['oi1', '1'], ['oi2', '1.5']]);
  });

  it('takes the provider from the shipping method (E09-T11 D2) and marks a method without one', () => {
    const choices = methodChoices(ORDER);
    expect(choices.map((c) => [c.method.id, c.providerId, c.problem])).toEqual([
      ['sm1', 'ghtk', null],
      ['sm2', 'SELF_DELIVERY', null],
      ['sm4', null, MethodProblem.NO_PROVIDER],
    ]);
    expect(providerOf({ methodId: 'sm2' }, choices)).toBe('SELF_DELIVERY');
    expect(providerOf({ methodId: 'sm4' }, choices)).toBeNull();
    expect(providerOf({ methodId: '' }, choices)).toBeNull();
  });

  it('starts with every remaining quantity and the only usable method; the location comes from the listed ones', () => {
    expect(toPlanDraft(STANDARD_ONLY, methodChoices(STANDARD_ONLY))).toEqual({ locationId: '', methodId: 'sm1', quantities: { oi1: '1', oi2: '1.5' } });
    expect(toPlanDraft(ORDER, methodChoices(ORDER)).methodId).toBe(''); // two usable methods: the person chooses
    const listed = [{ id: 'loc1' }, { id: 'loc2' }];
    expect(defaultLocation(listed, 'loc2')).toBe('loc2'); // the store's default, when it serves the provider
    expect(defaultLocation(listed, 'loc9')).toBe('');
    expect(defaultLocation([{ id: 'loc1' }], 'loc9')).toBe('loc1'); // the only one
    expect(defaultLocation([], 'loc1')).toBe('');
  });

  it('builds the body with exact decimal strings, the option and its provider; blank and zero lines are left out', () => {
    const choices = methodChoices(ORDER);
    const { body } = checkPlan({ locationId: 'loc1', methodId: 'sm1', quantities: { oi1: '1.0', oi2: '' } }, ORDER, choices);
    expect(body).toEqual({ locationId: 'loc1', providerId: 'ghtk', shippingOptionId: 'so1', items: [{ orderItemId: 'oi1', quantity: '1' }] });
    expect(checkPlan({ locationId: 'loc1', methodId: 'sm1', quantities: { oi1: '0', oi2: '0,75' } }, ORDER, choices).body.items).toEqual([{ orderItemId: 'oi2', quantity: '0.75' }]);
    // A stall method has no shipping option: the key is left out.
    expect(checkPlan({ locationId: 'stall', methodId: 'sm2', quantities: { oi1: '1' } }, ORDER, choices).body).toEqual({ locationId: 'stall', providerId: 'SELF_DELIVERY', items: [{ orderItemId: 'oi1', quantity: '1' }] });
  });

  it('rejects a missing location or method, a bad or too large quantity, and an empty plan', () => {
    const choices = methodChoices(ORDER);
    const { errors } = checkPlan({ locationId: '', methodId: 'sm4', quantities: { oi1: '2', oi2: 'x' } }, ORDER, choices);
    expect(Object.keys(errors.fieldErrors).sort()).toEqual(['locationId', 'methodId', 'quantity.oi1', 'quantity.oi2']);
    expect(errors.fieldErrors['quantity.oi1'][0]).toBe('Enter at most 1, the quantity not yet fulfilled.');
    expect(checkPlan({ locationId: 'l', methodId: 'sm1', quantities: { oi1: '-1' } }, ORDER, choices).errors.fieldErrors['quantity.oi1']).toBeTruthy();
    expect(checkPlan({ locationId: 'l', methodId: 'sm1', quantities: { oi1: '0', oi2: '' } }, ORDER, choices).errors.formErrors).toEqual(['Enter a quantity for at least one line.']);
  });
});
