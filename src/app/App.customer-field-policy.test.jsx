// The customer field policy (TASK-010) through the real app: access (customer.read in the store or the platform code),
// the read-only view, the platform editor with the addressPhone-needs-addresses rule, step-up on save, the 400 for that
// rule, and the customer views refreshed after a save. Contract: backend E06-T12 OD6 (CustomerFieldPolicyController,
// CustomerFieldPolicyService, CustomerFieldPolicyView, CustomerFieldPolicyRequest).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, LATER, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const PATH = '/settings/customer-fields';
const SAVED = { storeId: 's1', email: true, phone: false, addresses: false, addressPhone: false, riskScore: false, updatedAt: '2026-11-21T00:00:00Z' };
const NEVER_SAVED = { storeId: 's1', email: false, phone: false, addresses: false, addressPhone: false, riskScore: false, updatedAt: null };
const ADMIN = 'platform.customer.field_policy.manage';
const as = ({ permissions = ['customer.read'], platform = [] } = {}) =>
  meResponse({ stores: [{ storeId: 's1', permissions }], platformPermissions: platform });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, { me, policy = SAVED } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  if (policy) view.backend.fallback('GET /stores/s1/customer-field-policy', ok(policy));
  await pasteIdToken();
  return view;
}

const form = () => screen.findByRole('form', { name: 'Customer field policy' }, { timeout: 5000 });
const flag = (name) => screen.getByRole('switch', { name });
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const policyReads = (backend) => backend.calls.filter((c) => c.key === 'GET /stores/s1/customer-field-policy').length;

async function verifyWithTotp(backend, then) {
  expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: LATER }));
  backend.on('PUT /stores/s1/customer-field-policy', then);
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
}

describe('customer field policy access', () => {
  it('is denied without customer.read or the platform code, and is not in the navigation', async () => {
    await at(PATH, { me: as({ permissions: ['order.read'] }), policy: null });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Customer fields' })).toBeNull();
  });

  it('customer.read sees the policy read-only, with no save button', async () => {
    const { backend } = await at(PATH, { me: as() });
    await form();
    expect(screen.getAllByRole('link', { name: 'Customer fields' })).not.toHaveLength(0);
    expect(screen.getByText(/View only/)).toBeTruthy();
    expect(flag('Email').checked).toBe(true);
    expect(flag('Phone').checked).toBe(false);
    expect(flag('Email').matches(':disabled')).toBe(true); // through the disabled fieldset
    expect(screen.getByText(/Policy last changed/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save policy' })).toBeNull();
    expect(backend.last('GET /stores/s1/customer-field-policy').url).toBe('/api/stores/s1/customer-field-policy');
    expect(await axeViolations(document.body)).toEqual([]);
  });

  it('a backend 403 shows the access-denied state', async () => {
    const { backend } = await at(PATH, { me: as(), policy: null });
    backend.on('GET /stores/s1/customer-field-policy', fail(403, 'FORBIDDEN', 'Missing permission'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });
});

describe('customer field policy editor (platform administrators)', () => {
  it('opens for the platform code without customer.read, and says when no policy was saved', async () => {
    await at(PATH, { me: as({ permissions: ['order.read'], platform: [ADMIN] }), policy: NEVER_SAVED });
    await form();
    expect(screen.getByText(/No policy has been saved for this store yet/)).toBeTruthy();
    expect(flag('Email').disabled).toBe(false);
    expect(screen.getByRole('button', { name: 'Save policy' }).disabled).toBe(true); // nothing changed yet
  });

  it('keeps address phones off without addresses', async () => {
    await at(PATH, { me: as({ platform: [ADMIN] }) });
    await form();
    expect(flag('Address phones').disabled).toBe(true);
    fireEvent.click(flag('Addresses'));
    expect(flag('Address phones').disabled).toBe(false);
    fireEvent.click(flag('Address phones'));
    expect(flag('Address phones').checked).toBe(true);
    fireEvent.click(flag('Addresses'));
    expect(flag('Address phones').checked).toBe(false);
    expect(flag('Address phones').disabled).toBe(true);
  });

  it('saves all five flags after step-up, then refreshes the customer views', async () => {
    const { backend } = await at(PATH, { me: as({ platform: [ADMIN] }) });
    await form();
    fireEvent.click(flag('Addresses'));
    fireEvent.click(flag('Address phones'));
    fireEvent.click(flag('Email'));
    const reads = policyReads(backend);

    backend.on('PUT /stores/s1/customer-field-policy', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
    const saved = { ...SAVED, email: false, addresses: true, addressPhone: true, updatedAt: '2026-11-23T01:00:00Z' };
    backend.fallback('GET /stores/s1/customer-field-policy', ok(saved));
    await verifyWithTotp(backend, ok(saved));

    expect(await toast('Customer field policy saved')).toBeTruthy();
    const put = backend.last('PUT /stores/s1/customer-field-policy');
    expect(put.body).toEqual({ email: false, phone: false, addresses: true, addressPhone: true, riskScore: false });
    expect(put.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(screen.getByRole('button', { name: 'Save policy' }).disabled).toBe(true);
    // customerKeys.all was invalidated: the policy on screen is read again.
    await waitFor(() => expect(policyReads(backend)).toBeGreaterThan(reads));
  });

  it("shows the backend's addressPhone rule next to the switch and in the summary", async () => {
    const { backend } = await at(PATH, { me: as({ platform: [ADMIN] }) });
    await form();
    fireEvent.click(flag('Risk score'));
    backend.on('PUT /stores/s1/customer-field-policy', fail(400, 'VALIDATION_ERROR', 'addressPhone: requires addresses'));
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
    const summary = await screen.findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('Address phones: requires addresses');
    expect(flag('Address phones').getAttribute('aria-invalid')).toBe('true');
  });

  it('cancelling verification keeps the changes', async () => {
    const { backend } = await at(PATH, { me: as({ platform: [ADMIN] }) });
    await form();
    fireEvent.click(flag('Risk score'));
    backend.on('PUT /stores/s1/customer-field-policy', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
    expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await toast('Not saved')).toBeTruthy();
    expect(flag('Risk score').checked).toBe(true);
  });

  it('a 403 that is not step-up shows access denied; discard returns to the saved policy', async () => {
    const { backend } = await at(PATH, { me: as({ platform: [ADMIN] }) });
    await form();
    fireEvent.click(flag('Phone'));
    backend.on('PUT /stores/s1/customer-field-policy', fail(403, 'FORBIDDEN', 'Access is denied'));
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
    expect(await screen.findByText(/Access denied/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(flag('Phone').checked).toBe(false);
    expect(screen.queryByText(/Access denied/)).toBeNull();
  });
});
