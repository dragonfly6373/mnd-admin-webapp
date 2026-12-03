// Notification delivery log and search index status (TASK-013, store E11-T07/E11-T08): read-only screens, each behind its own
// platform code (store ASSUMPTIONs, ADR-086 D2). No request is sent without the code.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const NOTE = {
  id: 'n1', channel: 'email', template: 'order-shipped', status: 'failure', triggerType: 'event', resourceType: 'order', resourceId: 'o-77',
  providerId: 'p1', providerHandle: 'smtp-main', externalId: null, failureReason: 'Connection refused', attemptCount: 3,
  createdAt: '2026-12-02T10:00:00Z', updatedAt: '2026-12-02T10:05:00Z',
};
const PROVIDER = { id: 'p1', handle: 'smtp-main', name: 'Main SMTP', isEnabled: true, channels: ['email'] };
const INDEX = {
  id: 'i1', name: 'products', activeVersion: 2,
  versions: [
    { version: 2, provider: 'postgres', status: 'ready', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T11:00:00Z', sync: { status: 'done', documentsSynced: 1200, startedAt: '2026-12-01T10:00:00Z', completedAt: '2026-12-01T10:30:00Z', error: null } },
    { version: 1, provider: 'postgres', status: 'error', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T11:00:00Z', sync: { status: 'failed', documentsSynced: 10, startedAt: '2026-11-01T10:00:00Z', completedAt: null, error: 'Timeout talking to the index' } },
    { version: 0, provider: 'postgres', status: 'pending', createdAt: '2026-10-01T10:00:00Z', updatedAt: '2026-10-01T10:00:00Z', sync: null },
  ],
};
const NOTES = 'GET /system/notifications';
const PROVIDERS = 'GET /system/notifications/providers';
const INDEXES = 'GET /system/search-indexes';
const meWith = (...platformPermissions) => meResponse({ stores: [], platformPermissions, mfaEnabled: true });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, me) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

const SLOW = { timeout: 20000 };

describe('notification delivery log', () => {
  it('lists deliveries, shows failure reasons and sends the filters (dates as instants)', SLOW, async () => {
    const { backend, container } = await at('/system/notifications?status=failure&channel=email&from=2026-12-01&to=2026-12-02', meWith('platform.notifications.read'));
    backend.fallback(NOTES, paged([NOTE]));
    backend.fallback(PROVIDERS, ok([PROVIDER]));
    expect(await screen.findByText('Connection refused', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('order-shipped')).toBeTruthy();
    const url = backend.last(NOTES).url;
    expect(url).toContain('status=failure');
    expect(url).toContain('channel=email');
    expect(url).toMatch(/from=2026-1[12]-\d\dT/);
    expect(url).toMatch(/to=2026-12-0[12]T/);
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull(); // no retry is built
    expect(await axeViolations(container)).toEqual([]);
  });

  it('offers the skipped status and explains a refused filter', SLOW, async () => {
    const { backend } = await at('/system/notifications', meWith('platform.notifications.read'));
    backend.fallback(NOTES, fail(400, 'VALIDATION_ERROR', 'from after to'));
    backend.fallback(PROVIDERS, ok([]));
    const status = await screen.findByLabelText('Status', {}, { timeout: 5000 });
    expect(within(status).getByRole('option', { name: /Skipped/ })).toBeTruthy();
    expect(await screen.findByText(/must not be after/, {}, { timeout: 5000 })).toBeTruthy();
    fireEvent.change(status, { target: { value: 'skipped' } });
    await waitFor(() => expect(backend.last(NOTES).url).toContain('status=skipped'));
  });

  it('is denied without the code and sends no request', SLOW, async () => {
    const { backend } = await at('/system/notifications', meWith('platform.workflows.operate'));
    expect((await screen.findAllByText(/access/i, {}, { timeout: 5000 })).length).toBeGreaterThan(0);
    expect(backend.last(NOTES)).toBeUndefined();
    expect(backend.last(PROVIDERS)).toBeUndefined();
  });
});

describe('search index status', () => {
  it('shows versions with their newest sync, errors and never-run versions, and offers no reindex', SLOW, async () => {
    const { backend, container } = await at('/system/search-indexes', meWith('platform.search.read'));
    backend.fallback(INDEXES, ok([INDEX]));
    expect(await screen.findByText('Timeout talking to the index', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Never ran')).toBeTruthy();
    expect(screen.getByText('1200')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /reindex|rebuild/i })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('says when no index exists', SLOW, async () => {
    const { backend } = await at('/system/search-indexes', meWith('platform.search.read'));
    backend.fallback(INDEXES, ok([]));
    expect(await screen.findByText('No search indexes', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('is denied without the code and sends no request', SLOW, async () => {
    const { backend } = await at('/system/search-indexes', meWith('platform.notifications.read'));
    expect((await screen.findAllByText(/access/i, {}, { timeout: 5000 })).length).toBeGreaterThan(0);
    expect(backend.last(INDEXES)).toBeUndefined();
  });
});
