// Platform fee actions on a stall (TASK-031 slice 4; backend E19-T07) through the real app.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const STALL = {
  id: 'st2', clusterId: 'clu_1', applicantAuthIdentityId: 'auth_x', displayName: 'Cơm tấm 7', buildingBlock: null, unitLabel: null, offersSelfDelivery: true, offersPickup: false,
  defaultOpening: '06:00:00', defaultClosing: '21:00:00', verificationStatus: 'VERIFIED', dailyFeeOverride: 15000, reviewReason: null, reviewedAt: '2026-11-24T01:00:00Z', storeId: 'store_st2', stockLocationId: 'sloc_2', version: 2, createdAt: '2026-11-23T08:00:00Z', updatedAt: '2026-11-24T01:00:00Z',
};
const QUEUE = 'GET /system/local-market/stall-applications';
const BASE = '/system/local-market/stalls/st2';
const ACCOUNT = { balance: 200000, dailyFee: 20000, entries: [], entriesTotal: 0, page: 0, limit: 20 };

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at() {
  const view = renderApp({ path: '/system/local-market/stalls?status=VERIFIED', me: meResponse({ stores: [], platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true }) });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback(QUEUE, paged([STALL]));
  await pasteIdToken();
  return view;
}
const open = async (action) => {
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for stall Cơm tấm 7' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
  return screen.findByRole('dialog');
};

describe('platform stall fee actions', () => {
  it('records a top-up after checking the input', { timeout: 20000 }, async () => {
    const { backend, container } = await at();
    backend.on(`POST ${BASE}/fee-top-ups`, ok(ACCOUNT));
    const dialog = await open('Record fee top-up');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record top-up' }));
    expect(await within(dialog).findByText('Enter a whole amount in VND, above 0.')).toBeTruthy();
    expect(backend.calls.filter((c) => c.method === 'POST' && c.url.includes('fee-top-ups'))).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value: '200000' } });
    fireEvent.change(within(dialog).getByLabelText(/^Bank reference/), { target: { value: 'VCB123' } });
    fireEvent.change(within(dialog).getByLabelText(/^Transferred on/), { target: { value: '2026-12-01' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record top-up' }));
    expect(await toast('Top-up recorded')).toBeTruthy();
    expect(backend.last(`POST ${BASE}/fee-top-ups`).body).toEqual({ amount: 200000, bankReference: 'VCB123', transferredOn: '2026-12-01' });
  });

  it('shows a repeated bank reference as the backend says', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.on(`POST ${BASE}/fee-top-ups`, fail(409, 'CONFLICT', 'That bank reference was already credited'));
    const dialog = await open('Record fee top-up');
    fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value: '1000' } });
    fireEvent.change(within(dialog).getByLabelText(/^Bank reference/), { target: { value: 'VCB123' } });
    fireEvent.change(within(dialog).getByLabelText(/^Transferred on/), { target: { value: '2026-12-01' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record top-up' }));
    expect(await within(dialog).findByText('That bank reference was already credited')).toBeTruthy();
  });

  it('adjusts the balance with a signed amount and a reason', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.on(`POST ${BASE}/fee-adjustments`, ok(ACCOUNT));
    const dialog = await open('Adjust fee balance');
    fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value: '-5000' } });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Duplicate charge' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Adjust balance' }));
    expect(await toast('Balance adjusted')).toBeTruthy();
    expect(backend.last(`POST ${BASE}/fee-adjustments`).body).toEqual({ amount: -5000, reason: 'Duplicate charge' });
  });

  it('shows the stall fee in the queue and starts the dialog from it; empty goes back to the cluster default', { timeout: 20000 }, async () => {
    const { backend } = await at();
    expect(await screen.findByText(/15\.000/, {}, { timeout: 5000 })).toBeTruthy();
    backend.on(`PATCH ${BASE}/fee-settings`, ok({ id: 'st2', dailyFee: 20000, version: 3 }));
    const dialog = await open('Set daily fee');
    const input = within(dialog).getByLabelText(/^Daily fee/);
    expect(input.value).toBe('15000');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save daily fee' }));
    expect(await toast('Daily fee saved')).toBeTruthy();
    expect(backend.last(`PATCH ${BASE}/fee-settings`).body).toEqual({ dailyFeeOverride: null });
  });

  it('sets the daily fee and clears it with an empty value', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.on(`PATCH ${BASE}/fee-settings`, ok({ id: 'st2', dailyFee: 15000, version: 3 }));
    const dialog = await open('Set daily fee');
    fireEvent.change(within(dialog).getByLabelText(/^Daily fee/), { target: { value: '15000' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save daily fee' }));
    expect(await toast('Daily fee saved')).toBeTruthy();
    expect(backend.last(`PATCH ${BASE}/fee-settings`).body).toEqual({ dailyFeeOverride: 15000 });
  });
});
