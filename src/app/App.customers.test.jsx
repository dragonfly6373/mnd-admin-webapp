// Staff customer reads (TASK-010) through the real app: route access (customer.read), list filters in the request and
// the URL, the detail under the store's field policy with masked or full contact data, and the links to the
// customer's orders. Contract: backend E06-T12 (CustomerStaffController, StaffCustomer* DTOs).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ROW = {
  id: 'cus_1',
  hasAccount: true,
  createdAt: '2026-10-01T08:00:00Z',
  firstName: 'Lan',
  lastName: 'Nguyen',
  companyName: 'Sen Trading',
  groups: [{ id: 'grp_vip', name: 'VIP', joinedAt: null }],
  firstOrderAt: '2026-10-02T09:00:00Z',
  lastOrderAt: '2026-11-19T10:00:00Z',
};
const GROUP_ONLY = { ...ROW, id: 'cus_2', hasAccount: false, firstName: null, lastName: null, companyName: 'Hoa Co', groups: [], firstOrderAt: null, lastOrderAt: null };
const POLICY = { storeId: 's1', email: true, phone: true, addresses: true, addressPhone: true, riskScore: false, updatedAt: '2026-11-21T00:00:00Z' };
const DETAIL = {
  ...ROW,
  groups: [{ id: 'grp_vip', name: 'VIP', joinedAt: '2026-10-05T00:00:00Z' }],
  email: 'l***@example.test',
  phone: '*******789',
  addresses: [
    {
      id: 'addr_1',
      addressName: 'Home',
      defaultShipping: true,
      defaultBilling: false,
      company: null,
      firstName: 'L***',
      lastName: 'N***',
      address1: '***',
      address2: null,
      city: 'Ho Chi Minh City',
      province: 'HCM',
      postalCode: '***',
      countryCode: 'vn',
      phone: '*******321',
      phoneVerifiedAt: '2026-10-03T00:00:00Z',
    },
  ],
  riskScore: null,
  riskScoreUpdatedAt: null,
  contactMasked: true,
  policy: POLICY,
};
const customersPage = (rows = [ROW], total = rows.length, page = 0) => ok({ data: rows, total, page, limit: 20 });
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, { me = meResponse(), phones = ok([]) } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.on('GET /stores/s1/customers/cus_1/contact-phones', phones);
  await pasteIdToken();
  return view;
}

describe('customer access', () => {
  it('needs customer.read in the current store: without it the list is left out of the navigation and denied', async () => {
    await at('/customers', { me: only('order.read') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', { name: 'Customers' })).toBeNull();
  });

  it('a backend 403 on the detail shows the access-denied state; a 404 explains it', async () => {
    const { backend, router } = await at('/customers/cus_1', { me: only('customer.read') });
    backend.on('GET /stores/s1/customers/cus_1', fail(403, 'FORBIDDEN', 'Missing permission'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();

    backend.on('GET /stores/s1/customers/cus_9', fail(404, 'NOT_FOUND', 'Customer not found'));
    await router.navigate('/customers/cus_9');
    expect(await screen.findByRole('heading', { name: 'Customer not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to customers' }).getAttribute('href')).toBe('/customers');
  });
});

describe('customer list', () => {
  it('shows names, account and groups; filters reach the request and the URL; the page comes from the body', async () => {
    const { backend, router } = await at('/customers', { me: only('customer.read') });
    backend.fallback('GET /stores/s1/customers', customersPage([ROW, GROUP_ONLY], 45));
    const link = await screen.findByRole('link', { name: 'Lan Nguyen' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/customers/cus_1');
    const row = link.closest('tr');
    expect(within(row).getByText('Sen Trading')).toBeTruthy();
    expect(within(row).getByText('Account')).toBeTruthy();
    expect(within(row).getByText('VIP')).toBeTruthy();
    // A customer without a name is labelled by the company, shown once.
    const guest = screen.getByRole('link', { name: 'Hoa Co' }).closest('tr');
    expect(within(guest).getByText('Guest')).toBeTruthy();
    expect(within(guest).getAllByText('Hoa Co')).toHaveLength(1);
    expect(backend.last('GET /stores/s1/customers').url).toBe('/api/stores/s1/customers?page=0&limit=20');
    expect(screen.getByRole('navigation', { name: 'Customer pages' })).toBeTruthy(); // total 45 > one page
    // Without customer.contact.read the search does not offer email.
    expect(screen.getByRole('searchbox', { name: 'Find a customer' }).getAttribute('placeholder')).toBe('Name, company or ID');

    fireEvent.change(screen.getByRole('combobox', { name: 'Relation' }), { target: { value: 'order' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Account' }), { target: { value: 'false' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/customers').url).toContain('createdFrom='));
    const query = new URL(backend.last('GET /stores/s1/customers').url, 'http://x').searchParams;
    expect(query.get('relation')).toBe('order');
    expect(query.get('hasAccount')).toBe('false');
    expect(query.get('createdFrom')).toBe(new Date(2026, 10, 1).toISOString());
    expect(router.state.location.search).toBe('?relation=order&hasAccount=false&from=2026-11-01');
  });

  it('a one-letter search stays in the URL but is not sent; two letters are', async () => {
    const { backend, router } = await at('/customers', { me: only('customer.read', 'customer.contact.read') });
    backend.fallback('GET /stores/s1/customers', customersPage());
    await screen.findByRole('link', { name: 'Lan Nguyen' }, { timeout: 5000 });
    const search = screen.getByRole('searchbox', { name: 'Find a customer' });
    expect(search.getAttribute('placeholder')).toBe('Name, company, ID or email');

    fireEvent.change(search, { target: { value: ' L ' } });
    await waitFor(() => expect(router.state.location.search).toBe('?q=L'));
    await waitFor(() => expect(search.value).toBe('L')); // the trimmed text is back in the field
    expect(backend.last('GET /stores/s1/customers').url).not.toContain('q=');

    fireEvent.change(search, { target: { value: 'La' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/customers').url).toContain('q=La&'));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it("a group link filters by group; a group that is not the store's is explained", async () => {
    const { backend } = await at('/customers?groupId=grp_x', { me: only('customer.read') });
    backend.on('GET /stores/s1/customers', fail(404, 'NOT_FOUND', 'Customer group not found'));
    expect(await screen.findByRole('heading', { name: 'Group not found' }, { timeout: 5000 })).toBeTruthy();
    expect(backend.last('GET /stores/s1/customers').url).toContain('groupId=grp_x');

    backend.fallback('GET /stores/s1/customers', customersPage([]));
    fireEvent.click(screen.getByRole('button', { name: 'Show all customers' }));
    expect(await screen.findByRole('heading', { name: 'No customers yet' })).toBeTruthy();
  });
});

describe('customer detail', () => {
  it('shows the base fields, groups, order link and masked contact data; nothing on the page can change it', async () => {
    const { backend } = await at('/customers/cus_1', { me: only('customer.read', 'order.read') });
    backend.on('GET /stores/s1/customers/cus_1', ok(DETAIL));
    expect(await screen.findByRole('heading', { level: 1, name: 'Lan Nguyen' }, { timeout: 5000 })).toBeTruthy();
    expect(document.title).toBe('Lan Nguyen · MND Admin');

    const store = screen.getByRole('region', { name: 'In this store' });
    expect(within(store).getByRole('link', { name: 'VIP' }).getAttribute('href')).toBe('/customers?groupId=grp_vip');
    expect(within(store).getByRole('link', { name: "See this customer's orders" }).getAttribute('href')).toBe('/orders?customerId=cus_1');
    expect(screen.getByRole('link', { name: 'View orders' }).getAttribute('href')).toBe('/orders?customerId=cus_1');

    const contact = screen.getByRole('region', { name: 'Contact' });
    expect(within(contact).getByText('Contact details are masked.')).toBeTruthy();
    expect(within(contact).getByText('l***@example.test')).toBeTruthy();
    expect(within(contact).getByText('*******789')).toBeTruthy();
    expect(within(contact).getByText('L*** N***')).toBeTruthy();
    expect(within(contact).getByText('Default shipping')).toBeTruthy();
    expect(within(contact).getByText(/\*\*\*\*\*\*\*321/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Risk' })).toBeNull();
    const policyLink = screen.getByRole('link', { name: 'customer field policy' });
    expect(policyLink.getAttribute('href')).toBe('/settings/customer-fields');
    expect(policyLink.closest('p').textContent).toBe('Not shown in this store (customer field policy): Risk score.');

    const main = screen.getByRole('main');
    expect(within(main).queryAllByRole('button')).toEqual([]); // read only: no customer writes exist yet
    expect(await axeViolations(main)).toEqual([]);
  });

  it('full contact data says views are audited; a base-only policy shows no contact; no orders link without order.read', async () => {
    const { backend, router } = await at('/customers/cus_1', { me: only('customer.read', 'customer.contact.read') });
    backend.on('GET /stores/s1/customers/cus_1', ok({ ...DETAIL, email: 'lan@example.test', contactMasked: false, riskScore: 12.5, policy: { ...POLICY, riskScore: true } }));
    expect(await screen.findByText('Full contact details.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('lan@example.test')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Risk' })).getByText('12.5')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'View orders' })).toBeNull();
    expect(screen.getByText('Seeing the orders needs the order read permission in this store.')).toBeTruthy();

    const base = { storeId: 's1', email: false, phone: false, addresses: false, addressPhone: false, riskScore: false, updatedAt: null };
    backend.on('GET /stores/s1/customers/cus_2', ok({ ...GROUP_ONLY, email: null, phone: null, addresses: null, riskScore: null, riskScoreUpdatedAt: null, contactMasked: false, policy: base }));
    await router.navigate('/customers/cus_2');
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoa Co' })).toBeTruthy();
    expect(screen.getByText(/shows no contact details/)).toBeTruthy();
    expect(screen.getByText('No orders in this store. The customer is listed through a group.')).toBeTruthy();
    expect(screen.queryByText('Full contact details.')).toBeNull();
  });

  it("an order links its customer ID to the customer page only with customer.read", async () => {
    const order = { id: 'ord_1', displayId: 7, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'unreconciled', currencyCode: 'vnd', total: 0, itemCount: 0, salesChannelId: null, customerId: 'cus_1', createdAt: '2026-11-19T10:00:00Z', canceledAt: null, storeId: 's1', regionId: null, locale: null, version: 1, contactMasked: true, email: null, shippingAddress: null, billingAddress: null, totals: null, items: [], shippingMethods: [], promotionIds: [], fulfillments: [] };
    const { backend } = await at('/orders/ord_1', { me: only('order.read', 'customer.read') });
    backend.fallback('GET /stores/s1/sales-channels', ok([]));
    backend.on('GET /stores/s1/orders/ord_1', ok(order));
    const link = await screen.findByRole('link', { name: 'cus_1' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/customers/cus_1');
  });
});

describe('customer contact phones (TASK-042)', () => {
  const PHONES = 'GET /stores/s1/customers/cus_1/contact-phones';
  const phone = (overrides = {}) => ({ id: 'cp1', customerId: 'cus_1', contactType: 'EMERGENCY', name: 'Minh', relationship: 'Brother', phone: '+84 *** *** 123', primary: true, unverified: false, phoneVerificationId: 'v1', phoneVerifiedAt: '2026-10-03T00:00:00Z', ...overrides });
  const card = () => screen.getByRole('region', { name: 'Contact phones' });
  async function detailWith(answer, me = only('customer.read')) {
    const { backend } = await at('/customers/cus_1', { me, phones: answer });
    backend.on('GET /stores/s1/customers/cus_1', ok(DETAIL));
    await screen.findByRole('heading', { level: 1, name: 'Lan Nguyen' }, { timeout: 5000 });
    return backend;
  }

  it('shows each phone exactly as masked by the backend, grouped by type, with primary and unverified badges', async () => {
    await detailWith(ok([
      phone(),
      phone({ id: 'cp2', name: 'Hoa', relationship: null, phone: '+84 *** *** 456', primary: false, unverified: true, phoneVerificationId: null, phoneVerifiedAt: null }),
      phone({ id: 'cp3', contactType: 'NOTIFICATION', name: 'Lan', phone: '*** *** 789', primary: true }),
    ]));
    await within(card()).findByText('+84 *** *** 123');
    expect(within(card()).getByRole('heading', { name: 'Emergency contact' })).toBeTruthy();
    expect(within(card()).getByRole('heading', { name: 'Important notifications' })).toBeTruthy();
    expect(within(card()).getByText('+84 *** *** 456')).toBeTruthy();
    expect(within(card()).getByText('*** *** 789')).toBeTruthy();
    expect(within(card()).getAllByText('Primary')).toHaveLength(2);
    expect(within(card()).getAllByText('Unverified')).toHaveLength(1);
    expect(within(card()).getByText(/always masked for staff/)).toBeTruthy();
    expect(within(card()).queryAllByRole('button')).toEqual([]); // read only
    expect(await axeViolations(card())).toEqual([]);
  });

  it('keeps showing the masked value even with customer.contact.read (the backend never unmasks)', async () => {
    await detailWith(ok([phone()]), only('customer.read', 'customer.contact.read'));
    expect(await within(card()).findByText('+84 *** *** 123')).toBeTruthy();
  });

  it('says so when the customer has none', async () => {
    await detailWith(ok([]));
    expect(await within(card()).findByText('The customer has saved no emergency or notification phone.')).toBeTruthy();
  });

  it('a 403 or a 404 is a neutral "not available" state, and the rest of the page stays', async () => {
    const backend = await detailWith(fail(404, 'NOT_FOUND', 'Customer was not found'));
    expect(await within(card()).findByText('Contact phones are not available for this customer in this store.')).toBeTruthy();
    expect(within(card()).queryByRole('alert')).toBeNull();
    expect(screen.getByRole('region', { name: 'Customer' })).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === PHONES)).toHaveLength(1); // no retry of a definite answer
    cleanup();
    await detailWith(fail(403, 'FORBIDDEN', 'No'));
    expect(await within(card()).findByText('Contact phones are not available for this customer in this store.')).toBeTruthy();
  });

  it('a server failure is a retryable error inside the card only', async () => {
    await detailWith(fail(500, 'SERVER_ERROR', 'Boom'));
    expect(await within(card()).findByRole('button', { name: /Try again|Retry/ }, { timeout: 12000 })).toBeTruthy();
  }, 20000);
});
