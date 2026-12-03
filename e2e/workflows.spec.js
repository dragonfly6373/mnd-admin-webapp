// TASK-013 browser check: the workflow run list and detail with Resume and Cancel, at desktop and phone width (layout,
// overflow, axe with colour contrast). Behaviour is in Vitest (App.workflows.test.jsx). Stubbed backend, strict.
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const RUN = {
  workflowId: 'order-payment-capture', transactionId: 't1', runId: 'r1', state: 'failed', lastStep: 'capture.charge', lastStepStatus: 'failed', checkpointCount: 3,
  retentionTime: 86400, purgeAfter: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z',
};
const PATH = '/system/workflows/order-payment-capture/t1/r1';
// A second run that is still running, for the Cancel action (the detail query is cached, so a stub change on the same
// run would not show without a refetch).
const RUNNING = { ...RUN, workflowId: 'order-fulfillment', transactionId: 't2', runId: 'r2', state: 'invoking', lastStep: 'fulfillment.create' };
const RUNNING_PATH = '/system/workflows/order-fulfillment/t2/r2';

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('workflows: the failed list, the run detail and a resume', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.workflows.operate'], mfaEnabled: true });
  // Platform staff land on the dashboard ("/"), which reads the summary (strict stubs).
  backend.on('GET /system/dashboard/summary', ok({ generatedAt: '2026-12-03T10:00:00Z', workflows: { failed: 1, running: 1, oldestFailedAt: '2026-12-02T10:00:00Z' } }));
  backend.on('GET /system/workflows', paged([RUN, RUNNING]));
  // The list offers a saved view (E11-T04 first slice); nothing is saved yet.
  backend.on('GET /system/ui/views/workflow-runs', ok({ key: 'workflow-runs', name: 'default', source: 'none', configuration: null, updatedAt: null }));
  backend.on(`GET ${PATH}`, ok(RUN));
  backend.on(`GET ${RUNNING_PATH}`, ok(RUNNING));
  await signIn(page);
  await openNav(page, 'Workflows');
  await expect(page.getByRole('button', { name: 'Save view' })).toBeVisible();
  await page.getByRole('link', { name: 'order-payment-capture' }).click();
  await expect(page.getByRole('button', { name: 'Resume run' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel run' })).toHaveCount(0);
  await checkScreen(page, testInfo, 'workflow-run');

  backend.on(`POST ${PATH}/resume`, fail(409, 'CONFLICT', 'workflowNotFailed: only a failed run can be resumed'));
  await page.getByRole('button', { name: 'Resume run' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Steps that already finished/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Resume run' }).click();
  const notifications = page.getByRole('region', { name: 'Notifications' });
  await expect(notifications.getByText('Run not changed')).toBeVisible();
  // At phone width the notice covers the lower list rows: dismiss it before opening the next run.
  const dismiss = notifications.getByRole('button', { name: 'Dismiss' });
  // The label stays on one line (it once wrapped a letter or two per line at phone width).
  const box = await dismiss.boundingBox();
  expect(box.width, 'Dismiss is wider than tall').toBeGreaterThan(box.height);
  expect(box.height, 'Dismiss is about one line').toBeLessThan(64);
  await dismiss.click();
  await expect(notifications.getByText('Run not changed')).toHaveCount(0);

  backend.on(`POST ${RUNNING_PATH}/cancel`, ok({ ...RUNNING, state: 'failed', lastStep: 'operator.cancel' }));
  // The session is in memory only (a page reload signs out): open the running run through in-app navigation.
  await openNav(page, 'Workflows');
  await page.getByRole('link', { name: 'order-fulfillment' }).click();
  await page.getByRole('button', { name: 'Cancel run' }).click();
  await expect(page.getByRole('dialog').getByText(/does NOT undo the steps that already completed/)).toBeVisible();
});

test('workflows: not listed without the platform code', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Workflows' })).toHaveCount(0);
});

test('workflows: a read-only holder sees the list and the run without Resume or Cancel', async ({ page, backend }) => {
  backend.signedInWith([], { platformPermissions: ['platform.workflows.read'], mfaEnabled: true });
  // Any dashboard read code lands on the dashboard, which reads the summary (strict stubs).
  backend.on('GET /system/dashboard/summary', ok({ generatedAt: '2026-12-03T10:00:00Z', workflows: { failed: 1, running: 0, oldestFailedAt: '2026-12-02T10:00:00Z' } }));
  backend.on('GET /system/workflows', paged([RUN]));
  backend.on('GET /system/ui/views/workflow-runs', ok({ key: 'workflow-runs', name: 'default', source: 'none', configuration: null, updatedAt: null }));
  backend.on(`GET ${PATH}`, ok(RUN));
  await signIn(page);
  await openNav(page, 'Workflows');
  await page.getByRole('link', { name: 'order-payment-capture' }).click();
  await expect(page.getByText('Resuming and canceling need another permission.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume run' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancel run' })).toHaveCount(0);
});
