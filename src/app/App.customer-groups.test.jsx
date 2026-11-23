// Store customer groups (TASK-010) through the real app: access (customer.groups.manage), the group list and create
// dialog, members with names from the customer list (customer.read) or by ID only, and add/remove membership with
// the customer views refreshed afterwards. Contract: backend E06-T07 (CustomerGroupController and its DTOs).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, json, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const VIP = { id: 'grp_vip', storeId: 's1', name: 'VIP', createdBy: 'i1', metadata: null, createdAt: '2026-10-01T08:00:00Z' };
const WHOLESALE = { ...VIP, id: 'grp_ws', name: 'Wholesale' };
const LAN = {
  id: 'cus_1',
  hasAccount: true,
  createdAt: '2026-09-01T08:00:00Z',
  firstName: 'Lan',
  lastName: 'Nguyen',
  companyName: 'Sen Trading',
  groups: [{ id: 'grp_vip', name: 'VIP', joinedAt: null }],
  firstOrderAt: null,
  lastOrderAt: null,
};
const HOA = { ...LAN, id: 'cus_2', firstName: 'Hoa', lastName: 'Tran', companyName: null };
const customersPage = (rows, total = rows.length) => ok({ data: rows, total, page: 0, limit: 20 });
const member = (customerId, group = VIP) => ({ membershipId: `m_${customerId}`, customerId, groupId: group.id, groupName: group.name });
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const noContent = () => new Response(null, { status: 204 });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

async function rowAction(rowLabel, action) {
  fireEvent.click(await screen.findByRole('button', { name: `Actions for ${rowLabel}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
}

describe('customer group access', () => {
  it('needs customer.groups.manage: customer.read alone is denied', async () => {
    await at('/customers/groups/grp_vip', { me: only('customer.read') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });

  it('a backend 403 on the groups shows the access-denied state on the group page', async () => {
    const { backend } = await at('/customers/groups/grp_vip', { me: only('customer.groups.manage') });
    backend.on('GET /customer-groups', fail(403, 'FORBIDDEN', 'Missing permission'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });
});

describe('group list', () => {
  it("lists the current store's groups with links, and creates a group from the dialog", async () => {
    const { backend } = await at('/customers/groups', { me: only('customer.groups.manage') });
    backend.on('GET /customer-groups', ok([VIP]), ok([VIP, WHOLESALE]));
    const link = await screen.findByRole('link', { name: 'VIP' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/customers/groups/grp_vip');
    expect(backend.last('GET /customer-groups').url).toBe('/api/customer-groups?storeId=s1');

    fireEvent.click(screen.getByRole('button', { name: 'New group' }));
    const dialog = await screen.findByRole('dialog', { name: 'New customer group' });
    const name = within(dialog).getByRole('textbox', { name: /Name/ });
    expect(document.activeElement).toBe(name);
    expect(await axeViolations(dialog)).toEqual([]);

    // Blank names stop in the browser.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create group' }));
    expect(await within(dialog).findAllByText('Enter a name for the group.')).not.toHaveLength(0);
    expect(backend.last('POST /customer-groups')).toBeUndefined();

    backend.on('POST /customer-groups', json(201, WHOLESALE));
    fireEvent.change(name, { target: { value: '  Wholesale ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create group' }));
    expect(await screen.findByRole('link', { name: 'Wholesale' })).toBeTruthy();
    expect(backend.last('POST /customer-groups').body).toEqual({ storeId: 's1', name: 'Wholesale' });
    expect(screen.queryByRole('dialog', { name: 'New customer group' })).toBeNull();
  });

  it('a name already in use (409) is shown on the name field and the dialog stays open', async () => {
    const { backend } = await at('/customers/groups', { me: only('customer.groups.manage') });
    backend.fallback('GET /customer-groups', ok([VIP]));
    await screen.findByRole('link', { name: 'VIP' }, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'New group' }));
    const dialog = await screen.findByRole('dialog', { name: 'New customer group' });
    backend.on('POST /customer-groups', fail(409, 'CONFLICT', 'An active customer group in this store already uses this name'));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Name/ }), { target: { value: 'VIP' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create group' }));
    expect(await within(dialog).findAllByText(/already uses this name/)).not.toHaveLength(0);
    expect(within(dialog).getByRole('textbox', { name: /Name/ }).getAttribute('aria-invalid')).toBe('true');
  });

  it('shows an empty state when the store has no groups', async () => {
    const { backend } = await at('/customers/groups', { me: only('customer.groups.manage') });
    backend.on('GET /customer-groups', ok([]));
    expect(await screen.findByRole('heading', { name: 'No customer groups yet' }, { timeout: 5000 })).toBeTruthy();
  });
});

describe('group members', () => {
  it('with customer.read, members come from the customer list filtered by the group, with names and links', async () => {
    const { backend } = await at('/customers/groups/grp_vip', { me: only('customer.groups.manage', 'customer.read') });
    backend.fallback('GET /customer-groups', ok([VIP]));
    backend.fallback('GET /stores/s1/customers', customersPage([LAN, HOA], 2));
    const link = await screen.findByRole('link', { name: 'Lan Nguyen' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/customers/cus_1');
    expect(screen.getByRole('heading', { level: 1, name: 'VIP' })).toBeTruthy();
    const query = new URL(backend.last('GET /stores/s1/customers').url, 'http://x').searchParams;
    expect(query.get('groupId')).toBe('grp_vip');
    expect(backend.last('GET /customer-groups/grp_vip/customers')).toBeUndefined();
  });

  it('without customer.read, members are the member IDs, with a notice and no customer links', async () => {
    const { backend } = await at('/customers/groups/grp_vip', { me: only('customer.groups.manage') });
    backend.fallback('GET /customer-groups', ok([VIP]));
    backend.fallback('GET /customer-groups/grp_vip/customers', ok([member('cus_1'), member('cus_2')]));
    expect(await screen.findByText('cus_1', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('cus_2')).toBeTruthy();
    expect(screen.getByText('Members are shown by customer ID.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'cus_1' })).toBeNull();
    expect(backend.last('GET /stores/s1/customers')).toBeUndefined();
  });

  it("a group that is not one of the store's active groups is explained", async () => {
    const { backend } = await at('/customers/groups/grp_other', { me: only('customer.groups.manage', 'customer.read') });
    backend.on('GET /customer-groups', ok([VIP]));
    expect(await screen.findByRole('heading', { name: 'Group not found' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to customer groups' }).getAttribute('href')).toBe('/customers/groups');
  });

  it('adds a customer picked from the search, then refreshes the members', async () => {
    const { backend } = await at('/customers/groups/grp_vip', { me: only('customer.groups.manage', 'customer.read') });
    backend.fallback('GET /customer-groups', ok([VIP]));
    backend.on('GET /stores/s1/customers', customersPage([LAN]));
    await screen.findByRole('link', { name: 'Lan Nguyen' }, { timeout: 5000 });

    fireEvent.click(screen.getByRole('button', { name: 'Add customer' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a customer to VIP' });
    const finder = within(dialog).getByRole('combobox', { name: 'Find a customer' });
    expect(document.activeElement).toBe(finder);
    expect(await axeViolations(dialog)).toEqual([]);

    backend.on('GET /stores/s1/customers', customersPage([HOA]));
    fireEvent.change(finder, { target: { value: 'Ho' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/customers').url).toContain('q=Ho'));
    expect(backend.last('GET /stores/s1/customers').url).not.toContain('groupId');
    fireEvent.mouseDown(await within(dialog).findByRole('option', { name: 'Hoa Tran (cus_2)' }));
    expect(within(dialog).getByRole('textbox', { name: /Customer ID/ }).value).toBe('cus_2');
    expect(within(dialog).getByText('Selected: Hoa Tran')).toBeTruthy();

    backend.on('PUT /customer-groups/grp_vip/customers/cus_2', ok(member('cus_2')));
    backend.fallback('GET /stores/s1/customers', customersPage([LAN, HOA]));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add to group' }));
    expect(await screen.findByRole('link', { name: 'Hoa Tran' })).toBeTruthy();
    expect(backend.last('PUT /customer-groups/grp_vip/customers/cus_2').body).toBeUndefined();
    expect(screen.queryByRole('dialog', { name: 'Add a customer to VIP' })).toBeNull();
  });

  it('adds by exact ID without customer.read; an unknown customer (404) is explained in the dialog', async () => {
    const { backend } = await at('/customers/groups/grp_vip', { me: only('customer.groups.manage') });
    backend.fallback('GET /customer-groups', ok([VIP]));
    backend.on('GET /customer-groups/grp_vip/customers', ok([]));
    expect(await screen.findByRole('heading', { name: 'No members yet' }, { timeout: 5000 })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Add customer' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Add a customer to VIP' });
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    const id = within(dialog).getByRole('textbox', { name: /Customer ID/ });
    expect(document.activeElement).toBe(id);

    backend.on('PUT /customer-groups/grp_vip/customers/nobody', fail(404, 'NOT_FOUND', 'Customer was not found'));
    backend.fallback('GET /customer-groups/grp_vip/customers', ok([]));
    fireEvent.change(id, { target: { value: ' nobody ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add to group' }));
    expect(await within(dialog).findByText('The customer was not added.')).toBeTruthy();
    expect(within(dialog).getByText(/No active customer has this ID/)).toBeTruthy();
  });

  it('removes a member after confirmation and refreshes the customer views', async () => {
    const { backend } = await at('/customers/groups/grp_vip', { me: only('customer.groups.manage', 'customer.read') });
    backend.fallback('GET /customer-groups', ok([VIP]));
    backend.on('GET /stores/s1/customers', customersPage([LAN, HOA]));
    await screen.findByRole('link', { name: 'Lan Nguyen' }, { timeout: 5000 });

    await rowAction('customer Lan Nguyen', 'Remove from group');
    const confirm = await screen.findByRole('dialog', { name: 'Remove Lan Nguyen from VIP?' });
    backend.on('DELETE /customer-groups/grp_vip/customers/cus_1', noContent);
    backend.fallback('GET /stores/s1/customers', customersPage([HOA]));
    fireEvent.click(within(confirm).getByRole('button', { name: 'Remove from group' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Lan Nguyen' })).toBeNull());
    expect(screen.getByRole('link', { name: 'Hoa Tran' })).toBeTruthy();
    expect(backend.last('DELETE /customer-groups/grp_vip/customers/cus_1')).toBeTruthy();
  });
});
