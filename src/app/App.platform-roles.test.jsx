// Platform roles (TASK-032, backend E02-T15; the same routes are served by mnd-iam-api after the cutover): the role list and
// a role's permissions behind `platform.roles.grant`; no request is sent without the code.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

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
  it('lists the roles with counts and opens one with its permission codes', SLOW, async () => {
    const { backend, container } = await at('/system/roles', meWith('platform.roles.grant'));
    backend.fallback(ROLES, ok([ADMIN, ANALYST]));
    const link = await screen.findByRole('link', { name: 'Platform admin' }, { timeout: 5000 });
    const row = link.closest('tr');
    expect(within(row).getByText('platform-admin')).toBeTruthy();
    expect(within(row).getAllByText('3').length).toBe(1);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(link);
    const list = await screen.findByRole('list', { name: 'Permissions of Platform admin' }, { timeout: 5000 });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(ADMIN.permissions);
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
