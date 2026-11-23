import { describe, expect, it } from 'vitest';
import { accountFilter, customerName, normalizeSearch, policyFields, searchToSend, showsContact } from './customer-copy.js';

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
});
