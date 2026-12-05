// Platform roles (TASK-032, backend E02-T15; the same routes are served by mnd-iam-api after the cutover): the role list and
// a role's permissions behind `platform.roles.grant`; no request is sent without the code.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { LATER, fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ADMIN = {
  id: 'r-admin', code: 'platform-admin', name: 'Platform admin', description: 'Every platform permission',
  permissions: ['platform.roles.grant', 'platform.roles.manage', 'platform.workflows.operate'], holderUserIds: ['u-1', 'u-2'],
};
const ANALYST = {
  id: 'r-analyst', code: 'platform-feedback-analyst', name: 'Feedback analyst', description: '',
  permissions: [], holderUserIds: [],
};
const ROLES = 'GET /system/iam/platform-roles';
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

describe('platform roles: list and detail', () => {
  it('lists the roles as a table: name with code, description, member count, actions; Edit opens the role', SLOW, async () => {
    const { backend, container } = await at('/system/roles', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN, ANALYST]));
    const edit = await screen.findByRole('link', { name: 'Edit role Platform admin' }, { timeout: 5000 });
    const table = screen.getByRole('table', { name: 'Platform roles' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Role', 'Description', 'Members', 'Actions']);
    const row = edit.closest('tr');
    expect(within(row).getByRole('rowheader').textContent).toBe('Platform adminplatform-admin');
    expect(within(row).getByText('Every platform permission')).toBeTruthy();
    expect(within(row).getByText('2')).toBeTruthy(); // holderUserIds.length, not the permission count (3)
    expect(within(screen.getByRole('link', { name: 'Edit role Feedback analyst' }).closest('tr')).getByText('0')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(edit);
    const perms = await screen.findByRole('table', { name: 'Permissions of Platform admin' }, { timeout: 5000 });
    expect(within(perms).getAllByRole('rowheader').map((h) => h.textContent)).toEqual([
      'Roles: grantplatform.roles.grant', 'Roles: manageplatform.roles.manage', 'Workflows: operateplatform.workflows.operate',
    ]);
  });

  it('shows Publish and Remove as unavailable until IAM supports them: focusable, explained, and they do nothing', SLOW, async () => {
    const { backend } = await at('/system/roles', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN]));
    for (const name of ['Publish role Platform admin', 'Remove role Platform admin']) {
      const button = await screen.findByRole('button', { name }, { timeout: 5000 });
      expect(button.getAttribute('aria-disabled')).toBe('true');
      fireEvent.focus(button);
      expect(within(button.closest('.tooltip-anchor')).getByRole('tooltip').textContent).toBe('Not available yet');
      expect(button.getAttribute('aria-describedby')).toBeTruthy();
      fireEvent.click(button);
    }
    expect(screen.queryByRole('heading', { name: 'Remove this role?' })).toBeNull();
    expect(backend.last('DELETE /system/iam/platform-roles/r-admin')).toBeUndefined();
    expect(backend.last('POST /system/iam/platform-roles/r-admin/publish')).toBeUndefined();
  });

  it('says so when a role is unknown', SLOW, async () => {
    const { backend } = await at('/system/roles/nope', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN]));
    expect(await screen.findByText('Role not found', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('is denied without the code and sends no request', SLOW, async () => {
    const { backend } = await at('/system/roles', meWith('platform.roles.manage'));
    expect((await screen.findAllByText(/access/i, {}, { timeout: 5000 })).length).toBeGreaterThan(0);
    await waitFor(() => expect(backend.last(ROLES)).toBeUndefined());
  });
});

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function verifyWithTotp(backend, target) {
  expect(await screen.findByRole('heading', { name: "Confirm it's you" }, { timeout: 5000 })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'PLATFORM_ROLE_CHANGE', targetRef: target, method: 'TOTP', expiresAt: LATER }));
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
}

describe('platform roles: assign and remove', () => {
  it('assigns a role to a typed user ID after step-up, then refreshes the holders', SLOW, async () => {
    const { backend } = await at('/system/roles/r-admin', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN]));
    await screen.findByRole('form', { name: 'Assign role' }, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText('Staff user ID'), { target: { value: ' u-9 ' } });
    backend.on('POST /system/iam/platform-roles/r-admin/assignments', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Assign role' }));
    backend.fallback(ROLES, ok([{ ...ADMIN, holderUserIds: [...ADMIN.holderUserIds, 'u-9'] }]));
    await verifyWithTotp(backend, 'r-admin:u-9');
    backend.on('POST /system/iam/platform-roles/r-admin/assignments', ok({ roleId: 'r-admin', roleCode: 'platform-admin', userId: 'u-9' }));
    expect(await toast('Role assigned')).toBeTruthy();
    const post = backend.last('POST /system/iam/platform-roles/r-admin/assignments');
    expect(post.body).toEqual({ userId: 'u-9' });
    expect(post.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(await screen.findByText('u-9', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('asks for a user ID and explains a refusal', SLOW, async () => {
    const { backend } = await at('/system/roles/r-admin', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN]));
    await screen.findByRole('form', { name: 'Assign role' }, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'Assign role' }));
    expect(await screen.findByText('Enter the staff user ID.')).toBeTruthy();
    expect(backend.last('POST /system/iam/platform-roles/r-admin/assignments')).toBeUndefined();
    fireEvent.change(screen.getByLabelText('Staff user ID'), { target: { value: 'ghost' } });
    backend.on('POST /system/iam/platform-roles/r-admin/assignments', fail(404, 'NOT_FOUND', 'Staff user was not found'));
    fireEvent.click(screen.getByRole('button', { name: 'Assign role' }));
    expect(await toast('Role not assigned')).toBeTruthy();
    expect(screen.getByText(/must be an active staff user/)).toBeTruthy();
  });

  it('removes a holder after a confirmation and step-up', SLOW, async () => {
    const { backend } = await at('/system/roles/r-admin', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN]));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Platform admin from u-2' }, { timeout: 5000 }));
    expect(await screen.findByRole('heading', { name: 'Remove this role?' })).toBeTruthy();
    expect(backend.last('DELETE /system/iam/platform-roles/r-admin/assignments/u-2')).toBeUndefined(); // nothing sent before confirming
    backend.on('DELETE /system/iam/platform-roles/r-admin/assignments/u-2', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove role' }));
    backend.fallback(ROLES, ok([{ ...ADMIN, holderUserIds: ['u-1'] }]));
    await verifyWithTotp(backend, 'r-admin:u-2');
    backend.on('DELETE /system/iam/platform-roles/r-admin/assignments/u-2', () => new Response(null, { status: 204 }));
    expect(await toast('Role removed')).toBeTruthy();
    expect(backend.last('DELETE /system/iam/platform-roles/r-admin/assignments/u-2').headers.get('X-Step-Up-Token')).toBe('proof-1');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove Platform admin from u-2' })).toBeNull());
  });

  it('explains the last-manager refusal and keeps the holder', SLOW, async () => {
    const { backend } = await at('/system/roles/r-admin', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN]));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Platform admin from u-1' }, { timeout: 5000 }));
    backend.on('DELETE /system/iam/platform-roles/r-admin/assignments/u-1', fail(409, 'CONFLICT', 'The platform must keep at least one staff user'));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove role' }));
    expect(await toast('Role not removed')).toBeTruthy();
    expect(screen.getByText(/must keep at least one staff user holding the role management permission/)).toBeTruthy();
  });
});
