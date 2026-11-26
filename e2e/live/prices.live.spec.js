// TASK-008 slice 1 live check of variant prices (backend E04-T13) on the seeded coffee variant. The owner adds a
// quantity tier and then restores the seeded single price, so the variant ends as it started. The manager has no
// pricing.manage (owner-only default), so the drawer explains and the app never asks for the prices. No step-up, so
// no phone code is spent.
import { SEED_CATALOG, USERS } from './support/dev-stack.js';
import { checkScreen, expect, openNav, signInLive, test, useRole } from './support/live.js';

const { product, price } = SEED_CATALOG;
const PRICES = /\/api\/stores\/[^/]+\/products\/[^/]+\/variants\/[^/]+\/prices$/;

async function openPrices(page, user) {
  await signInLive(page, user);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: product.title }).click();
  await page.getByRole('button', { name: `Actions for variant ${price.variant}` }).click();
  await page.getByRole('menuitem', { name: 'Prices' }).click();
  return page.getByRole('dialog', { name: `Prices for ${price.variant}` });
}

test.describe('owner', () => {
  useRole(USERS.owner);

  test('adds a quantity tier and restores the seeded price', async ({ page }, testInfo) => {
    const bodies = [];
    page.on('request', (r) => {
      if (r.method() === 'PUT' && PRICES.test(new URL(r.url()).pathname)) bodies.push(r.postDataJSON());
    });
    const drawer = await openPrices(page, USERS.owner);
    const row = (n) => drawer.getByRole('group', { name: `Price ${n}` });
    await expect(row(1).getByLabel('Amount')).toHaveValue(price.amount);
    await expect(row(2)).toHaveCount(0);

    await row(1).getByLabel('Maximum quantity').fill('9');
    await drawer.getByRole('button', { name: 'Add price' }).click();
    await row(2).getByLabel('Amount').fill('90000');
    await row(2).getByLabel('Minimum quantity').fill('10');
    await checkScreen(page, testInfo, 'live-variant-prices');
    await drawer.getByRole('button', { name: 'Save prices' }).click();
    await expect(drawer).toBeHidden();

    // Read back from the backend, then put the seeded price back.
    const again = await openPrices(page, USERS.owner);
    const rowAgain = (n) => again.getByRole('group', { name: `Price ${n}` });
    await expect(rowAgain(2).getByLabel('Minimum quantity')).toHaveValue('10');
    await expect(rowAgain(1).getByLabel('Maximum quantity')).toHaveValue('9');
    await again.getByRole('button', { name: 'Remove price 2' }).click();
    await rowAgain(1).getByLabel('Maximum quantity').fill('');
    await again.getByRole('button', { name: 'Save prices' }).click();
    await expect(again).toBeHidden();

    expect(bodies).toEqual([
      { prices: [{ currencyCode: price.currencyCode, amount: price.amount, maxQuantity: '9' }, { currencyCode: price.currencyCode, amount: '90000', minQuantity: '10' }] },
      { prices: [{ currencyCode: price.currencyCode, amount: price.amount }] },
    ]);
  });
});

test.describe('manager', () => {
  useRole(USERS.manager);

  test('without pricing.manage the drawer explains and no price is read', async ({ page }, testInfo) => {
    const reads = [];
    page.on('request', (r) => {
      if (r.method() === 'GET' && PRICES.test(new URL(r.url()).pathname)) reads.push(r.url());
    });
    const drawer = await openPrices(page, USERS.manager);
    await expect(drawer.getByText('Prices are not shown to you.')).toBeVisible();
    await checkScreen(page, testInfo, 'live-variant-prices-denied');
    expect(reads).toEqual([]);
  });
});
