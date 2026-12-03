// TASK-039 browser check: the chat moderation queue, a report with its transcript, and a resolution, at desktop and phone
// width (layout, overflow, axe with colour contrast). Behaviour is in Vitest (App.chat-reports.test.jsx). Stubbed backend, strict.
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, paged, signIn, test, noSavedView } from './support/backend.js';

const MESSAGE = { id: 'm2', sender: 'seller', text: 'Buy cheap watches at my other shop', createdAt: '2026-12-02T09:00:00Z', hidden: false };
const REPORT = {
  id: 'rep1', status: 'open', reason: 'spam', note: 'Keeps advertising', reportedAt: '2026-12-02T10:00:00Z', conversationId: 'c1', orderId: 'ord_77', storeId: 's9',
  message: MESSAGE, resolvedAt: null, resolutionNote: null,
};
const TRANSCRIPT = [{ id: 'm1', sender: 'buyer', text: 'Hello, is my order ready?', createdAt: '2026-12-02T08:55:00Z', hidden: false }, MESSAGE];
// A second report for the successful resolution (the detail query of the first one is cached).
const SECOND = { ...REPORT, id: 'rep2', message: { ...MESSAGE, id: 'm9', text: 'Second reported message' } };

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('chat reports: the queue, a report with its transcript, a refused and a successful resolution', async ({ page, backend }, testInfo) => {
  // No dashboard read code: the landing page needs no summary stub.
  backend.signedInWith([], { platformPermissions: ['platform.chat.moderate'], mfaEnabled: true });
  noSavedView(backend, 'chat-reports');
  backend.on('GET /system/chat-reports', paged([REPORT, SECOND]));
  backend.on('GET /system/chat-reports/rep1', ok({ ...REPORT, transcript: TRANSCRIPT }));
  backend.on('GET /system/chat-reports/rep2', ok({ ...SECOND, transcript: TRANSCRIPT }));
  await signIn(page);
  await openNav(page, 'Chat reports');
  await expect(page.getByRole('heading', { level: 1, name: 'Chat reports' })).toBeVisible();
  await checkScreen(page, testInfo, 'chat-queue');
  await page.getByRole('link', { name: 'Buy cheap watches at my other shop' }).click();
  await expect(page.getByRole('list', { name: 'Conversation transcript' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hide message' })).toBeVisible();
  await checkScreen(page, testInfo, 'chat-report');

  backend.on('POST /system/chat-reports/rep1/resolve', fail(409, 'DOMAIN_CONFLICT', 'The report is already resolved'));
  await page.getByRole('button', { name: 'Hide message' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/removed from the conversation for both the buyer and the store/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Hide message' }).click();
  const notifications = page.getByRole('region', { name: 'Notifications' });
  await expect(notifications.getByText('Report not changed')).toBeVisible();
  // At phone width the notice covers content below it: dismiss it before the next click.
  await notifications.getByRole('button', { name: 'Dismiss' }).click();
  await expect(notifications.getByText('Report not changed')).toHaveCount(0);

  backend.on('POST /system/chat-reports/rep2/resolve', ok({ ...SECOND, status: 'dismissed' }));
  // The session is in memory only (a reload signs out): open the second report through in-app navigation.
  await openNav(page, 'Chat reports');
  await page.getByRole('link', { name: 'Second reported message' }).click();
  await page.getByRole('button', { name: 'Dismiss report' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dismiss report' }).click();
  await expect(notifications.getByText('Report dismissed')).toBeVisible();
});

test('chat reports: not listed without the platform code', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Chat reports' })).toHaveCount(0);
});
