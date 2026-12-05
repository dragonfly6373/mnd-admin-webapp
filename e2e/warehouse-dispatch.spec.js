// TASK-058 browser check: Warehouse dispatch (hand over, ship, deliver) and the staff location scope editor against a
// stubbed backend (store ADR-102). Desktop and mobile. Behaviour (If-Match, conflicts, scope rules) is in Vitest; this
// checks layout, keyboard reach, real focus and axe.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const LOCATIONS = [{ id: 'loc1', name: 'Stall pantry', restricted: false }, { id: 'loc2', name: 'Back store', restricted: false }];
const fulfillment = { id: 'ful-1', orderId: 'order-0001', storeId: 's1', locationId: 'loc1', providerId: 'SELF_DELIVERY', hasDeliveryAddress: false, shippingOptionId: null, status: 'PACKED', packedAt: '2026-12-04T08:00:00Z', shippedAt: null, deliveredAt: null, canceledAt: null, items: [{ id: 'fi-1', lineItemId: 'li-1', title: 'Cup', sku: 'CUP-1', barcode: '', quantity: 2 }] };
const view = (version, status) => ({ fulfillment: { ...fulfillment, status }, picks: [{ itemId: 'fi-1', lineItemId: 'li-1', quantity: 2, pickedQuantity: 2, revision: 1 }], pickComplete: true, version });

test('dispatch: packed list, open one, hand over with the version', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/warehouse/locations', ok(LOCATIONS));
  backend.on('GET /stores/s1/fulfillments', ok({ data: [fulfillment], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/warehouse/fulfillments/ful-1', ok(view('PACKED:1:1', 'PACKED')), ok(view('DELIVERED:2:1', 'DELIVERED')));
  let handedOver = null;
  backend.on('POST /stores/s1/fulfillments/ful-1/handoff', (request) => {
    handedOver = request.headers()['if-match'];
    return ok({ ...fulfillment, status: 'DELIVERED' });
  });
  await signIn(page);
  await openNav(page, 'Dispatch');
  await page.getByLabel('Location').selectOption('loc1');
  const link = page.getByRole('link', { name: 'order-0001' });
  await expect(link).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('dispatch.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on dispatch').toEqual([]);
  await link.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('button', { name: 'Hand over to buyer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark shipped' })).toHaveCount(0); // no delivery address: Hand over only
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the fulfillment').toEqual([]);
  await page.getByRole('button', { name: 'Hand over to buyer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hand this order over to the buyer?' });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('handoff.png') });
  await dialog.getByRole('button', { name: 'Hand over to buyer' }).click();
  await expect(page.getByText('Handed over to the buyer')).toBeVisible();
  expect(handedOver).toBe('W/"PACKED:1:1"');
});

test('staff scope: limit a member to a location with the keyboard', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/warehouse/locations', ok(LOCATIONS));
  backend.on('GET /iam/stores/s1/roles', ok([{ id: 'r1', storeId: 's1', code: 'warehouse', name: 'Warehouse', description: '', permissions: ['fulfillment.warehouse'], holderUserIds: ['01HZYX3K9M2Q7R8S5T6V4W1ABC'] }]));
  backend.on('GET /stores/s1/warehouse/staff/01HZYX3K9M2Q7R8S5T6V4W1ABC/locations', ok({ storeId: 's1', identityId: '01HZYX3K9M2Q7R8S5T6V4W1ABC', restricted: false, locationIds: [] }));
  const saved = [];
  const proofs = [];
  // The store guards the scope write with step-up (run 57): the first PUT has no proof and is refused, the second carries it.
  const stepUpRequired = { status: 403, contentType: 'application/json', body: JSON.stringify({ data: null, errors: [{ code: 'STEP_UP_REQUIRED', message: 'Step-up verification is required' }] }) };
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: new Date(Date.now() + 300_000).toISOString() }));
  backend.on('PUT /stores/s1/warehouse/staff/01HZYX3K9M2Q7R8S5T6V4W1ABC/locations', (request) => {
    saved.push(request.postDataJSON());
    proofs.push(request.headers()['x-step-up-token'] ?? null);
    if (!proofs.at(-1)) return stepUpRequired;
    return ok({ storeId: 's1', identityId: '01HZYX3K9M2Q7R8S5T6V4W1ABC', restricted: true, locationIds: ['loc1'] });
  });
  await signIn(page);
  await openNav(page, 'Warehouse staff');
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('staff.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on warehouse staff').toEqual([]);
  const actions = page.getByRole('button', { name: /Actions for member/ });
  await actions.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Warehouse locations' }).click();
  const drawer = page.getByRole('dialog', { name: 'Warehouse locations' });
  await drawer.getByRole('radio', { name: 'Only the locations I choose' }).check();
  await drawer.getByRole('checkbox', { name: 'Stall pantry' }).check();
  await page.screenshot({ path: testInfo.outputPath('scope.png') });
  expect(await axeViolations(page), 'axe on the scope drawer').toEqual([]);
  await drawer.getByRole('button', { name: 'Save locations' }).click();
  const stepUp = page.getByRole('dialog', { name: "Confirm it's you" });
  await stepUp.getByRole('button', { name: 'Use authenticator app' }).click();
  await stepUp.getByLabel('Verification code').fill('123456');
  await stepUp.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('Locations saved')).toBeVisible();
  expect(saved).toEqual([{ locationIds: ['loc1'] }, { locationIds: ['loc1'] }]);
  expect(proofs).toEqual([null, 'proof-1']);
});
