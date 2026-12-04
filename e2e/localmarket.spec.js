// TASK-022 browser check: the platform stall review queue, the approve and suspend dialogs, and the store's stall
// profile, at desktop and phone width (layout, overflow, real focus, axe with colour contrast).
// Behaviour is covered in Vitest (App.localmarket.test.jsx).
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const STALL = {
  id: 'st1',
  clusterId: 'clu_sample_residences_s1',
  applicantAuthIdentityId: 'auth_7f3c2a90-4d1e-4b8a-9c55-0e6d2f1a8b77',
  displayName: 'Bún riêu Cô Ba – breakfast and weekend specials',
  buildingBlock: 'Block A2',
  unitLabel: 'Unit 04.12',
  offersSelfDelivery: true,
  offersPickup: true,
  defaultOpening: '06:00:00',
  defaultClosing: '21:00:00',
  verificationStatus: 'PENDING',
  reviewReason: null,
  reviewedAt: null,
  storeId: null,
  stockLocationId: null,
  version: 1,
  createdAt: '2026-11-23T08:00:00Z',
  updatedAt: '2026-11-23T08:00:00Z',
};
const VERIFIED = { ...STALL, id: 'st2', displayName: 'Cơm tấm 7', verificationStatus: 'VERIFIED', storeId: 'store_st2', stockLocationId: 'sloc_block_a2', reviewedAt: '2026-11-24T01:00:00Z', version: 2 };

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('stall review queue and its dialogs fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });
  backend.on('GET /system/local-market/stall-applications', paged([STALL]));
  await signIn(page);
  await openNav(page, 'Market stalls');
  await expect(page.getByRole('rowheader', { name: /Bún riêu Cô Ba/ })).toBeVisible();
  await checkScreen(page, testInfo, 'stall-queue');

  await page.getByRole('button', { name: /^Actions for stall Bún riêu/ }).click();
  await page.getByRole('menuitem', { name: 'Approve' }).click();
  const approve = page.getByRole('dialog', { name: 'Approve this stall?' });
  await expect(approve).toBeVisible();
  await expect(approve.getByLabel(/Last four characters/)).toBeFocused();
  await approve.getByRole('button', { name: 'Approve stall' }).click();
  await expect(approve.getByText('Enter exactly four letters or digits.')).toBeVisible();
  await checkScreen(page, testInfo, 'approve-dialog');
  await approve.getByRole('button', { name: 'Cancel' }).click();
  await expect(approve).toBeHidden();

  backend.on('GET /system/local-market/stall-applications', paged([VERIFIED]));
  await page.getByRole('combobox', { name: 'Status' }).selectOption('VERIFIED');
  await expect(page.getByRole('rowheader', { name: /Cơm tấm 7/ })).toBeVisible();
  await page.getByRole('button', { name: 'Actions for stall Cơm tấm 7' }).click();
  await page.getByRole('menuitem', { name: 'Suspend' }).click();
  const suspend = page.getByRole('dialog', { name: 'Suspend this stall?' });
  await expect(suspend.getByRole('textbox', { name: /Reason/ })).toBeFocused();
  await checkScreen(page, testInfo, 'suspend-dialog');
});

test('stall profile fits the screen and passes axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1'], { storeKinds: { s1: 'market_stall' } }); // the entry is listed only in a stall (TASK-026)
  backend.on('GET /stores/s1/local-market/stall', ok(VERIFIED));
  await signIn(page);
  await openNav(page, 'Stall profile');
  await expect(page.getByRole('heading', { level: 1, name: 'Stall profile' })).toBeVisible();
  await expect(page.getByLabel('Unit', { exact: true })).toHaveValue('Unit 04.12');
  await checkScreen(page, testInfo, 'stall-profile');

  await page.getByRole('checkbox', { name: 'Self delivery' }).uncheck();
  await page.getByRole('checkbox', { name: 'Pickup at the stall' }).uncheck();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Fix the following, then try again')).toBeVisible();
  await checkScreen(page, testInfo, 'stall-profile-errors');
});

test('stall self delivery fee: set to free, save, and see the saved value', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1'], { storeKinds: { s1: 'market_stall' } });
  backend.on('GET /stores/s1/local-market/stall', ok({ ...VERIFIED, selfDeliveryFee: 10000 }));
  backend.on('PATCH /stores/s1/local-market/stall', ok({ ...VERIFIED, selfDeliveryFee: 0, version: 3 }));
  await signIn(page);
  await openNav(page, 'Stall profile');
  const fee = page.getByLabel('Self delivery fee (VND)');
  await expect(fee).toHaveValue('10000');
  await fee.scrollIntoViewIfNeeded();
  await checkScreen(page, testInfo, 'stall-delivery-fee');
  await fee.fill('0');
  const save = page.getByRole('button', { name: 'Save changes' });
  await save.scrollIntoViewIfNeeded();
  await save.click();
  await expect(page.getByText('Stall profile saved')).toBeVisible();
  await expect.poll(() => backend.calls.filter((c) => c === 'PATCH /stores/s1/local-market/stall').length).toBe(1);
  await expect(fee).toHaveValue('0');
});

// TASK-031 browser check (run 10): stall photos (store and platform review queue), intent rules and the cluster default
// fee card, at desktop and phone width. Behaviour is in Vitest (App.stall-photos, App.intent-rules, App.clusters).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
const IMAGE = { status: 200, contentType: 'image/png', body: PNG };
const SIZES = [{ size: 800, width: 800, height: 600, byteLength: 1000 }, { size: 1600, width: 1600, height: 1200, byteLength: 3000 }];
const photo = (id, status, extra = {}) => ({ id, status, caption: `Photo ${id}`, position: 0, reviewReason: null, reviewedAt: null, sizes: SIZES, createdAt: '2026-12-01T10:00:00Z', ...extra });
const toastText = (page, text) => expect(page.getByRole('region', { name: 'Notifications' }).getByText(text)).toBeVisible();

test('stall photos: list, upload, reorder and remove fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  const PHOTOS = 'GET /stores/s1/local-market/stall/photos';
  backend.signedInWith(['s1'], { storeKinds: { s1: 'market_stall' } });
  backend.on('GET /stores/s1/local-market/stall', ok(VERIFIED));
  backend.on(PHOTOS, ok([photo('a', 'APPROVED'), photo('b', 'PENDING'), photo('c', 'REJECTED', { reviewReason: 'Too blurry', sizes: [] })]));
  for (const id of ['a', 'b']) backend.on(`GET /stores/s1/local-market/stall/photos/${id}/800`, IMAGE);
  await signIn(page);
  await openNav(page, 'Stall profile');
  await page.getByRole('link', { name: 'Photos' }).click();
  await expect(page.getByText('Too blurry')).toBeVisible();
  await expect(page.locator('img[alt="Photo a"]')).toBeVisible();
  await checkScreen(page, testInfo, 'stall-photos');

  // Reorder: a button that changes the list only when the PUT answers is clicked, then its request awaited.
  backend.on('PUT /stores/s1/local-market/stall/photos/order', ok([photo('b', 'PENDING'), photo('a', 'APPROVED')]));
  await page.getByRole('button', { name: 'Move Photo b earlier' }).click();
  await expect.poll(() => backend.calls.filter((c) => c === 'PUT /stores/s1/local-market/stall/photos/order').length).toBe(1);

  backend.on('POST /stores/s1/local-market/stall/photos', ok(photo('n', 'PENDING')));
  await page.locator('input[type="file"]').setInputFiles({ name: 'front.png', mimeType: 'image/png', buffer: PNG });
  await page.getByLabel(/Caption/).fill('Front');
  await page.getByRole('button', { name: 'Upload photo' }).click();
  await toastText(page, 'Photo uploaded');

  backend.on('DELETE /stores/s1/local-market/stall/photos/a', ok([photo('b', 'PENDING')]));
  await page.getByRole('button', { name: 'Remove Photo a' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await checkScreen(page, testInfo, 'stall-photo-remove');
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await toastText(page, 'Photo removed');
});

test('platform photo review queue: approve and reject with a reason', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });
  backend.on('GET /system/local-market/stall-photos', paged([photo('p1', 'PENDING', { stallId: 'st1' }), photo('p2', 'PENDING', { stallId: 'st1' })]));
  for (const id of ['p1', 'p2']) backend.on(`GET /system/local-market/stall-photos/${id}/800`, IMAGE);
  backend.on('POST /system/local-market/stall-photos/p1/approve', ok(photo('p1', 'APPROVED', { stallId: 'st1' })));
  backend.on('POST /system/local-market/stall-photos/p2/reject', ok(photo('p2', 'REJECTED', { stallId: 'st1' })));
  await signIn(page);
  await openNav(page, 'Stall photos');
  await expect(page.getByRole('button', { name: 'Actions for photo Photo p1' })).toBeVisible();
  await checkScreen(page, testInfo, 'photo-review-queue');
  await page.getByRole('button', { name: 'Actions for photo Photo p1' }).click();
  await page.getByRole('menuitem', { name: 'Approve' }).click();
  await toastText(page, 'Photo approved');

  await page.getByRole('button', { name: 'Actions for photo Photo p2' }).click();
  await page.getByRole('menuitem', { name: 'Reject' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Reject photo' }).click();
  await expect(dialog.getByText('Enter a reason. The stall sees it.')).toBeVisible();
  await checkScreen(page, testInfo, 'photo-reject-dialog');
  await dialog.getByLabel(/Reason/).fill('Not the stall');
  await dialog.getByRole('button', { name: 'Reject photo' }).click();
  await toastText(page, 'Photo rejected');
});

test('intent rules: list, add, edit and delete fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  const RULE = { id: 'r1', intentCode: 'BREAKFAST', phrases: ['pho', 'bun'], categoryIds: ['c1'], windowStart: '06:00', windowEnd: '10:00', priority: 5 };
  backend.signedInWith([], { platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });
  backend.on('GET /system/local-market/intent-rules', paged([RULE]));
  await signIn(page);
  await openNav(page, 'Intent rules');
  await expect(page.getByText('06:00 to 10:00')).toBeVisible();
  await checkScreen(page, testInfo, 'intent-rules');

  backend.on('POST /system/local-market/intent-rules', ok({ ...RULE, id: 'r2', intentCode: 'DINNER' }));
  await page.getByRole('button', { name: 'New rule' }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Add rule' }).click();
  await expect(drawer.getByText('Use 1 to 100 letters, digits or underscores.')).toBeVisible();
  await checkScreen(page, testInfo, 'intent-rule-drawer');
  await drawer.getByLabel(/Intent code/).fill('dinner');
  await drawer.getByLabel(/Phrases/).fill('com\nlau');
  await drawer.getByRole('button', { name: 'Add rule' }).click();
  await toastText(page, 'Intent rule added');

  backend.on('PATCH /system/local-market/intent-rules/r1', ok({ ...RULE, priority: 9 }));
  await page.getByRole('button', { name: 'Actions for rule BREAKFAST' }).click();
  await page.getByRole('menuitem', { name: 'Edit rule' }).click();
  await page.getByRole('dialog').getByLabel('Priority').fill('9');
  await page.getByRole('dialog').getByRole('button', { name: 'Save rule' }).click();
  await toastText(page, 'Intent rule saved');

  backend.on('DELETE /system/local-market/intent-rules/r1', { status: 204, body: '' });
  await page.getByRole('button', { name: 'Actions for rule BREAKFAST' }).click();
  await page.getByRole('menuitem', { name: 'Delete rule' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await toastText(page, 'Intent rule deleted');
});

test('cluster default daily fee card: validation, save, and send again after an unknown outcome', async ({ page, backend }, testInfo) => {
  const CLUSTER = {
    id: 'clu_1', code: 'TAN-PHU', name: 'Chợ Tân Phú', province: 'TP.HCM', district: 'Tân Phú', ward: 'Phú Thọ Hòa', addressLine: '1 Lũy Bán Bích',
    latitude: 10.7769, longitude: 106.6309, coverageRadiusM: 2000, residentialUnits: 500, salesChannelId: 'sc_1', regionId: 'rg_1', defaultDailyFee: 20000, status: 'ACTIVE', version: 1,
    createdAt: '2026-11-23T08:00:00Z', updatedAt: '2026-11-23T08:00:00Z',
  };
  const FEE = 'PATCH /system/local-market/clusters/clu_1/fee-settings';
  backend.signedInWith([], { platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });
  backend.on('GET /system/local-market/clusters', paged([CLUSTER]));
  backend.on('GET /system/local-market/clusters/clu_1', ok(CLUSTER));
  await signIn(page);
  await openNav(page, 'Market clusters');
  // The list links each cluster on its code (row header), not its name.
  await page.getByRole('rowheader', { name: 'TAN-PHU' }).getByRole('link').click();
  const fee = page.getByLabel('Default daily fee (VND)');
  await expect(fee).toHaveValue('20000');
  await expect(page.getByRole('button', { name: 'Save default fee' })).toBeDisabled();
  await checkScreen(page, testInfo, 'cluster-fee');
  await fee.fill('1.5');
  await page.getByRole('button', { name: 'Save default fee' }).click();
  await expect(page.getByText('Enter a whole amount in VND, 0 or more (0 waives the fee).')).toBeVisible();
  await checkScreen(page, testInfo, 'cluster-fee-invalid');
  await fee.fill('30000');
  backend.on(FEE, fail(503, 'UNAVAILABLE', 'down'));
  await page.getByRole('button', { name: 'Save default fee' }).click();
  const again = page.getByRole('button', { name: 'Send again' });
  await expect(again).toBeVisible();
  backend.on(FEE, ok({ id: 'clu_1', dailyFee: 30000, version: 2 }));
  await again.click();
  await toastText(page, 'Default daily fee saved');
  expect(backend.calls.filter((c) => c === FEE)).toHaveLength(2);
});
