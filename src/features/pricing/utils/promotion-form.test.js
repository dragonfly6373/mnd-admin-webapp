import { describe, expect, it } from 'vitest';
import { checkBudget, checkCampaign, toBudgetForm } from './campaign-form.js';
import { checkPromotion, formSignature, readOnlyReason, toForm } from './promotion-form.js';

const P = new Map([['VND', 0], ['USD', 2]]);
const base = () => ({ ...toForm(null), code: ' SPRING10 ', method: { type: 'percentage', targetType: 'items', allocation: 'each', value: '10', currencyCode: '', targetRules: [] } });

describe('checkPromotion', () => {
  it('builds a percentage promotion: no currency, trimmed code, usage limit as a number', () => {
    const { body, errors } = checkPromotion({ ...base(), usageLimit: '100', campaignId: '' }, P);
    expect(errors).toEqual({});
    expect(body).toEqual({
      code: 'SPRING10', status: 'draft', automatic: false, taxInclusive: false, campaignId: null, usageLimit: 100,
      applicationMethod: { type: 'percentage', targetType: 'items', allocation: 'each', value: '10', currencyCode: null, targetRules: [] }, rules: [],
    });
  });
  it('builds a fixed promotion at the currency precision with ordered rules sent as numbers', () => {
    const form = { ...base(), method: { type: 'fixed', targetType: 'order', allocation: 'once', value: '50000', currencyCode: 'vnd', targetRules: [] }, rules: [{ key: 'r', attribute: 'order.total', operator: 'gte', description: ' ', values: '200000' }] };
    const { body } = checkPromotion(form, P);
    expect(body.applicationMethod).toMatchObject({ type: 'fixed', value: '50000', currencyCode: 'VND' });
    expect(body.rules).toEqual([{ attribute: 'order.total', operator: 'gte', description: null, values: ['200000'] }]);
  });
  it('checks percentage bounds, currency precision, the order target and one-value comparisons', () => {
    expect(checkPromotion({ ...base(), method: { ...base().method, value: '100.5' } }, P).errors['applicationMethod.value']).toMatch(/at most 100/);
    const fixed = { ...base(), method: { type: 'fixed', targetType: 'items', allocation: 'each', value: '10.5', currencyCode: 'VND', targetRules: [] } };
    expect(checkPromotion(fixed, P).errors['applicationMethod.value']).toMatch(/no decimal places/);
    expect(checkPromotion({ ...base(), method: { ...base().method, targetType: 'order', allocation: 'each' } }, P).errors['applicationMethod.allocation']).toBeTruthy();
    const errors = checkPromotion({ ...base(), rules: [{ key: 'a', attribute: 'x', operator: 'lt', description: '', values: '1, 2' }, { key: 'b', attribute: 'x', operator: 'gt', description: '', values: 'abc' }] }, P).errors;
    expect(errors['rules.0.values']).toMatch(/exactly one/);
    expect(errors['rules.1.values']).toMatch(/number/);
  });
  it('ignores spacing when comparing with the saved form', () => {
    const saved = { code: 'A', status: 'active', automatic: true, taxInclusive: false, campaignId: null, usageLimit: null, used: 0, type: 'standard', rules: [], applicationMethod: { type: 'percentage', targetType: 'items', allocation: 'each', value: 10, currencyCode: null, targetRules: [], buyRules: [] } };
    expect(formSignature(toForm(saved))).toBe(formSignature({ ...toForm(saved), code: ' A ' }));
  });
  it('is read only for buy-and-get, quantity limits and buy rules, decided from the shape', () => {
    expect(readOnlyReason(null)).toBeNull();
    const standard = { type: 'standard', applicationMethod: { type: 'fixed', maxQuantity: null, applyToQuantity: null, buyRulesMinQuantity: null, buyRules: [] } };
    expect(readOnlyReason(standard)).toBeNull();
    expect(readOnlyReason({ ...standard, type: 'buyget' })).toMatch(/not a standard/);
    expect(readOnlyReason({ ...standard, applicationMethod: { ...standard.applicationMethod, maxQuantity: 3 } })).toMatch(/quantity limits/);
  });
});

describe('campaign and budget forms', () => {
  it('checks the campaign window and sends instants', () => {
    expect(checkCampaign({ name: 'A', description: '', campaignIdentifier: 'a', startsAt: '2026-12-05T10:00', endsAt: '2026-12-05T09:00' }).errors.endsAt).toBeTruthy();
    const { body } = checkCampaign({ name: ' A ', description: '', campaignIdentifier: ' a-1 ', startsAt: '', endsAt: '' });
    expect(body).toEqual({ name: 'A', description: null, campaignIdentifier: 'a-1', startsAt: null, endsAt: null });
  });
  it('a spend budget needs a currency at its precision; a usage budget a whole limit and no currency', () => {
    expect(checkBudget({ type: 'spend', currencyCode: '', attribute: '', limit: '5' }, P).errors.currencyCode).toBeTruthy();
    expect(checkBudget({ type: 'spend', currencyCode: 'VND', attribute: '', limit: '1000.5' }, P).errors.limit).toMatch(/no decimal places/);
    expect(checkBudget({ type: 'spend', currencyCode: 'usd', attribute: '', limit: '12,5' }, P).body).toEqual({ type: 'spend', currencyCode: 'USD', attribute: null, limit: '12.50' });
    expect(checkBudget({ type: 'usage', currencyCode: 'VND', attribute: 'x', limit: '2.5' }, P).errors.limit).toMatch(/whole/);
    expect(checkBudget({ type: 'usage', currencyCode: 'VND', attribute: 'x', limit: '' }, P).body).toEqual({ type: 'usage', currencyCode: null, attribute: null, limit: null });
  });
  it('a by-attribute budget needs a valid attribute', () => {
    expect(checkBudget({ type: 'use_by_attribute', currencyCode: '', attribute: 'Bad', limit: '3' }, P).errors.attribute).toBeTruthy();
    expect(checkBudget({ type: 'use_by_attribute', currencyCode: '', attribute: 'customer.id', limit: '3' }, P).body.attribute).toBe('customer.id');
  });
  it('shows a saved spend limit at the currency precision', () => {
    expect(toBudgetForm({ type: 'spend', currencyCode: 'USD', attribute: null, limit: 12.5 }, P).limit).toBe('12.50');
    expect(toBudgetForm({ type: 'usage', currencyCode: null, attribute: null, limit: null }, P).limit).toBe('');
  });
});
