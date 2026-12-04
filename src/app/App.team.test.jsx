// The store Team, read slice (TASK-047 slice 1) through the real app: access (store.roles.manage or store.roles.grant),
// the roles with their permission codes, no request without a code, 403 and the honest "members not shown" notice.
// Contract: backend ADR-028 (StoreRoleController `GET /iam/stores/{storeId}/roles`, StoreRoleService#listRoles).
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ROLES = [
  { id: 'r1', storeId: 's1', code: 'owner', name: 'Owner', description: 'Full access', permissions: ['order.manage', 'order.read', 'store.roles.manage'] },
  { id: 'r2', storeId: 's1', code: 'packer', name: 'Packer', description: null, permissions: ['fulfillment.warehouse'] },
];
const GET = 'GET /iam/stores/s1/roles';
const as = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at({ me = as('store.roles.manage'), roles = ok(ROLES) } = {}) {
  const view = renderApp({ path: '/settings/team', me });
  view.backend.on('POST /auth/login', sessionLogin());
  if (roles) view.backend.fallback(GET, roles);
  await pasteIdToken();
  return view;
}

describe('store team (roles, read only)', () => {
  it('lists the roles with their permission codes and says members are not shown', async () => {
    const { backend, container } = await at();
    const table = await screen.findByRole('table', { name: 'Store roles' }, { timeout: 5000 });
    expect(await within(table).findByRole('rowheader', { name: 'Owner' })).toBeTruthy();
    expect(within(table).getByText('3 permissions')).toBeTruthy();
    expect(within(table).getByText('1 permission')).toBeTruthy();
    expect(within(table).getByText('fulfillment.warehouse')).toBeTruthy();
    expect(screen.getByText('Members are not shown yet.')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Team' })).not.toHaveLength(0);
    expect(backend.last(GET).url).toBe('/api/iam/stores/s1/roles');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('store.roles.grant alone reads too', async () => {
    await at({ me: as('store.roles.grant') });
    expect(await screen.findByRole('table', { name: 'Store roles' }, { timeout: 5000 })).toBeTruthy();
  });

  it('is denied without a roles code, sends no request and has no navigation entry', async () => {
    const { backend } = await at({ me: as('order.read'), roles: null });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Team' })).toBeNull();
    expect(backend.calls.filter((c) => c.key === GET)).toHaveLength(0);
  });

  it('a backend 403 shows the access-denied state', async () => {
    await at({ roles: fail(403, 'FORBIDDEN', 'No') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });

  it('an empty list says the store has no roles', async () => {
    await at({ roles: ok([]) });
    expect(await screen.findByText('This store has no roles.', {}, { timeout: 5000 })).toBeTruthy();
  });
});
