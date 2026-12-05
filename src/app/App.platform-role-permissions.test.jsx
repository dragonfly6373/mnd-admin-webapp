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
    await screen.findByRole('table', { name: 'Permissions of Feedback analyst' }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Add permission' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Delete permission/ })).toBeNull();
    expect(backend.last(CATALOG)).toBeUndefined();
  });

  it('shows no audit link on the list and a notice on the audit route', SLOW, async () => {
    const { backend } = await at('/system/roles/audit', meWith(...MANAGER), false);
    expect(await screen.findByText('Audit is not available yet', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(AUDIT)).toBeUndefined();
  });
});

describe('switch on', () => {
  const openPicker = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Add permission' }, { timeout: 5000 }));
    return screen.findByRole('dialog', { name: 'Add permissions to Feedback analyst' }, { timeout: 5000 });
  };

  it('shows one table: title with code, description from the catalog, a disabled On switch and Delete', SLOW, async () => {
    await at('/system/roles/r-analyst', meWith(...MANAGER));
    const table = await screen.findByRole('table', { name: 'Permissions of Feedback analyst' }, { timeout: 5000 });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Permission', 'Description', 'Actions']);
    const row = (await within(table).findByText('platform.feedback.read')).closest('tr');
    expect(within(row).getByRole('rowheader').textContent).toBe('Feedback: readplatform.feedback.read');
    await within(row).findByText('Read feedback');
    const sw = within(row).getByRole('switch');
    expect(sw.checked).toBe(true);
    expect(sw.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(sw);
    expect(sw.checked).toBe(true); // Off is not offered: it never turns into a delete
    fireEvent.focus(sw);
    expect(within(row).getByRole('tooltip').textContent).toBe('Not available yet');
    expect(within(row).getByRole('button', { name: 'Delete permission platform.feedback.read' })).toBeTruthy();
  });

  it('adds several catalog permissions one by one, each with its own step-up, after searching', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    backend.fallback(CATALOG, ok([
      { code: 'platform.roles.grant', description: 'Grant roles' },
      { code: 'platform.feedback.read', description: 'Read feedback' },
      { code: 'platform.catalog.read', description: 'Read the catalog' },
      { code: 'platform.audit.read', description: 'Read the audit' },
      { code: 'platform.search.reindex', description: 'Rebuild search' },
    ]));
    await openPicker();
    const list = await screen.findByRole('list', { name: 'Permissions to add' });
    expect(within(list).getAllByRole('checkbox').length).toBe(3); // the two carried codes are not offered
    fireEvent.change(screen.getByLabelText('Search permissions'), { target: { value: 'read' } });
    expect(within(screen.getByRole('list', { name: 'Permissions to add' })).getAllByRole('checkbox').length).toBe(2);
    fireEvent.click(screen.getByRole('checkbox', { name: /Catalog: read/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Audit: read/ }));
    fireEvent.change(screen.getByLabelText('Search permissions'), { target: { value: '' } });
    expect(screen.getByText('2 selected')).toBeTruthy();
    const needProof = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');
    backend.on(`POST ${PERMS}`, needProof(), ok({ ...ANALYST }), needProof(), ok({ ...ANALYST }));
    fireEvent.click(screen.getByRole('button', { name: 'Add 2 permissions' }));
    await verify(backend, 'r-analyst:platform.catalog.read');
    await waitFor(() => expect(backend.calls.filter((c) => c.key === `POST ${PERMS}`).length).toBe(3)); // the second code asks for its own proof
    await verify(backend, 'r-analyst:platform.audit.read');
    expect(await toast('Permissions added')).toBeTruthy();
    const posts = backend.calls.filter((c) => c.key === `POST ${PERMS}`);
    expect(posts.map((c) => c.body.permission)).toEqual(['platform.catalog.read', 'platform.catalog.read', 'platform.audit.read', 'platform.audit.read']);
    expect(posts.map((c) => c.headers.get('X-Step-Up-Token'))).toEqual([null, 'proof-1', null, 'proof-1']); // one proof per code
  });

  it('a cancelled verification adds nothing, keeps the selection and shows the message', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    await openPicker();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Catalog: read/ }));
    backend.on(`POST ${PERMS}`, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Add selected' }));
    expect(await screen.findByRole('heading', { name: "Confirm it's you" }, { timeout: 5000 })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog', { name: "Confirm it's you" })).getByRole('button', { name: 'Cancel' }));
    expect(await toast('Not added')).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === `POST ${PERMS}`).length).toBe(1); // only the first, refused request
    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Catalog: read/ }).checked).toBe(true);
  });

  it('is not offered to a person without the manage code', SLOW, async () => {
    await at('/system/roles/r-analyst', meWith('platform.roles.grant'));
    await screen.findByRole('table', { name: 'Permissions of Feedback analyst' }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Add permission' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Delete permission/ })).toBeNull();
  });

  it('removes a permission after confirmation and step-up', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete permission platform.feedback.read' }, { timeout: 5000 }));
    expect(await screen.findByRole('heading', { name: 'Delete this permission?' })).toBeTruthy();
    expect(backend.last(`DELETE ${PERMS}/platform.feedback.read`)).toBeUndefined();
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete permission' }));
    backend.fallback(ROLES, ok([{ ...ANALYST, permissions: ['platform.roles.grant'] }]));
    await verify(backend, 'r-analyst:platform.feedback.read');
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, () => new Response(null, { status: 204 }));
    expect(await toast('Permission removed')).toBeTruthy();
    expect(backend.last(`DELETE ${PERMS}/platform.feedback.read`).headers.get('X-Step-Up-Token')).toBe('proof-1');
  });

  it('a cancelled verification on Delete changes nothing and sends no second request', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete permission platform.feedback.read' }, { timeout: 5000 }));
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete permission' }));
    expect(await screen.findByRole('heading', { name: "Confirm it's you" }, { timeout: 5000 })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog', { name: "Confirm it's you" })).getByRole('button', { name: 'Cancel' }));
    expect(await toast('Not removed')).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === `DELETE ${PERMS}/platform.feedback.read`).length).toBe(1);
    expect(screen.getByRole('button', { name: 'Delete permission platform.feedback.read' })).toBeTruthy(); // still listed
  });

  it('shows the template reason on a 409 and hides that remove control', SLOW, async () => {
    const { backend } = await at('/system/roles/r-analyst', meWith(...MANAGER));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete permission platform.feedback.read' }, { timeout: 5000 }));
    backend.on(`DELETE ${PERMS}/platform.feedback.read`, fail(409, 'CONFLICT', 'templatePermission: part of the role template'));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete permission' }));
    expect(await toast('Permission not removed')).toBeTruthy();
    expect(screen.getByText(/belongs to the role template/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Delete permission platform.feedback.read' })).toBeNull());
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
