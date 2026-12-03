// TASK-030 browser check (run 10): the idea queue of a store and of the platform, with the triage drawer and the 409
// path, at desktop and phone width (layout, overflow, axe with colour contrast). Behaviour is in Vitest (App.ideas.test.jsx).
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const IDEA = {
  id: 'i1', scopeType: 'store', storeId: 's1', category: 'menu', title: 'Add a vegan menu and keep the long title wrapping on a phone', body: 'Please add vegan dishes to the menu.',
  status: 'new', visibility: 'private', duplicateOf: null, voteCount: 3, reply: null, repliedAt: null, version: 4, submitterType: 'customer', originStoreId: null,
  createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
};
const list = (rows) => ok({ data: rows, total: rows.length, page: 0, limit: 20 });

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('store ideas: queue, triage drawer and a stale version (409)', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/feedback/ideas', list([IDEA]));
  await signIn(page);
  await openNav(page, 'Ideas');
  await expect(page.getByRole('rowheader', { name: /Add a vegan menu/ })).toBeVisible();
  await checkScreen(page, testInfo, 'ideas');

  await page.getByRole('button', { name: /^Actions for idea Add a vegan menu/ }).click();
  await page.getByRole('menuitem', { name: 'Review idea' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await drawer.getByLabel('Status').selectOption('duplicate');
  await drawer.getByRole('button', { name: 'Save' }).click();
  await expect(drawer.getByText('Enter the ID of the original idea.')).toBeVisible();
  await checkScreen(page, testInfo, 'idea-drawer');

  backend.on('POST /stores/s1/feedback/ideas/i1/status', fail(409, 'CONFLICT', 'The idea changed'));
  await drawer.getByLabel(/Original idea ID/).fill('i9');
  await drawer.getByRole('button', { name: 'Save' }).click();
  await expect(drawer.getByText(/The idea changed since you opened it/)).toBeVisible();

  // After the 409 the queue is read again; a saved triage closes with a toast.
  backend.on('POST /stores/s1/feedback/ideas/i1/status', ok({ ...IDEA, status: 'planned', reply: 'Thanks', version: 5 }));
  await drawer.getByLabel('Status').selectOption('planned');
  await drawer.getByLabel('Reply').fill('Thanks');
  await drawer.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Idea updated')).toBeVisible();
});

test('platform ideas: the queue behind the platform code', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.feedback.ideas.manage'], mfaEnabled: true });
  backend.on('GET /system/feedback/ideas', list([{ ...IDEA, scopeType: 'platform', storeId: null, submitterType: 'store_staff', originStoreId: 's7' }]));
  await signIn(page);
  await openNav(page, 'Platform ideas');
  await expect(page.getByRole('rowheader', { name: /Add a vegan menu/ })).toBeVisible();
  await checkScreen(page, testInfo, 'platform-ideas');
});
