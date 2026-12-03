// Platform dashboard summary (TASK-013, store E11-T09): each block shows only when its section is present; no request is
// sent when the person holds none of the read codes.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SUMMARY = 'GET /system/dashboard/summary';
const WORKFLOWS = { failed: 4, running: 2, oldestFailedAt: '2026-12-01T10:00:00Z' };
const NOTIFICATIONS = { failedLast24h: 7, pendingOlderThan1h: 1 };
const SEARCH = { activeVersionStatus: 'ready', lastSyncError: true, lastSyncAt: '2026-12-02T10:00:00Z' };
const meWith = (...platformPermissions) => meResponse({ stores: [], platformPermissions, mfaEnabled: true });
const SLOW = { timeout: 20000 };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function home(me) {
  const view = renderApp({ path: '/', me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

describe('platform dashboard', () => {
  it('shows every block when the summary has every section', SLOW, async () => {
    const { backend, container } = await home(meWith('platform.workflows.operate', 'platform.notifications.read', 'platform.search.read'));
    backend.fallback(SUMMARY, ok({ generatedAt: '2026-12-03T10:00:00Z', workflows: WORKFLOWS, notifications: NOTIFICATIONS, search: SEARCH }));
    expect(await screen.findByText('Failed runs', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('Failed in the last 24 hours')).toBeTruthy();
    expect(screen.getByText('Latest sync')).toBeTruthy();
    expect(screen.getByText('Failed')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows only the blocks whose section is present', SLOW, async () => {
    const { backend } = await home(meWith('platform.notifications.read', 'platform.search.read'));
    backend.fallback(SUMMARY, ok({ generatedAt: '2026-12-03T10:00:00Z', notifications: NOTIFICATIONS }));
    expect(await screen.findByText('Pending for over 1 hour', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText('Failed runs')).toBeNull();
    expect(screen.queryByText('Latest sync')).toBeNull();
  });

  it('lands for a holder of platform.workflows.read alone and asks for the summary', SLOW, async () => {
    const { backend } = await home(meWith('platform.workflows.read'));
    backend.fallback(SUMMARY, ok({ generatedAt: '2026-12-03T10:00:00Z', workflows: WORKFLOWS }));
    expect(await screen.findByText('Failed runs', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(SUMMARY)).toBeDefined();
  });

  it('sends no request without any read code', SLOW, async () => {
    const { backend } = await home(meWith());
    await screen.findByText(/planned and not built yet/, {}, { timeout: 5000 });
    expect(backend.last(SUMMARY)).toBeUndefined();
  });

  it('shows an error when the summary is refused', SLOW, async () => {
    const { backend } = await home(meWith('platform.search.read'));
    backend.fallback(SUMMARY, fail(403, 'FORBIDDEN', 'no section'));
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toBeTruthy();
  });
});
