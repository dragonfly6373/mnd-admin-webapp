// TASK-013 browser check: the notification delivery log and the search index status, at desktop and phone width (layout,
// overflow, axe with colour contrast). Behaviour is in Vitest (App.ops-reads.test.jsx). Stubbed backend, strict.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const NOTE = {
  id: 'n1', channel: 'email', template: 'order-shipped', status: 'failure', triggerType: 'event', resourceType: 'order', resourceId: 'o-77',
  providerId: 'p1', providerHandle: 'smtp-main', externalId: null, failureReason: 'Connection refused', attemptCount: 3,
  createdAt: '2026-12-02T10:00:00Z', updatedAt: '2026-12-02T10:05:00Z',
};
const INDEX = {
  id: 'i1', name: 'products', activeVersion: 2,
  versions: [
    { version: 2, provider: 'postgres', status: 'ready', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T11:00:00Z', sync: { status: 'done', documentsSynced: 1200, startedAt: '2026-12-01T10:00:00Z', completedAt: '2026-12-01T10:30:00Z', error: null } },
    { version: 1, provider: 'postgres', status: 'error', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T11:00:00Z', sync: { status: 'failed', documentsSynced: 10, startedAt: '2026-11-01T10:00:00Z', completedAt: null, error: 'Timeout talking to the index' } },
    { version: 0, provider: 'postgres', status: 'pending', createdAt: '2026-10-01T10:00:00Z', updatedAt: '2026-10-01T10:00:00Z', sync: null },
  ],
};

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('notifications: the delivery log', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.notifications.read'], mfaEnabled: true });
  // Platform staff land on the dashboard ("/"), which reads the summary (strict stubs).
  backend.on('GET /system/dashboard/summary', ok({ generatedAt: '2026-12-03T10:00:00Z', notifications: { failedLast24h: 0, pendingOlderThan1h: 0 } }));
  backend.on('GET /system/notifications', paged([NOTE]));
  backend.on('GET /system/notifications/providers', ok([{ id: 'p1', handle: 'smtp-main', name: 'Main SMTP', isEnabled: true, channels: ['email'] }]));
  await signIn(page);
  await openNav(page, 'Notifications');
  await expect(page.getByText('Connection refused')).toBeVisible();
  await checkScreen(page, testInfo, 'notifications');
});

test('search indexes: versions and their newest sync', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.search.read'], mfaEnabled: true });
  // Platform staff land on the dashboard ("/"), which reads the summary (strict stubs).
  backend.on('GET /system/dashboard/summary', ok({ generatedAt: '2026-12-03T10:00:00Z', search: { activeVersionStatus: 'ready', lastSyncError: false, lastSyncAt: '2026-12-02T10:00:00Z' } }));
  backend.on('GET /system/search-indexes', ok([INDEX]));
  await signIn(page);
  await openNav(page, 'Search indexes');
  await expect(page.getByText('Timeout talking to the index')).toBeVisible();
  await expect(page.getByText('Never ran')).toBeVisible();
  await checkScreen(page, testInfo, 'search-indexes');
});

test('notifications and search indexes: not listed without their codes', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Notifications' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Search indexes' })).toHaveCount(0);
});
