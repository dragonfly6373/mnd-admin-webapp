// Local market administration (TASK-022) through the real app: the platform stall review queue, its actions,
// the store's stall profile, guards and query refreshes.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { ALL_STORE_PERMISSIONS, fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const STALL = {
  id: 'st1',
  clusterId: 'clu_1',
  applicantAuthIdentityId: 'auth_applicant',
  displayName: 'Bún riêu Cô Ba',
  buildingBlock: 'Block A2',
  unitLabel: 'Unit 04.12',
  offersSelfDelivery: true,
  offersPickup: false,
  defaultOpening: '06:00:00',
  defaultClosing: '21:00:00',
  verificationStatus: 'PENDING',
  reviewReason: null,
  reviewedAt: null,
  storeId: null,
  stockLocationId: null,
  version: 1,
  createdAt: '2026-11-23T08:00:00Z',
  updatedAt: '2026-11-23T08:00:00Z',
};
const VERIFIED = { ...STALL, id: 'st2', displayName: 'Cơm tấm 7', verificationStatus: 'VERIFIED', storeId: 'store_st2', stockLocationId: 'sloc_2', reviewedAt: '2026-11-24T01:00:00Z', version: 2 };
const QUEUE = 'GET /system/local-market/stall-applications';

const platformAdmin = () => meResponse({ stores: [], platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });
const MANAGER_WITHOUT_MANAGE = ALL_STORE_PERMISSIONS.filter((code) => code !== 'localmarket.manage');

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** `storeKinds` sets the summary `kind` per store; `setup(backend)` queues answers before sign-in. */
async function signedInAt(path, me, { storeKinds, setup } = {}) {
  const view = renderApp({ path, me, storeKinds });
  setup?.(view.backend);
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

const gets = (backend, key) => backend.calls.filter((c) => c.key === key);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const openRowAction = async (rowLabel, action) => {
  fireEvent.click(await screen.findByRole('button', { name: `Actions for ${rowLabel}` }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
};

describe('stall review queue', () => {
  it('lists pending applications oldest first; the status filter reaches the request and the URL', async () => {
    const { backend, router, container } = await signedInAt('/system/local-market/stalls', platformAdmin());
    backend.on(QUEUE, paged([STALL]), paged([VERIFIED]));
    const row = (await screen.findByRole('rowheader', { name: /Bún riêu Cô Ba/ }, { timeout: 5000 })).closest('tr');
    expect(within(row).getByText('Block A2 · Unit 04.12')).toBeTruthy();
    expect(within(row).getByText('Pending review')).toBeTruthy();
    expect(within(row).getByText('auth_applicant')).toBeTruthy();
    expect(gets(backend, QUEUE)[0].url).toBe('/api/system/local-market/stall-applications?status=PENDING&page=0&limit=20');
    expect(screen.getByRole('link', { name: 'Market stalls' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'VERIFIED' } });
    expect(await screen.findByRole('rowheader', { name: /Cơm tấm 7/ })).toBeTruthy();
    expect(gets(backend, QUEUE)[1].url).toContain('status=VERIFIED');
    expect(router.state.location.search).toContain('status=VERIFIED');
    expect(screen.getByText('store_st2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Actions for stall Cơm tấm 7' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Suspend', 'Record fee top-up', 'Adjust fee balance', 'Set daily fee']);
  });

  it('approve: checks the input first, then posts it, confirms and refreshes the queue', async () => {
    const { backend, container } = await signedInAt('/system/local-market/stalls', platformAdmin());
    backend.on(QUEUE, paged([STALL]), paged([]));
    backend.on('POST /system/local-market/stalls/st1/approve', ok({ ...STALL, verificationStatus: 'VERIFIED', storeId: 'store_new', stockLocationId: 'sloc_1' }));
    await openRowAction('stall Bún riêu Cô Ba', 'Approve');
    const dialog = await screen.findByRole('dialog', { name: 'Approve this stall?' });
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(within(dialog).getByLabelText(/Last four characters/), { target: { value: '12-' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve stall' }));
    expect(await within(dialog).findByText('Enter exactly four letters or digits.')).toBeTruthy();
    expect(within(dialog).getByText('Enter the stall’s stock location ID.')).toBeTruthy();
    expect(backend.last('POST /system/local-market/stalls/st1/approve')).toBeUndefined();

    fireEvent.change(within(dialog).getByLabelText(/Last four characters/), { target: { value: 'A1B2' } });
    fireEvent.change(within(dialog).getByLabelText(/Stock location ID/), { target: { value: ' sloc_1 ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve stall' }));
    expect(await toast('Stall approved')).toBeTruthy();
    expect(backend.last('POST /system/local-market/stalls/st1/approve').body).toEqual({ documentLast4: 'A1B2', stockLocationId: 'sloc_1' });
    await waitFor(() => expect(gets(backend, QUEUE)).toHaveLength(2));
    expect(await screen.findByText('No applications waiting')).toBeTruthy();
  });

  it('approve with no answer: locks the inputs and sends the same body again', async () => {
    const { backend } = await signedInAt('/system/local-market/stalls', platformAdmin());
    backend.on(QUEUE, paged([STALL]), paged([]));
    backend.on(
      'POST /system/local-market/stalls/st1/approve',
      () => Promise.reject(new TypeError('Failed to fetch')),
      ok({ ...STALL, verificationStatus: 'VERIFIED', storeId: 'store_new' }),
    );
    await openRowAction('stall Bún riêu Cô Ba', 'Approve');
    const dialog = await screen.findByRole('dialog', { name: 'Approve this stall?' });
    fireEvent.change(within(dialog).getByLabelText(/Last four characters/), { target: { value: 'A1B2' } });
    fireEvent.change(within(dialog).getByLabelText(/Stock location ID/), { target: { value: 'sloc_1' } });
    fireEvent.change(within(dialog).getByLabelText(/Daily fee override/), { target: { value: '15000' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve stall' }));
    expect(await within(dialog).findByText('No answer from the server.')).toBeTruthy();
    expect(within(dialog).getByLabelText(/Stock location ID/).readOnly).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(await toast('Stall approved')).toBeTruthy();
    const posts = backend.calls.filter((c) => c.key === 'POST /system/local-market/stalls/st1/approve');
    expect(posts.map((c) => c.body)).toEqual([
      { documentLast4: 'A1B2', stockLocationId: 'sloc_1', dailyFeeOverride: '15000' },
      { documentLast4: 'A1B2', stockLocationId: 'sloc_1', dailyFeeOverride: '15000' },
    ]);
  });

  it('reject needs a reason; a 409 closes the dialog, explains it and refreshes the queue', async () => {
    const { backend } = await signedInAt('/system/local-market/stalls', platformAdmin());
    backend.on(QUEUE, paged([STALL]), paged([]));
    backend.on('POST /system/local-market/stalls/st1/reject', fail(409, 'CONFLICT', 'The stall is VERIFIED; this change needs PENDING'));
    await openRowAction('stall Bún riêu Cô Ba', 'Reject');
    const dialog = await screen.findByRole('dialog', { name: 'Reject this application?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject application' }));
    expect(await within(dialog).findByText('Enter a reason. The applicant sees it.')).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: '  Photo unreadable ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject application' }));
    expect(await toast('Stall not updated')).toBeTruthy();
    expect(backend.last('POST /system/local-market/stalls/st1/reject').body).toEqual({ reason: 'Photo unreadable' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(gets(backend, QUEUE)).toHaveLength(2));
  });

  it('reinstate a suspended stall after confirming', async () => {
    const suspended = { ...VERIFIED, verificationStatus: 'SUSPENDED', reviewReason: 'Complaints' };
    const { backend } = await signedInAt('/system/local-market/stalls?status=SUSPENDED', platformAdmin());
    backend.on(QUEUE, paged([suspended]), paged([]));
    backend.on('POST /system/local-market/stalls/st2/reinstate', ok({ ...suspended, verificationStatus: 'VERIFIED' }));
    expect(await screen.findByText('Complaints', {}, { timeout: 5000 })).toBeTruthy();
    await openRowAction('stall Cơm tấm 7', 'Reinstate');
    const dialog = await screen.findByRole('dialog', { name: 'Reinstate this stall?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reinstate stall' }));
    expect(await toast('Stall reinstated')).toBeTruthy();
    expect(backend.last('POST /system/local-market/stalls/st2/reinstate').body).toBeUndefined();
  });

  it('a 404 from the queue says local market may be off', async () => {
    const { backend } = await signedInAt('/system/local-market/stalls', platformAdmin());
    backend.on(QUEUE, fail(404, 'NOT_FOUND', 'Not found'));
    expect(await screen.findByText('Local market is not available', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('without the platform code (or without MFA): access denied and no navigation entry', async () => {
    await signedInAt('/system/local-market/stalls', meResponse());
    expect(await screen.findByRole('heading', { name: /access/i }, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Market stalls' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Market clusters' })).toBeNull();
  });
});

describe('stall profile', () => {
  const PROFILE = 'GET /stores/s1/local-market/stall';
  const PATCH = 'PATCH /stores/s1/local-market/stall';
  const STALL = { storeKinds: { s1: 'market_stall' } };

  it('shows verification facts and saves only the changed fields', async () => {
    const { backend, container } = await signedInAt('/settings/stall', meResponse(), STALL);
    backend.on(PROFILE, ok(VERIFIED));
    backend.on(PATCH, ok({ ...VERIFIED, unitLabel: null, offersPickup: true, version: 3 }));
    const unit = await screen.findByLabelText('Unit', {}, { timeout: 5000 });
    expect(screen.getByText('sloc_2')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Payee account' }).getAttribute('href')).toBe('/settings/stall/payee'); // TASK-048: payment.manage
    expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(true);
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(unit, { target: { value: '' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Pickup at the stall' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Stall profile saved')).toBeTruthy();
    expect(backend.last(PATCH).body).toEqual({ unitLabel: '', offersPickup: true });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(true));
  });

  it('checks the shape before sending', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse(), STALL);
    backend.on(PROFILE, ok(VERIFIED));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Self delivery' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText(/Closes at/), { target: { value: '05:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText('Offer self delivery, pickup, or both.')).not.toHaveLength(0);
    expect(screen.getAllByText('Closing must be after opening.')).not.toHaveLength(0);
    expect(backend.last(PATCH)).toBeUndefined();
  });

  it('sets the flat self delivery fee, only while self delivery is offered (ADR-093)', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse(), STALL);
    backend.on(PROFILE, ok({ ...VERIFIED, selfDeliveryFee: 10000 }));
    backend.on(PATCH, ok({ ...VERIFIED, selfDeliveryFee: 0, version: 3 }));
    const fee = await screen.findByLabelText('Self delivery fee (VND)', {}, { timeout: 5000 });
    expect(fee.value).toBe('10000');
    fireEvent.change(fee, { target: { value: '1000001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText(/from 0 to 1,000,000/)).not.toHaveLength(0);
    expect(backend.last(PATCH)).toBeUndefined();
    fireEvent.change(fee, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Stall profile saved')).toBeTruthy();
    expect(backend.last(PATCH).body).toEqual({ selfDeliveryFee: 0 });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Self delivery' }));
    expect(screen.queryByLabelText('Self delivery fee (VND)')).toBeNull();
  });

  it('shows the fee read only without localmarket.manage', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse({ stores: [{ storeId: 's1', permissions: MANAGER_WITHOUT_MANAGE }] }), STALL);
    backend.on(PROFILE, ok({ ...VERIFIED, selfDeliveryFee: 12000 }));
    const fee = await screen.findByLabelText('Self delivery fee (VND)', {}, { timeout: 5000 });
    expect(fee.value).toBe('12000');
    expect(fee.closest('fieldset').disabled).toBe(true);
  });

  it('links the payee account only to payment.manage holders (TASK-048)', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse({ stores: [{ storeId: 's1', permissions: ALL_STORE_PERMISSIONS.filter((code) => code !== 'payment.manage') }] }), STALL);
    backend.on(PROFILE, ok(VERIFIED));
    await screen.findByLabelText('Unit', {}, { timeout: 5000 });
    expect(screen.queryByRole('link', { name: 'Payee account' })).toBeNull();
  });

  it('read only without localmarket.manage', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse({ stores: [{ storeId: 's1', permissions: MANAGER_WITHOUT_MANAGE }] }), STALL);
    backend.on(PROFILE, ok(VERIFIED));
    expect(await screen.findByText('View only.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByLabelText('Unit').closest('fieldset').disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });

  // Store kind (TASK-026, backend E03-T15).
  const settingsNav = () => screen.getByRole('navigation', { name: 'Settings' });

  it('an ordinary store is told it is not a stall without a request, and the entry is not listed', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse());
    expect(await screen.findByText('This store is not a market stall', {}, { timeout: 5000 })).toBeTruthy();
    expect(gets(backend, PROFILE)).toHaveLength(0);
    expect(within(settingsNav()).queryByRole('link', { name: 'Stall profile' })).toBeNull();
    expect(within(settingsNav()).getByRole('link', { name: 'Store' })).toBeTruthy();
  });

  it('an unknown kind renders as an ordinary store', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse(), { storeKinds: { s1: 'kiosk' } });
    expect(await screen.findByText('This store is not a market stall', {}, { timeout: 5000 })).toBeTruthy();
    expect(gets(backend, PROFILE)).toHaveLength(0);
  });

  it('in a stall the entry is listed, and a 404 means local market is off', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse(), STALL);
    backend.on(PROFILE, fail(404, 'NOT_FOUND', 'Stall was not found'));
    expect(await screen.findByText('The stall profile is not available', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText(/switched off on this backend/)).toBeTruthy();
    expect(screen.queryByText('This store is not a market stall')).toBeNull();
    expect(within(settingsNav()).getByRole('link', { name: 'Stall profile' })).toBeTruthy();
  });

  it('without a readable store summary the profile is still read, and a 404 names both causes', async () => {
    const { backend } = await signedInAt('/settings/stall', meResponse(), {
      setup: (b) => b.fallback('GET /stores/s1', fail(404, 'NOT_FOUND', 'Store not found')),
    });
    backend.on(PROFILE, fail(404, 'NOT_FOUND', 'Stall was not found'));
    expect(await screen.findByText('This store is not a market stall', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText(/switched off on this backend/)).toBeTruthy();
    expect(gets(backend, PROFILE)).toHaveLength(1);
  });
});
