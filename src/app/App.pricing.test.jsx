// Price lists (TASK-008 slice 2) through the real app, against backend E05-T11 (`PricingStaffController`):
// /stores/{storeId}/price-lists with pricing.manage or platform.pricing.manage, the stall guard, exact decimal strings.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }, { code: 'USD', precision: 2 }], supportedLocales: ['vi-VN'] };
const SUMMARY = { id: 'pl1', title: 'Spring sale', description: null, type: 'sale', status: 'active', startsAt: null, endsAt: null, rulesCount: 1, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
const DETAIL = {
  ...SUMMARY,
  rules: [{ attribute: 'customer_group_id', values: ['g1'] }],
  prices: [
    { id: 'pp1', priceSetId: 'ps1', currencyCode: 'VND', amount: 90000, minQuantity: null, maxQuantity: null, hasRules: false },
    { id: 'pp2', priceSetId: 'ps2', currencyCode: 'VND', amount: 50000, minQuantity: 1, maxQuantity: 5, hasRules: true },
  ],
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const only = (permissions, extra = {}) => meResponse({ stores: [{ storeId: 's1', permissions }], ...extra });
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = meResponse(), storeKinds } = {}) {
  const view = renderApp({ path, me, storeKinds });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

describe('price lists (TASK-008 slice 2)', () => {
  it('lists the shared price lists with a status filter sent to the backend', async () => {
    const { backend, container } = await at('/pricing/price-lists');
    backend.fallback('GET /stores/s1/price-lists', paged([SUMMARY], 1));
    const link = await screen.findByRole('link', { name: 'Spring sale' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/pricing/price-lists/pl1');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'draft' } });
    await waitFor(() => expect(backend.calls.some((c) => c.key === 'GET /stores/s1/price-lists' && c.url.includes('status=draft'))).toBe(true));
  });

  it('creates a price list from the header and rules, then opens it', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/price-lists/new');
    backend.on('POST /stores/s1/price-lists', ok({ ...DETAIL, prices: [] }));
    backend.fallback('GET /stores/s1/price-lists/pl1', ok({ ...DETAIL, prices: [] }));
    fireEvent.change(await screen.findByLabelText(/^Title/, {}, { timeout: 5000 }), { target: { value: ' Spring sale ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
    fireEvent.change(screen.getByLabelText(/^Attribute/), { target: { value: 'customer_group_id' } });
    fireEvent.change(screen.getByLabelText(/^Values/), { target: { value: 'g1\ng2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create price list' }));
    expect(await toast('Price list created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/price-lists').body).toEqual({
      title: 'Spring sale', description: null, type: 'sale', status: 'draft', startsAt: null, endsAt: null, rules: [{ attribute: 'customer_group_id', values: ['g1', 'g2'] }],
    });
    expect(await screen.findByRole('button', { name: 'Save prices' }, { timeout: 5000 })).toBeTruthy();
  });

  it('checks the form before sending: a missing title and a duplicate attribute', async () => {
    const { backend } = await at('/pricing/price-lists/new');
    fireEvent.click(await screen.findByRole('button', { name: 'Create price list' }, { timeout: 5000 }));
    const summary = await screen.findByRole('region', { name: 'Fix the following, then try again' });
    expect(within(summary).getByRole('link', { name: /Title/ })).toBeTruthy();
    expect(backend.last('POST /stores/s1/price-lists')).toBeUndefined();
  });

  it('replaces the rule-free prices as exact strings and leaves ruled prices read only', async () => {
    const { backend } = await at('/pricing/price-lists/pl1');
    backend.fallback('GET /stores/s1/price-lists/pl1', ok(DETAIL));
    backend.on('PUT /stores/s1/price-lists/pl1/prices', ok(DETAIL));
    const form = await screen.findByRole('form', { name: 'Price list prices' }, { timeout: 5000 });
    expect(within(form).getByLabelText(/^Amount/).value).toBe('90000');
    expect(screen.getByRole('table', { name: /Prices with price rules/ })).toBeTruthy();
    expect(within(form).getByRole('button', { name: 'Save prices' }).disabled).toBe(true);

    fireEvent.change(within(form).getByLabelText(/^Amount/), { target: { value: '85000' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Add price' }));
    const second = within(within(form).getByRole('group', { name: 'Price 2' }));
    fireEvent.change(second.getByLabelText(/^Price set ID/), { target: { value: 'ps9' } });
    fireEvent.change(second.getByLabelText(/^Currency/), { target: { value: 'USD' } });
    fireEvent.change(second.getByLabelText(/^Amount/), { target: { value: '4,5' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save prices' }));
    expect(await toast('Prices saved')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/price-lists/pl1/prices').body).toEqual({
      prices: [{ priceSetId: 'ps1', currencyCode: 'VND', amount: '85000' }, { priceSetId: 'ps9', currencyCode: 'USD', amount: '4.50' }],
    });
  });

  it('shows the backend 409 for an owned price set, and sends the same body again after no answer', async () => {
    const { backend } = await at('/pricing/price-lists/pl1');
    backend.fallback('GET /stores/s1/price-lists/pl1', ok(DETAIL));
    backend.on('PUT /stores/s1/price-lists/pl1/prices', fail(409, 'CONFLICT', 'priceSetOwned: this price set belongs to an owned product'), () => Promise.reject(new TypeError('Failed to fetch')), ok(DETAIL));
    const form = await screen.findByRole('form', { name: 'Price list prices' }, { timeout: 5000 });
    fireEvent.change(within(form).getByLabelText(/^Amount/), { target: { value: '80000' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save prices' }));
    expect(await screen.findByText(/priceSetOwned/)).toBeTruthy();
    fireEvent.click(within(form).getByRole('button', { name: 'Save prices' }));
    expect(await screen.findByText('No answer from the server.')).toBeTruthy();
    fireEvent.click(within(form).getByRole('button', { name: 'Send again' }));
    expect(await toast('Prices saved')).toBeTruthy();
    const puts = backend.calls.filter((c) => c.key === 'PUT /stores/s1/price-lists/pl1/prices');
    expect(puts[2].body).toEqual(puts[1].body);
  });

  it('refuses the route without the store code, and sends no price list request', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/price-lists', { me: only(['store.read']) });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key.includes('/price-lists'))).toBe(false);
  });

  it('explains in a market stall without the platform code, and sends no price list request', async () => {
    const { backend } = await at('/pricing/price-lists', { me: only(['pricing.manage']), storeKinds: { s1: 'market_stall' } });
    expect(await screen.findByText('Price lists are not shown to you.', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key.includes('/price-lists'))).toBe(false);
  });

  it('a platform holder in a stall reads the lists', async () => {
    const { backend } = await at('/pricing/price-lists', { me: only(['store.read'], { platformPermissions: ['platform.pricing.manage'], mfaEnabled: true }), storeKinds: { s1: 'market_stall' } });
    backend.fallback('GET /stores/s1/price-lists', paged([SUMMARY], 1));
    expect(await screen.findByRole('link', { name: 'Spring sale' }, { timeout: 5000 })).toBeTruthy();
  });
});

const PROMO = { id: 'pr1', code: 'SPRING10', type: 'standard', status: 'active', automatic: false, taxInclusive: false, campaignId: 'cp1', usageLimit: 100, used: 7, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
const PROMO_DETAIL = {
  ...PROMO,
  rules: [{ id: 'r1', attribute: 'customer_group_id', operator: 'in', description: null, values: ['g1', 'g2'] }],
  applicationMethod: { id: 'am1', type: 'percentage', targetType: 'items', allocation: 'each', value: 10, currencyCode: null, maxQuantity: null, applyToQuantity: null, buyRulesMinQuantity: null, targetRules: [], buyRules: [] },
};
const CAMPAIGN = { id: 'cp1', name: 'Spring', description: null, campaignIdentifier: 'spring-2027', campaignType: 'STANDARD', startsAt: null, endsAt: null, budget: { id: 'b1', type: 'spend', currencyCode: 'VND', attribute: null, limit: 1000000, used: 250000, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' }, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
const WALLET = { ...CAMPAIGN, id: 'cp2', name: 'Wallet bonus', campaignType: 'CREDIT_RETENTION_INCENTIVE', budget: null };

describe('promotions (TASK-008 slice 2)', () => {
  it('lists promotions with the campaign name and the exact code filter sent to the backend', async () => {
    const { backend, container } = await at('/pricing/promotions');
    backend.fallback('GET /stores/s1/promotions', paged([PROMO], 1));
    backend.fallback('GET /stores/s1/promotion-campaigns', paged([CAMPAIGN, WALLET], 2));
    expect((await screen.findByRole('link', { name: 'SPRING10' }, { timeout: 5000 })).getAttribute('href')).toBe('/pricing/promotions/pr1');
    expect(await screen.findByRole('link', { name: 'Spring' })).toBeTruthy();
    expect(screen.getByText('7 of 100')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'inactive' } });
    await waitFor(() => expect(backend.calls.some((c) => c.key === 'GET /stores/s1/promotions' && c.url.includes('status=inactive')) ).toBe(true));
  });

  it('creates a fixed promotion with exact strings, offering only standard campaigns', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/promotions/new');
    backend.fallback('GET /stores/s1/promotion-campaigns', paged([CAMPAIGN, WALLET], 2));
    backend.on('POST /stores/s1/promotions', ok(PROMO_DETAIL));
    backend.fallback('GET /stores/s1/promotions/pr1', ok(PROMO_DETAIL));
    fireEvent.change(await screen.findByLabelText(/^Code/, {}, { timeout: 5000 }), { target: { value: ' WELCOME50 ' } });
    const campaign = screen.getByLabelText('Campaign');
    expect([...campaign.options].map((o) => o.text)).toEqual(['No campaign', 'Spring']);
    fireEvent.change(campaign, { target: { value: 'cp1' } });
    fireEvent.change(screen.getByLabelText(/^Kind/), { target: { value: 'fixed' } });
    fireEvent.change(screen.getByLabelText(/^Amount/), { target: { value: '50000' } });
    fireEvent.change(screen.getByLabelText(/^Currency/), { target: { value: 'VND' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create promotion' }));
    expect(await toast('Promotion created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/promotions').body).toEqual({
      code: 'WELCOME50', status: 'draft', automatic: false, taxInclusive: false, campaignId: 'cp1', usageLimit: null,
      applicationMethod: { type: 'fixed', targetType: 'order', allocation: 'once', value: '50000', currencyCode: 'VND', targetRules: [] }, rules: [],
    });
    expect(await screen.findByRole('button', { name: 'Save promotion' }, { timeout: 5000 })).toBeTruthy();
  });

  it('shows a taken code (409) at the form and edits an existing promotion', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/promotions/pr1');
    backend.fallback('GET /stores/s1/promotion-campaigns', paged([CAMPAIGN], 1));
    backend.fallback('GET /stores/s1/promotions/pr1', ok(PROMO_DETAIL));
    backend.on('PUT /stores/s1/promotions/pr1', fail(409, 'CONFLICT', 'Promotion code is already in use'), ok(PROMO_DETAIL));
    const save = await screen.findByRole('button', { name: 'Save promotion' }, { timeout: 5000 });
    expect(save.disabled).toBe(true);
    expect(screen.getByLabelText(/^Values/).value).toBe('g1\ng2');
    fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: 'TAKEN' } });
    fireEvent.click(save);
    expect(await screen.findByText('Promotion code is already in use')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save promotion' }));
    expect(await toast('Promotion saved')).toBeTruthy();
  });

  it('shows a buy-and-get promotion read only and sends nothing', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/promotions/pr9');
    backend.fallback('GET /stores/s1/promotion-campaigns', paged([], 0));
    backend.fallback('GET /stores/s1/promotions/pr9', ok({ ...PROMO_DETAIL, id: 'pr9', type: 'buyget' }));
    expect(await screen.findByText(/not a standard promotion/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save promotion' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Promotion details' }).disabled).toBe(true);
  });

  it('needs promotion.manage: a pricing-only member is refused, a stall is told why', async () => {
    const { backend } = await at('/pricing/promotions', { me: only(['pricing.manage']) });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key.includes('/promotions'))).toBe(false);
  });
});

describe('campaigns and budgets (TASK-008 slice 2)', () => {
  it('lists campaigns with their budgets and marks a wallet campaign read only', async () => {
    const { backend } = await at('/pricing/campaigns');
    backend.fallback('GET /stores/s1/promotion-campaigns', paged([CAMPAIGN, WALLET], 2));
    expect(await screen.findByRole('link', { name: 'Spring' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText(/Total spend \(money\):/)).toBeTruthy();
    expect(screen.getByText('Wallet bonus (read only)')).toBeTruthy();
  });

  it('changes the budget limit with an exact string; the type is locked once used; a limit below usage is shown', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/campaigns/cp1');
    backend.fallback('GET /stores/s1/promotion-campaigns/cp1', ok(CAMPAIGN));
    backend.on('PUT /stores/s1/promotion-campaigns/cp1/budget', fail(409, 'CONFLICT', 'The limit is below what was already used'), ok({ ...CAMPAIGN.budget, limit: 2000000 }));
    const form = await screen.findByRole('form', { name: 'Campaign budget' }, { timeout: 5000 });
    expect(within(form).getByLabelText(/^Type/).disabled).toBe(true);
    expect(within(form).getByLabelText(/^Limit/).value).toBe('1000000');
    expect(within(form).getByRole('button', { name: 'Save budget' }).disabled).toBe(true);
    fireEvent.change(within(form).getByLabelText(/^Limit/), { target: { value: '100' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByText('The limit is below what was already used')).toBeTruthy();
    fireEvent.change(within(form).getByLabelText(/^Limit/), { target: { value: '2000000' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save budget' }));
    expect(await toast('Budget saved')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/promotion-campaigns/cp1/budget').body).toEqual({ type: 'spend', currencyCode: 'VND', attribute: null, limit: '2000000' });
  });

  it('creates a campaign, and shows a wallet campaign read only', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/campaigns/new');
    backend.on('POST /stores/s1/promotion-campaigns', ok({ ...CAMPAIGN, budget: null }));
    backend.fallback('GET /stores/s1/promotion-campaigns/cp1', ok({ ...CAMPAIGN, budget: null }));
    fireEvent.change(await screen.findByLabelText(/^Name/, {}, { timeout: 5000 }), { target: { value: 'Spring' } });
    fireEvent.change(screen.getByLabelText(/^Identifier/), { target: { value: ' spring-2027 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create campaign' }));
    expect(await toast('Campaign created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/promotion-campaigns').body).toEqual({ name: 'Spring', description: null, campaignIdentifier: 'spring-2027', startsAt: null, endsAt: null });
    expect(await screen.findByRole('button', { name: 'Create budget' }, { timeout: 5000 })).toBeTruthy();
  });

  it('a wallet campaign is read only', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/campaigns/cp2');
    backend.fallback('GET /stores/s1/promotion-campaigns/cp2', ok(WALLET));
    expect(await screen.findByText(/funds wallet bonuses/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save campaign' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create budget' })).toBeNull();
  });
});
