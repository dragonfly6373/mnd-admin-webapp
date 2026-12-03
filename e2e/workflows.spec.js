// TASK-013 browser check: the workflow run list and detail with Retry and Cancel, at desktop and phone width (layout,
// overflow, axe with colour contrast). Behaviour is in Vitest (App.workflows.test.jsx). Stubbed backend, strict.
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const RUN = {
  workflowId: 'order-payment-capture', transactionId: 't1', runId: 'r1', state: 'failed', lastStep: 'capture.charge', checkpointCount: 3,
  retentionTime: 86400, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z',
};
const PATH = '/system/workflows/order-payment-capture/t1/r1';

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('workflows: the failed list, the run detail and a retry', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.workflows.operate'], mfaEnabled: true });
  backend.on('GET /system/workflows', paged([RUN]));
  backend.on(`GET ${PATH}`, ok(RUN));
  await signIn(page);
  await openNav(page, 'Workflows');
  await page.getByRole('link', { name: 'order-payment-capture' }).click();
  await expect(page.getByRole('button', { name: 'Retry run' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel run' })).toHaveCount(0);
  await checkScreen(page, testInfo, 'workflow-run');

  backend.on(`POST ${PATH}/retry`, fail(409, 'CONFLICT', 'workflowNotFailed: only a failed run can be resumed'));
  await page.getByRole('button', { name: 'Retry run' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Steps that already finished/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Retry run' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Run not changed')).toBeVisible();

  backend.on(`GET ${PATH}`, ok({ ...RUN, state: 'invoking' }));
  backend.on(`POST ${PATH}/cancel`, ok({ ...RUN, state: 'failed', lastStep: 'operator.cancel' }));
  await page.reload();
  await page.getByRole('button', { name: 'Cancel run' }).click();
  await expect(page.getByRole('dialog').getByText(/does NOT undo the steps that already completed/)).toBeVisible();
});

test('workflows: not listed without the platform code', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Workflows' })).toHaveCount(0);
});
