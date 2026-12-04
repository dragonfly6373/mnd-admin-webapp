// TASK-056 browser check: the Warehouse stock screen against a stubbed backend (store ADR-102). Desktop and mobile.
// Behaviour (idempotency keys, conflicts, scope errors) is in Vitest (App.warehouse-stock.test.jsx); this checks layout,
// keyboard reach, real focus and axe.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const LOCATIONS = [{ id: 'loc1', name: 'Stall pantry', restricted: true }, { id: 'loc2', name: 'Back store', restricted: true }];
const LEVEL = { id: 'lv1', inventoryItemId: 'it1', sku: 'CUP-1', title: 'Cup', locationId: 'loc1', stockedQuantity: 10, reservedQuantity: 2, incomingQuantity: 3, availableQuantity: 8, overcommitted: false };
const OVER = { id: 'lv2', inventoryItemId: 'it2', sku: 'PLATE-1', title: 'Plate', locationId: 'loc1', stockedQuantity: 1, reservedQuantity: 4, incomingQuantity: 0, availableQuantity: 0, overcommitted: true };

test('warehouse stock: choose a location, read the levels, adjust with the keyboard', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/warehouse/locations', ok(LOCATIONS));
  const asked = [];
  backend.on('GET /stores/s1/inventory-levels', (request) => {
    asked.push(new URL(request.url()).searchParams.get('locationId'));
    return paged([LEVEL, OVER]);
  });
  const adjustments = [];
  backend.on('POST /stores/s1/inventory-items/it1/levels/loc1/adjustments', (request) => {
    adjustments.push({ body: request.postDataJSON(), key: request.headers()['idempotency-key'] });
    return ok({ adjustment: { id: 'a1' }, level: { ...LEVEL, stockedQuantity: 7, availableQuantity: 5 } });
  });
  await signIn(page);
  await openNav(page, 'Warehouse stock');

  await expect(page.getByRole('heading', { name: 'Choose a location' })).toBeVisible();
  expect(asked).toEqual([]);
  const picker = page.getByLabel('Location');
  await picker.focus();
  await picker.selectOption('loc1');
  await expect(page.getByRole('rowheader', { name: /CUP-1/ })).toBeVisible();
  await expect(page.getByText('Over-reserved', { exact: true })).toBeVisible();
  expect(asked[0]).toBe('loc1');
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('stock.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on warehouse stock').toEqual([]);

  // Keyboard: the row menu opens with Enter, and the dialog takes focus.
  const actions = page.getByRole('button', { name: 'Actions for stock of CUP-1' });
  await actions.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Adjust stock' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adjust stock' });
  await expect(dialog.getByRole('textbox', { name: /^Amount/ })).toBeFocused();
  await dialog.getByRole('radio', { name: 'Remove stock' }).check();
  await dialog.getByRole('textbox', { name: /^Amount/ }).fill('3');
  await dialog.getByRole('combobox', { name: /^Reason/ }).selectOption('damaged');
  await page.screenshot({ path: testInfo.outputPath('adjust.png') });
  expect(await axeViolations(page), 'axe on the adjust dialog').toEqual([]);
  await dialog.getByRole('button', { name: 'Record change' }).click();
  await expect(page.getByText('Stock adjusted')).toBeVisible();
  expect(adjustments).toHaveLength(1);
  expect(adjustments[0].body).toEqual({ quantity: '-3', reason: 'damaged', expectedStockedQuantity: '10' });
  expect(adjustments[0].key).toBeTruthy();
});
