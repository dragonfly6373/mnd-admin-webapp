import { describe, expect, it } from 'vitest';
import { toChannelBody, toTargetBody, validateChannel, validateTarget } from './target-form.js';

const draft = (over) => ({ groupIds: [], amount: '', currency: '', ...over });

describe('target form', () => {
  it('accepts an empty draft and sends only the version (clears the target)', () => {
    expect(validateTarget(draft(), { postDelivery: true })).toEqual({});
    expect(toTargetBody(draft(), 4)).toEqual({ version: 4 });
  });
  it('needs an amount and an upper-case currency together, for post-delivery surveys only', () => {
    expect(validateTarget(draft({ amount: '100000', currency: 'VND' }), { postDelivery: true })).toEqual({});
    expect(validateTarget(draft({ amount: '0', currency: 'VND' }), { postDelivery: true }).amount).toBeTruthy();
    expect(validateTarget(draft({ amount: '5', currency: 'vnd' }), { postDelivery: true }).currency).toBeTruthy();
    expect(validateTarget(draft({ amount: '5', currency: 'VND' }), { postDelivery: false }).amount).toBeTruthy();
    expect(toTargetBody(draft({ groupIds: ['g1'], amount: '12.5', currency: 'USD' }), 2)).toEqual({ version: 2, customerGroupIds: ['g1'], minOrderTotal: { amount: '12.5', currencyCode: 'USD' } });
  });
  it('checks a link code, name and limit', () => {
    expect(validateChannel({ code: 'table_1', label: 'Table 1', maxResponses: '' })).toEqual({});
    expect(validateChannel({ code: 'Table', label: '', maxResponses: '0' })).toEqual({ code: expect.any(String), label: expect.any(String), maxResponses: expect.any(String) });
    expect(toChannelBody({ code: ' a ', label: ' A ', maxResponses: '30' })).toEqual({ code: 'a', label: 'A', maxResponses: 30 });
  });
});
