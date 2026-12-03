// The stall operating calendar and fee ledger (TASK-031 slice 2) through the real app (backend E19-T06, E19-T07).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { ALL_STORE_PERMISSIONS, fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const DAYS = 'GET /stores/s1/local-market/operating-days';
const FEES = 'GET /stores/s1/local-market/fees';
const PUT = 'PUT /stores/s1/local-market/operating-days/2026-12-10';
const DAY = { date: '2026-12-10', opening: '06:00:00', closing: '21:00:00', feeStatus: 'SCHEDULED', version: 0 };
const PAID = { date: '2026-12-09', opening: '06:00:00', closing: '20:00:00', feeStatus: 'PAID', version: 1 };
const STALL = { storeKinds: { s1: 'market_stall' } };

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, me = meResponse(), options = STALL) {
  const view = renderApp({ path, me, storeKinds: options.storeKinds });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

describe('operating calendar', () => {
  it('lists days, saves one and removes a scheduled day after asking; a settled day has no actions', { timeout: 30000 }, async () => {
    const { backend, container } = await at('/settings/stall/calendar');
    backend.fallback(DAYS, ok([PAID, DAY]));
    expect(await screen.findByText('Fee paid', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Scheduled')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Actions for day 2026-12-09' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    backend.on(PUT, ok({ ...DAY, closing: '22:00:00' }));
    fireEvent.click(screen.getByRole('button', { name: 'Actions for day 2026-12-10' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit hours' }));
    fireEvent.change(screen.getByLabelText(/^Closes at/), { target: { value: '22:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save day' }));
    expect(await toast('2026-12-10 saved')).toBeTruthy();
    expect(backend.last(PUT).body).toEqual({ opening: '06:00', closing: '22:00' });
    backend.on('DELETE /stores/s1/local-market/operating-days/2026-12-10', ok(null));
    fireEvent.click(screen.getByRole('button', { name: 'Actions for day 2026-12-10' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove' }));
    expect(backend.calls.filter((c) => c.method === 'DELETE')).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }));
    expect(await toast('Day removed')).toBeTruthy();
  });

  it('checks the times before sending and is view only without the manage permission', { timeout: 20000 }, async () => {
    const { backend } = await at('/settings/stall/calendar');
    backend.fallback(DAYS, ok([]));
    expect(await screen.findByText('No days scheduled', {}, { timeout: 5000 })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Date/), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText(/^Closes at/), { target: { value: '05:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save day' }));
    expect((await screen.findAllByText('The closing time must be after the opening time.')).length).toBeGreaterThan(0);
    expect(backend.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
  });

  it('says it is view only without the manage permission', { timeout: 20000 }, async () => {
    const { backend } = await at('/settings/stall/calendar', meResponse({ stores: [{ storeId: 's1', permissions: ALL_STORE_PERMISSIONS.filter((p) => p !== 'localmarket.manage') }] }));
    backend.fallback(DAYS, ok([DAY]));
    expect(await screen.findByText('View only.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save day' })).toBeNull();
  });

  it('a 404 says local market may be off, and an ordinary store sends no request', { timeout: 20000 }, async () => {
    const { backend } = await at('/settings/stall/calendar');
    backend.fallback(DAYS, fail(404, 'NOT_FOUND', 'Not found'));
    expect(await screen.findByText('Not available', {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    const other = await at('/settings/stall/calendar', meResponse(), { storeKinds: { s1: 'standard' } });
    expect(await screen.findByText('This store is not a market stall', {}, { timeout: 5000 })).toBeTruthy();
    expect(other.backend.calls.some((c) => c.url.includes('/operating-days'))).toBe(false);
  });
});

describe('stall fee ledger', () => {
  it('shows the balance and the ledger newest first', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/settings/stall/fees');
    backend.fallback(FEES, ok({
      balance: 120000, dailyFee: 20000, entriesTotal: 2, page: 0, limit: 20,
      entries: [
        { id: 'e2', entryType: 'DAILY_FEE', amount: -20000, balanceAfter: 120000, operatingDate: '2026-12-09', bankReference: null, transferredOn: null, reason: null, createdAt: '2026-12-10T01:00:00Z' },
        { id: 'e1', entryType: 'TOP_UP', amount: 140000, balanceAfter: 140000, operatingDate: null, bankReference: 'VCB123', transferredOn: '2026-12-01', reason: null, createdAt: '2026-12-01T03:00:00Z' },
      ],
    }));
    expect(await screen.findByText('Top-up', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Daily fee', { selector: 'td' })).toBeTruthy();
    expect(screen.getByText('VCB123')).toBeTruthy();
    expect(backend.last(FEES).url).toContain('page=0&limit=20');
    expect(await axeViolations(container)).toEqual([]);
  });
});
