// TASK-013 browser check: the platform dashboard summary at desktop and phone width (layout, overflow, axe with colour
// contrast). Behaviour is in Vitest (App.dashboard.test.jsx). Stubbed backend, strict.
import { axeViolations, expect, noSidewaysScroll, ok, signIn, test } from './support/backend.js';

test('dashboard: the summary blocks of a platform operator', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.workflows.operate', 'platform.notifications.read', 'platform.search.read'], mfaEnabled: true });
  backend.on('GET /system/dashboard/summary', ok({
    generatedAt: '2026-12-03T10:00:00Z',
    workflows: { failed: 4, running: 2, oldestFailedAt: '2026-12-01T10:00:00Z' },
    notifications: { failedLast24h: 7, pendingOlderThan1h: 1 },
    search: { activeVersionStatus: 'ready', lastSyncError: false, lastSyncAt: '2026-12-02T10:00:00Z' },
  }));
  await signIn(page);
  await expect(page.getByText('Failed runs')).toBeVisible();
  await expect(page.getByText('Failed in the last 24 hours')).toBeVisible();
  await expect(page.getByText('Latest sync')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on dashboard').toEqual([]);
});

test('dashboard: a section that is omitted shows no block', async ({ page, backend }) => {
  backend.signedInWith([], { platformPermissions: ['platform.workflows.operate', 'platform.search.read'], mfaEnabled: true });
  backend.on('GET /system/dashboard/summary', ok({ generatedAt: '2026-12-03T10:00:00Z', workflows: { failed: 0, running: 0, oldestFailedAt: null } }));
  await signIn(page);
  await expect(page.getByText('None waiting')).toBeVisible();
  await expect(page.getByText('Latest sync')).toHaveCount(0);
});

test('dashboard: platform.workflows.read alone lands on the summary', async ({ page, backend }) => {
  backend.signedInWith([], { platformPermissions: ['platform.workflows.read'], mfaEnabled: true });
  backend.on('GET /system/dashboard/summary', ok({ generatedAt: '2026-12-03T10:00:00Z', workflows: { failed: 2, running: 1, oldestFailedAt: '2026-12-01T10:00:00Z' } }));
  await signIn(page);
  await expect(page.getByText('Failed runs')).toBeVisible();
});
