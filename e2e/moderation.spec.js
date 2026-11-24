// TASK-019 browser check (TASK-015 evidence): reviews, the hide dialog, the reply drawer, the delete confirmation,
// review reports and a 403, at desktop and phone width (layout, overflow, real focus, axe with colour contrast).
// Behaviour is covered in Vitest (App.feedback.test.jsx).
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const REVIEWS = [
  { id: 'r1', productId: 'prod_linen_shirt_with_a_rather_long_identifier', rating: 2, title: 'Too small for the size on the label', body: 'Runs small. I ordered my usual size and it was tight across the shoulders, so I had to return it.', status: 'published', verifiedPurchase: true, createdAt: '2026-11-15T10:00:00Z', openReportCount: 1, reply: null },
  { id: 'r2', productId: 'prod_mug', rating: 5, title: 'Great mug', body: 'Love it.', status: 'hidden', verifiedPurchase: false, createdAt: '2026-11-14T10:00:00Z', openReportCount: 0, reply: { id: 'rep', body: 'Thanks!', version: 2 } },
];
const REPORT = { id: 'rp1', reviewId: 'r1', reasonCode: 'offensive', note: 'Rude words in the second sentence', status: 'open', createdAt: '2026-11-16T09:00:00Z', resolvedAt: null };
const page0 = (rows) => ok({ data: rows, total: rows.length, page: 0, limit: 20 });
const toast = (page, text) => expect(page.getByRole('region', { name: 'Notifications' }).getByText(text)).toBeVisible();

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

async function openRowAction(page, rowLabel, action) {
  await page.getByRole('button', { name: `Actions for ${rowLabel}` }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/reviews', page0(REVIEWS));
});

test('reviews list, filtered list and the hide dialog fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Reviews');
  await expect(page.getByRole('rowheader', { name: /Too small/ })).toBeVisible();
  await checkScreen(page, testInfo, 'reviews');

  backend.on('GET /stores/s1/reviews', page0([REVIEWS[1]]));
  await page.getByRole('combobox', { name: 'Status' }).selectOption('hidden');
  await expect(page).toHaveURL(/status=hidden/);
  await expect(page.getByRole('rowheader', { name: /Too small/ })).toHaveCount(0);
  await checkScreen(page, testInfo, 'reviews-filtered');

  backend.on('GET /stores/s1/reviews', page0(REVIEWS));
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page.getByRole('rowheader', { name: /Too small/ })).toBeVisible();
  await openRowAction(page, 'review "Too small for the size on the label"', 'Hide review');
  const dialog = page.getByRole('dialog', { name: 'Hide this review?' });
  await expect(dialog).toBeVisible();
  await checkScreen(page, testInfo, 'hide-dialog');

  await dialog.getByRole('combobox', { name: /Reason/ }).selectOption('offensive');
  backend.on('POST /stores/s1/reviews/r1/moderation', ok({ ...REVIEWS[0], status: 'hidden' }));
  backend.on('GET /stores/s1/reviews', page0([{ ...REVIEWS[0], status: 'hidden' }, REVIEWS[1]]));
  await dialog.getByRole('button', { name: 'Hide review' }).click();
  await toast(page, 'Review hidden');
  await expect(dialog).toBeHidden();
});

test('the reply drawer and the delete-reply confirmation fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Reviews');
  await openRowAction(page, 'review "Great mug"', 'Edit reply');
  const drawer = page.getByRole('dialog', { name: 'Edit store reply' });
  await expect(drawer.getByRole('textbox', { name: /Public reply/ })).toHaveValue('Thanks!');
  await checkScreen(page, testInfo, 'reply-drawer');

  backend.on('PUT /stores/s1/reviews/r2/reply', ok({ id: 'rep', body: 'Thank you for the review!', version: 3 }));
  await drawer.getByRole('textbox', { name: /Public reply/ }).fill('Thank you for the review!');
  await drawer.getByRole('button', { name: 'Save reply' }).click();
  await toast(page, 'Reply updated');
  await expect(drawer).toBeHidden();

  await openRowAction(page, 'review "Great mug"', 'Delete reply');
  const confirm = page.getByRole('dialog', { name: 'Delete the store reply?' });
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await checkScreen(page, testInfo, 'delete-reply');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toBeHidden();
});

test('review reports: the open queue fits the screen, passes axe, and a report can be resolved', async ({ page, backend }, testInfo) => {
  backend.on('GET /stores/s1/review-reports', ok({ data: [REPORT], total: 1, page: 0, limit: 20 }));
  await signIn(page);
  await openNav(page, 'Review reports');
  await expect(page.getByRole('rowheader', { name: 'Offensive' })).toBeVisible();
  await checkScreen(page, testInfo, 'reports');

  backend.on('POST /stores/s1/review-reports/rp1/resolution', ok({ ...REPORT, status: 'resolved' }));
  backend.on('GET /stores/s1/review-reports', ok({ data: [], total: 0, page: 0, limit: 20 }));
  await openRowAction(page, 'report rp1', 'Mark resolved');
  await toast(page, 'Report resolved');
  await expect(page.getByRole('heading', { name: 'No open reports' })).toBeVisible();
  await checkScreen(page, testInfo, 'reports-empty');
});

test('a 403 on reviews explains the missing permission and refreshes /iam/me', async ({ page, backend }, testInfo) => {
  backend.on('GET /stores/s1/reviews', fail(403, 'VALIDATION_ERROR', 'You do not have permission to moderate reviews for this store'));
  await signIn(page);
  await openNav(page, 'Reviews');
  await expect(page.getByRole('alert')).toContainText('Access denied');
  await expect.poll(() => backend.calls.filter((c) => c === 'GET /iam/me').length).toBe(2);
  await checkScreen(page, testInfo, 'reviews-403');
});
