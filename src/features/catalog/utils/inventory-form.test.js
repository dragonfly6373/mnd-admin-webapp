import { describe, expect, it } from 'vitest';
import {
  adjustmentBody,
  createItemBody,
  createLocationBody,
  itemFieldFor,
  normalizeDecimal,
  quantityError,
  toItemDraft,
  toLocationDraft,
  updateItemBody,
  updateLocationBody,
  validateAdjustment,
  validateItem,
  validateLocation,
} from './inventory-form.js';

describe('quantities', () => {
  it('normalizes exact decimals without floating point', () => {
    expect(normalizeDecimal('007.500')).toBe('7.5');
    expect(normalizeDecimal('0.1')).toBe('0.1');
    expect(normalizeDecimal('2,25')).toBe('2.25');
    expect(normalizeDecimal('-0.0')).toBe('0');
    expect(normalizeDecimal('12345678901234567890.123456789012345678')).toBe('12345678901234567890.123456789012345678');
    expect(normalizeDecimal('1e3')).toBeNull();
    expect(normalizeDecimal('1.1234567890123456789')).toBeNull(); // 19 fraction digits
  });

  it('checks the sign each field needs', () => {
    expect(quantityError('0', 'positive')).toBe('Enter a number above 0.');
    expect(quantityError('-1', 'non-negative')).toBe('Enter 0 or more.');
    expect(quantityError('0', 'non-zero')).toBe('Enter a change other than 0.');
    expect(quantityError('abc', 'positive')).toBe('Enter a number, such as 12 or 2.5.');
    expect(quantityError('3', 'positive')).toBeNull();
  });
});

describe('stock adjustments', () => {
  it('signs the amount and sends the stocked quantity on screen as the expected value', () => {
    expect(adjustmentBody({ direction: 'remove', amount: '2.50', reason: 'damaged', note: ' broken ' }, 10)).toEqual({ quantity: '-2.5', reason: 'damaged', note: 'broken', expectedStockedQuantity: '10' });
    expect(adjustmentBody({ direction: 'add', amount: '5', reason: 'received', note: '' }, '0.000')).toEqual({ quantity: '5', reason: 'received', expectedStockedQuantity: '0' });
  });

  it('refuses a result below zero and "other" without a note', () => {
    expect(validateAdjustment({ direction: 'remove', amount: '11', reason: 'lost', note: '' }, '10')).toEqual({ amount: 'Stock cannot go below 0.' });
    expect(validateAdjustment({ direction: 'add', amount: '1', reason: 'other', note: ' ' }, '10')).toEqual({ note: 'Explain the change when the reason is Other.' });
    expect(validateAdjustment({ direction: 'remove', amount: '10', reason: 'count_correction', note: '' }, '10')).toEqual({});
  });
});

describe('inventory items', () => {
  const ITEM = { id: 'it1', sku: 'TEE', title: 'Tee', description: null, thumbnail: null, requiresShipping: true, unitOfMeasure: null, originCountry: null, hsCode: null, midCode: null, material: null, weight: 100, length: null, height: null, width: null };

  it('updates only what changed; dimensions are whole numbers and cannot be cleared', () => {
    const draft = toItemDraft(ITEM);
    expect(updateItemBody(ITEM, draft)).toBeNull();
    expect(updateItemBody(ITEM, { ...draft, sku: '', requiresShipping: false, width: '30' })).toEqual({ requiresShipping: false, sku: '', width: 30 });
    expect(validateItem({ ...draft, weight: '', height: '1.5' }, ITEM)).toEqual({ weight: 'A saved value cannot be removed. Enter 0 instead.', height: 'Enter a whole number of 0 or more.' });
  });

  it('a linked create sends the variant with an exact quantity per unit (TASK-024, backend E04-T12 Q1)', () => {
    const draft = toItemDraft(null, { linked: true });
    expect(draft.requiredQuantity).toBe('1');
    expect(createItemBody({ ...draft, sku: ' MUG-1 ', requiredQuantity: '0.250' }, { productId: 'p1', variantId: 'var1' })).toEqual({
      requiresShipping: true,
      sku: 'MUG-1',
      variant: { productId: 'p1', variantId: 'var1', requiredQuantity: '0.25' },
    });
    expect(createItemBody(toItemDraft(null))).toEqual({ requiresShipping: true }); // unlinked: shared, no variant
    expect(validateItem({ ...draft, requiredQuantity: '0' })).toEqual({ requiredQuantity: 'Enter a number above 0.' });
    expect(validateItem({ ...draft, requiredQuantity: '1.5' })).toEqual({});
    expect(validateItem(toItemDraft(null))).toEqual({}); // no quantity field without a link
    expect(itemFieldFor('variant.requiredQuantity')).toBe('requiredQuantity');
    expect(itemFieldFor('variant')).toBe('requiredQuantity');
    expect(itemFieldFor('sku')).toBe('sku');
  });
});

describe('stock locations', () => {
  it('a new location defaults to VN but sends no address until a street address is typed', () => {
    const draft = { ...toLocationDraft(null), name: 'Main' };
    expect(createLocationBody(draft)).toEqual({ name: 'Main' });
    expect(validateLocation(draft)).toEqual({});
    expect(createLocationBody({ ...draft, address1: '1 Le Loi', city: 'HCMC' })).toEqual({ name: 'Main', address: { address1: '1 Le Loi', city: 'HCMC', countryCode: 'VN' } });
    expect(validateLocation({ ...draft, city: 'HCMC' })).toEqual({ address1: 'Enter the street address, or clear every address field.' });
  });

  it('an existing address sends only changed fields, "" clearing optional ones', () => {
    const location = { id: 'l1', name: 'Main', address: { address1: '1 Le Loi', address2: 'Floor 2', company: null, city: 'HCMC', province: null, provinceId: null, districtId: null, wardId: null, postalCode: null, countryCode: 'VN', phone: null } };
    const draft = toLocationDraft(location);
    expect(updateLocationBody(location, draft)).toBeNull();
    expect(updateLocationBody(location, { ...draft, address2: '', countryCode: 'vn', name: 'Main WH' })).toEqual({ name: 'Main WH', address: { address2: '' } });
    expect(validateLocation({ ...draft, address1: '' }, location)).toEqual({ address1: 'Enter the street address, or clear every address field.' });
  });
});
