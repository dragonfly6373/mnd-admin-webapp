import { describe, expect, it } from 'vitest';
import {
  accountFilter,
  customerName,
  groupContactPhones,
  normalizeSearch,
  policyDraft,
  policyFields,
  samePolicy,
  searchToSend,
  showsContact,
  withPolicyFlag,
} from './customer-copy.js';

describe('customerName', () => {
  it('prefers the full name, then the company, then the ID', () => {
    expect(customerName({ id: 'c1', firstName: 'Lan', lastName: 'Nguyen', companyName: 'Acme' })).toBe('Lan Nguyen');
    expect(customerName({ id: 'c1', firstName: null, lastName: 'Nguyen' })).toBe('Nguyen');
    expect(customerName({ id: 'c1', firstName: null, lastName: null, companyName: 'Acme' })).toBe('Acme');
    expect(customerName({ id: 'c1' })).toBe('c1');
  });
});

describe('search', () => {
  it('trims, keeps within 100 characters, and sends only from 2 characters on', () => {
    expect(normalizeSearch('  Lan ')).toBe('Lan');
    expect(normalizeSearch('x'.repeat(150))).toHaveLength(100);
    expect(searchToSend('L')).toBeUndefined();
    expect(searchToSend('')).toBeUndefined();
    expect(searchToSend('La')).toBe('La');
  });
});

describe('accountFilter', () => {
  it('maps the URL value to a boolean or nothing', () => {
    expect(accountFilter('true')).toBe(true);
    expect(accountFilter('false')).toBe(false);
    expect(accountFilter('')).toBeUndefined();
    expect(accountFilter('yes')).toBeUndefined();
  });
});

describe('field policy', () => {
  const policy = { email: true, phone: false, addresses: true, addressPhone: false, riskScore: false };
  it('lists the fields that are on or off; a missing policy is all off', () => {
    expect(policyFields(policy)).toEqual(['Email', 'Addresses']);
    expect(policyFields(policy, false)).toEqual(['Phone', 'Address phones', 'Risk score']);
    expect(policyFields(null)).toEqual([]);
  });

  it('tells whether any contact field is shown; the risk score is not contact', () => {
    expect(showsContact(policy)).toBe(true);
    expect(showsContact({ riskScore: true })).toBe(false);
    expect(showsContact(undefined)).toBe(false);
  });

  it('makes a five-flag draft from a saved policy; never-saved is all off', () => {
    expect(policyDraft({ ...policy, storeId: 's1', updatedAt: null })).toEqual(policy);
    expect(policyDraft(null)).toEqual({ email: false, phone: false, addresses: false, addressPhone: false, riskScore: false });
  });

  it('keeps address phones off without addresses (backend S2-a)', () => {
    const all = withPolicyFlag(policy, 'addressPhone', true);
    expect(all.addressPhone).toBe(true);
    expect(withPolicyFlag(all, 'addresses', false)).toMatchObject({ addresses: false, addressPhone: false, email: true });
    expect(withPolicyFlag(policyDraft(null), 'addressPhone', true).addressPhone).toBe(false);
    expect(withPolicyFlag(all, 'addresses', true).addressPhone).toBe(true); // turning addresses on keeps the choice
  });

  it('compares the flags only', () => {
    expect(samePolicy(policy, { ...policy, storeId: 's1', updatedAt: 'x' })).toBe(true);
    expect(samePolicy(policy, { ...policy, riskScore: true })).toBe(false);
    expect(samePolicy(null, policyDraft(null))).toBe(true);
  });
});

describe('groupContactPhones', () => {
  it('groups by type in a fixed order, drops empty types and lists a new type last', () => {
    const phones = [{ id: 'a', contactType: 'NOTIFICATION' }, { id: 'b', contactType: 'EMERGENCY' }, { id: 'c', contactType: 'EMERGENCY' }, { id: 'd', contactType: 'WORK' }];
    expect(groupContactPhones(phones).map((g) => [g.type, g.label, g.phones.map((p) => p.id)])).toEqual([
      ['EMERGENCY', 'Emergency contact', ['b', 'c']],
      ['NOTIFICATION', 'Important notifications', ['a']],
      ['WORK', 'WORK', ['d']],
    ]);
    expect(groupContactPhones(null)).toEqual([]);
  });
});
