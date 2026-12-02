// TASK-008 slice 2 browser check: the price list screens (backend E05-T11), at desktop and phone width (layout,
// overflow, real focus, axe with colour contrast). Behaviour is covered in Vitest (App.pricing.test.jsx).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const SUMMARY = { id: 'pl1', title: 'Spring sale for loyal customers', description: null, type: 'sale', status: 'active', startsAt: null, endsAt: null, rulesCount: 1, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
const DETAIL = {
  ...SUMMARY,
  rules: [{ attribute: 'customer_group_id', values: ['group_loyal_gold', 'group_loyal_silver'] }],
  prices: [
    { id: 'pp1', priceSetId: 'pset_01HZX0000000000000000001', currencyCode: 'VND', amount: 90000, minQuantity: null, maxQuantity: null, hasRules: false },
    { id: 'pp2', priceSetId: 'pset_01HZX0000000000000000002', currencyCode: 'VND', amount: 50000, minQuantity: 1, maxQuantity: 5, hasRules: true },
  ],
};
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('price lists: list, editor and price rows fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/price-lists', paged([SUMMARY]));
  backend.on('GET /stores/s1/price-lists/pl1', ok(DETAIL));
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  await signIn(page);
  await openNav(page, 'Price lists');
  await expect(page.getByRole('rowheader', { name: /Spring sale/ })).toBeVisible();
  await checkScreen(page, testInfo, 'price-lists');

  await page.getByRole('link', { name: /Spring sale/ }).click();
  const prices = page.getByRole('form', { name: 'Price list prices' });
  await expect(prices.getByLabel(/^Amount/)).toHaveValue('90000');
  await checkScreen(page, testInfo, 'price-list-editor');

  await prices.getByLabel(/^Amount/).fill('90000.5');
  await prices.getByRole('button', { name: 'Save prices' }).click();
  await expect(page.getByRole('region', { name: 'Fix the following, then try again' })).toBeVisible();
  await checkScreen(page, testInfo, 'price-list-errors');
});

const PROMO = { id: 'pr1', code: 'SPRING10-LOYAL-CUSTOMERS', type: 'standard', status: 'active', automatic: true, taxInclusive: false, campaignId: 'cp1', usageLimit: 100, used: 7, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
const PROMO_DETAIL = {
  ...PROMO,
  rules: [{ id: 'r1', attribute: 'customer_group_id', operator: 'in', description: null, values: ['group_loyal_gold', 'group_loyal_silver'] }],
  applicationMethod: { id: 'am1', type: 'percentage', targetType: 'items', allocation: 'each', value: 10, currencyCode: null, maxQuantity: null, applyToQuantity: null, buyRulesMinQuantity: null, targetRules: [], buyRules: [] },
};
const CAMPAIGN = { id: 'cp1', name: 'Spring', description: null, campaignIdentifier: 'spring-2027', campaignType: 'STANDARD', startsAt: null, endsAt: null, budget: { id: 'b1', type: 'spend', currencyCode: 'VND', attribute: null, limit: 1000000, used: 250000, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' }, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };

test('promotions and campaigns: list, editor and budget fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/promotions', paged([PROMO]));
  backend.on('GET /stores/s1/promotion-campaigns', paged([CAMPAIGN]));
  backend.on('GET /stores/s1/promotions/pr1', ok(PROMO_DETAIL));
  backend.on('GET /stores/s1/promotion-campaigns/cp1', ok(CAMPAIGN));
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  await signIn(page);
  await openNav(page, 'Promotions');
  await expect(page.getByRole('rowheader', { name: /SPRING10/ })).toBeVisible();
  await checkScreen(page, testInfo, 'promotions');

  await page.getByRole('link', { name: /SPRING10/ }).click();
  await expect(page.getByRole('button', { name: 'Save promotion' })).toBeVisible();
  await checkScreen(page, testInfo, 'promotion-editor');

  await openNav(page, 'Campaigns');
  await page.getByRole('link', { name: 'Spring' }).click();
  const budget = page.getByRole('form', { name: 'Campaign budget' });
  await expect(budget.getByLabel(/^Limit/)).toHaveValue('1000000');
  await checkScreen(page, testInfo, 'campaign-budget');
});
