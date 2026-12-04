// TASK-057 browser check: the Warehouse pick list and one fulfillment's pick progress and packing against a stubbed backend
// (store ADR-102). Desktop and mobile. Behaviour (If-Match, conflicts, polling) is in Vitest; this checks layout, keyboard
// reach, real focus and axe.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const LOCATIONS = [{ id: 'loc1', name: 'Stall pantry', restricted: true }];
const fulfillment = { id: 'ful-1', orderId: 'order-0001', storeId: 's1', locationId: 'loc1', providerId: 'SELF_DELIVERY', shippingOptionId: null, status: 'PLANNED', packedAt: null, shippedAt: null, deliveredAt: null, canceledAt: null, items: [{ id: 'fi-1', lineItemId: 'li-1', title: 'Cup', sku: 'CUP-1', barcode: '', quantity: 2 }, { id: 'fi-2', lineItemId: 'li-2', title: 'Plate', sku: 'PLATE-1', barcode: '', quantity: 1 }] };
const view = (version, picked) => ({
  fulfillment,
  picks: [{ itemId: 'fi-1', lineItemId: 'li-1', quantity: 2, pickedQuantity: picked[0], revision: picked[0] }, { itemId: 'fi-2', lineItemId: 'li-2', quantity: 1, pickedQuantity: picked[1], revision: picked[1] }],
  pickComplete: picked[0] === 2 && picked[1] === 1,
  version,
});

test('pick list to packed: list, pick with the keyboard, pack with the version', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/warehouse/locations', ok(LOCATIONS));
  backend.on('GET /stores/s1/warehouse/pick-list', ok({ data: [view('PLANNED:0:0', [0, 0])], total: 1, page: 0, limit: 20, version: 'l1' }));
  backend.on('GET /stores/s1/warehouse/fulfillments/ful-1', ok(view('PLANNED:0:0', [0, 0])), ok(view('PLANNED:5:2', [2, 1])), ok(view('PLANNED:5:2', [2, 1])));
  const picks = [];
  backend.on('PUT /stores/s1/warehouse/fulfillments/ful-1/items/fi-1/pick', (request) => {
    picks.push({ body: request.postDataJSON(), ifMatch: request.headers()['if-match'] });
    return ok(view('PLANNED:3:1', [2, 0]));
  });
  backend.on('PUT /stores/s1/warehouse/fulfillments/ful-1/items/fi-2/pick', (request) => {
    picks.push({ body: request.postDataJSON(), ifMatch: request.headers()['if-match'] });
    return ok(view('PLANNED:5:2', [2, 1]));
  });
  let packed = null;
  backend.on('POST /stores/s1/fulfillments/ful-1/pack', (request) => {
    packed = request.headers()['if-match'];
    return ok({ ...fulfillment, status: 'PACKED', packedAt: '2026-12-04T09:00:00Z' });
  });
  await signIn(page);
  await openNav(page, 'Pick list');

  await expect(page.getByText('Not started')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('pick-list.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on the pick list').toEqual([]);
  const link = page.getByRole('link', { name: 'order-0001' });
  await link.focus();
  await page.keyboard.press('Enter');

  const cup = page.getByRole('textbox', { name: /Picked quantity for CUP-1/ });
  await expect(cup).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('pick.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on the fulfillment').toEqual([]);
  await page.getByRole('button', { name: 'Pick all of CUP-1' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('1 of 2 items fully picked.')).toBeVisible();
  await page.getByRole('button', { name: 'Pick all of PLATE-1' }).click();
  await expect(page.getByText('Every item is picked.')).toBeVisible();
  expect(picks.map((p) => p.body)).toEqual([{ pickedQuantity: '2', expectedPickedQuantity: '0' }, { pickedQuantity: '1', expectedPickedQuantity: '0' }]);
  expect(picks.map((p) => p.ifMatch)).toEqual(['W/"PLANNED:0:0"', 'W/"PLANNED:3:1"']);

  await page.getByRole('button', { name: 'Mark packed' }).click();
  const dialog = page.getByRole('dialog', { name: 'Mark this fulfillment as packed?' });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('pack.png') });
  expect(await axeViolations(page), 'axe on the pack dialog').toEqual([]);
  await dialog.getByRole('button', { name: 'Mark packed' }).click();
  await expect(page.getByText('Fulfillment packed')).toBeVisible();
  expect(packed).toBe('W/"PLANNED:5:2"');
});
