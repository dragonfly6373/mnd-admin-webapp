// TASK-022 browser check: the platform stall review queue, the approve and suspend dialogs, and the store's stall
// profile, at desktop and phone width (layout, overflow, real focus, axe with colour contrast).
// Behaviour is covered in Vitest (App.localmarket.test.jsx).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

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
