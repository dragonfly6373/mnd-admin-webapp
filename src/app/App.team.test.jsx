// The store Team, read slice (TASK-047 slice 1) through the real app: access (store.roles.manage or store.roles.grant),
// the roles with their permission codes, the members grouped from `holderUserIds` (E02-T37), no request without a code, 403.
// Contract: backend ADR-028 (StoreRoleController `GET /iam/stores/{storeId}/roles`, StoreRoleService#listRoles).
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ROLES = [
  { id: 'r1', storeId: 's1', code: 'owner', name: 'Owner', description: 'Full access', permissions: ['order.manage', 'order.read', 'store.roles.manage'], holderUserIds: ['u2', 'u1'] },
  { id: 'r2', storeId: 's1', code: 'packer', name: 'Packer', description: null, permissions: ['fulfillment.warehouse'], holderUserIds: ['u1', 'u3'] },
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

describe('store team (roles and members, read only)', () => {
  it('lists the roles with their permission codes and the members by user id', async () => {
    const { backend, container } = await at();
    const table = await screen.findByRole('table', { name: 'Store roles' }, { timeout: 5000 });
    expect(await within(table).findByRole('rowheader', { name: 'Owner' })).toBeTruthy();
    expect(within(table).getByText('3 permissions')).toBeTruthy();
    expect(within(table).getByText('1 permission')).toBeTruthy();
    expect(within(table).getByText('fulfillment.warehouse')).toBeTruthy();
    const members = await screen.findByRole('table', { name: 'Store members' });
    expect(within(members).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['u1', 'u2', 'u3']);
    const row = (id) => within(members).getAllByRole('row').find((r) => within(r).queryByText(id));
    expect(within(row('u1')).getByText('Owner, Packer')).toBeTruthy();
    expect(within(row('u3')).getByText('Packer')).toBeTruthy();
    expect(screen.queryByText(/@/)).toBeNull(); // user ids only: no email or name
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

  it('roles without holders say there are no members; an older answer without the field says so', async () => {
    await at({ roles: ok([{ ...ROLES[0], holderUserIds: [] }]) });
    expect(await screen.findByText('Nobody holds a role in this store yet.', {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    await at({ roles: ok([{ ...ROLES[0], holderUserIds: undefined }]) });
    expect(await screen.findByText('Members are not shown.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'Store members' })).toBeNull();
  });

  it('an empty list says the store has no roles', async () => {
    await at({ roles: ok([]) });
    expect(await screen.findByText('This store has no roles.', {}, { timeout: 5000 })).toBeTruthy();
  });
});
