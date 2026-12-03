// Platform role permissions and audit (TASK-032 slice c; mnd-iam-api only): behind VITE_IAM_ROUTES_LIVE. Off hides the editor
// and the audit link and sends no request to the IAM-only routes.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LATER, fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ANALYST = {
  id: 'r-analyst', code: 'platform-feedback-analyst', name: 'Feedback analyst', description: '',
  permissions: ['platform.roles.grant', 'platform.feedback.read'], holderUserIds: [],
};
const ROLES = 'GET /system/iam/platform-roles';
const CATALOG = 'GET /system/iam/platform-permissions';
const AUDIT = 'GET /system/iam/platform-roles/audit';
const PERMS = '/system/iam/platform-roles/r-analyst/permissions';
const meWith = (...platformPermissions) => meResponse({ stores: [], platformPermissions, mfaEnabled: true });
const MANAGER = ['platform.roles.grant', 'platform.roles.manage'];
const SLOW = { timeout: 20000 };

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

async function at(path, me, live = true) {
  if (live) vi.stubEnv('VITE_IAM_ROUTES_LIVE', 'true');
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  view.backend.fallback(ROLES, ok([ANALYST]));
  view.backend.fallback(CATALOG, ok([
    { code: 'platform.roles.grant', description: 'Grant roles' },
    { code: 'platform.feedback.read', description: 'Read feedback' },
    { code: 'platform.catalog.read', description: 'Read the catalog' },
  ]));
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function verify(backend, target) {
  expect(await screen.findByRole('heading', { name: "Confirm it's you" }, { timeout: 5000 })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'PLATFORM_ROLE_CHANGE', targetRef: target, method: 'TOTP', expiresAt: LATER }));
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
}

describe('switch off (default)', () => {
  it('hides the editor and the audit link and never reads the IAM-only routes', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER), false);
    await screen.findByRole('list', { name: 'Permissions of Feedback analyst' }, { timeout: 5000 });
    expect(screen.queryByRole('form', { name: 'Add permission' })).toBeNull();
    expect(backend.last(CATALOG)).toBeUndefined();
  });

  it('shows no audit link on the list and a notice on the audit route', SLOW, async () => {
    const { backend } = await at('/system/roles/audit', meWith(...MANAGER), false);
    expect(await screen.findByText('Audit is not available yet', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(AUDIT)).toBeUndefined();
  });
});

describe('switch on', () => {
  it('adds a catalog permission after step-up and refreshes the role', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    const form = await screen.findByRole('form', { name: 'Add permission' }, { timeout: 5000 });
    const select = await within(form).findByLabelText('Permission to add');
    await waitFor(() => expect(within(select).getAllByRole('option').length).toBe(2));
    expect(within(select).queryByText(/platform.feedback.read/)).toBeNull(); // already carried
    fireEvent.change(select, { target: { value: 'platform.catalog.read' } });
    backend.on(`POST ${PERMS}`, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(within(form).getByRole('button', { name: 'Add permission' }));
    backend.fallback(ROLES, ok([{ ...ANALYST, permissions: [...ANALYST.permissions, 'platform.catalog.read'] }]));
    await verify(backend, 'r-analyst:platform.catalog.read');
    backend.on(`POST ${PERMS}`, ok({ ...ANALYST }));
    expect(await toast('Permission added')).toBeTruthy();
    const post = backend.last(`POST ${PERMS}`);
    expect(post.body).toEqual({ permission: 'platform.catalog.read' });
    expect(post.headers.get('X-Step-Up-Token')).toBe('proof-1');
  });

  it('is not offered to a person without the manage code', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith('platform.roles.grant'));
    await screen.findByRole('list', { name: 'Permissions of Feedback analyst' }, { timeout: 5000 });
    expect(screen.queryByRole('form', { name: 'Add permission' })).toBeNull();
    expect(backend.last(CATALOG)).toBeUndefined();
  });

  it('removes a permission after confirmation and step-up', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove permission platform.feedback.read' }, { timeout: 5000 }));
    expect(await screen.findByRole('heading', { name: 'Remove this permission?' })).toBeTruthy();
    expect(backend.last(`DELETE ${PERMS}/platform.feedback.read`)).toBeUndefined();
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove permission' }));
    backend.fallback(ROLES, ok([{ ...ANALYST, permissions: ['platform.roles.grant'] }]));
    await verify(backend, 'r-analyst:platform.feedback.read');
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, () => new Response(null, { status: 204 }));
    expect(await toast('Permission removed')).toBeTruthy();
    expect(backend.last(`DELETE ${PERMS}/platform.feedback.read`).headers.get('X-Step-Up-Token')).toBe('proof-1');
  });

  it('shows the template reason on a 409 and hides that remove control', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove permission platform.feedback.read' }, { timeout: 5000 }));
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, fail(409, 'CONFLICT', 'templatePermission: part of the role template'));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove permission' }));
    expect(await toast('Permission not removed')).toBeTruthy();
    expect(screen.getByText(/belongs to the role template/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove permission platform.feedback.read' })).toBeNull());
    expect(screen.getByText('Part of the role template')).toBeTruthy();
  });

  it('lists the audit with filters sent to the server', SLOW, async () => {
    const { backend } = await at('/system/roles', meWith(...MANAGER));
    backend.fallback(AUDIT, paged([
      { at: '2026-12-03T10:00:00Z', action: 'permissionAdded', roleId: 'r-analyst', roleCode: 'platform-feedback-analyst', permission: 'platform.catalog.read', actorUserId: 'u-1' },
      { at: '2026-12-03T09:00:00Z', action: 'granted', roleId: 'r-analyst', roleCode: 'platform-feedback-analyst', userId: 'u-7', actorUserId: 'u-1' },
    ], 2, 0, 50));
    fireEvent.click(await screen.findByRole('link', { name: 'Permission audit' }, { timeout: 5000 }));
    expect(await screen.findByText('Permission added', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Role assigned')).toBeTruthy();
    expect(screen.getByText('platform.catalog.read')).toBeTruthy();
    expect(backend.last(AUDIT).url).toContain('limit=50');
    fireEvent.change(screen.getByLabelText('User ID'), { target: { value: 'u-7' } });
    await waitFor(() => expect(backend.last(AUDIT).url).toContain('userId=u-7'));
  });
});
