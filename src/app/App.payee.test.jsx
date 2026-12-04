// The stall payee account (TASK-048) through the real app: access (payment.manage), the never-cached read, the bank
// picker, account number and holder name rules with the normalized name shown before saving, step-up on save, and the
// store's 400 per field. Contract: backend E07-T18 (PaymentPayeeAccountController, PayeeAccountService).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, LATER, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const PATH = '/settings/stall/payee';
const NOTICE = 'The account number and account holder name you save are shown to the buyers of your orders, in the VietQR code and the transfer instructions, so they can pay you directly. A change applies only to new orders.';
const ACCOUNT = { bankBin: '970436', bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'NGUYEN VAN A', updatedAt: '2026-11-27T00:00:00Z' };
const answer = (account) => ({ storeId: 's1', account, consentNoticeCode: 'payment.payee.shownToBuyers', consentNotice: NOTICE });
const as = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const GET = 'GET /stores/s1/payments/payee-account';
const PUT = 'PUT /stores/s1/payments/payee-account';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at({ me = as('payment.manage'), payee = answer(ACCOUNT) } = {}) {
  const view = renderApp({ path: PATH, me, storeKinds: { s1: 'market_stall' } });
  view.backend.on('POST /auth/login', sessionLogin());
  if (payee) view.backend.fallback(GET, ok(payee));
  await pasteIdToken();
  return view;
}

const form = () => screen.findByRole('form', { name: 'Payee account' }, { timeout: 5000 });
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const reads = (backend) => backend.calls.filter((c) => c.key === GET).length;

async function verifyWithTotp(backend, then) {
  expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: LATER }));
  backend.on(PUT, then);
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
}

describe('payee account access', () => {
  it('is denied without payment.manage, and sends no request', async () => {
    const { backend } = await at({ me: as('payment.read'), payee: null });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === GET)).toHaveLength(0);
  });

  it('opens with payment.manage and shows the saved account unmasked with the consent text', async () => {
    const { backend } = await at();
    await form();
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByLabelText(/^Bank/, { selector: 'select' }).value).toBe('970436');
    expect(screen.getByLabelText(/Account number/).value).toBe('0123456789');
    expect(screen.getByLabelText(/Account holder name/).value).toBe('NGUYEN VAN A');
    expect(backend.last(GET).url).toBe('/api/stores/s1/payments/payee-account');
    expect(screen.getByRole('button', { name: 'Save payee account' }).disabled).toBe(true);
    expect(await axeViolations(document.body)).toEqual([]);
  });

  it('a backend 403 shows the access-denied state', async () => {
    const { backend } = await at({ payee: null });
    backend.on(GET, fail(403, 'FORBIDDEN', 'No'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });

  it('does not read again on window focus (the account is never kept)', async () => {
    const { backend } = await at();
    await form();
    const before = reads(backend);
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 50));
    expect(reads(backend)).toBe(before);
  });
});

describe('payee account form', () => {
  it('says no account is saved, and checks the fields before any request', async () => {
    const { backend } = await at({ payee: answer(null) });
    await form();
    expect(screen.getByText(/No payee account is saved yet/)).toBeTruthy();
    type(/Account number/, 'a b');
    type(/Account holder name/, 'Trần Thị B');
    fireEvent.click(screen.getByRole('button', { name: 'Save payee account' }));
    const summary = await screen.findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('Bank: Choose the bank.');
    expect(summary.closest('section').textContent).toContain('Account number: Use letters and digits only');
    expect(backend.calls.filter((c) => c.key === PUT)).toHaveLength(0);
  });

  it('shows the normalized holder name before saving and sends that value after step-up', async () => {
    const { backend } = await at({ payee: answer(null) });
    await form();
    fireEvent.change(screen.getByLabelText(/^Bank/, { selector: 'select' }), { target: { value: '970422' } });
    type(/Account number/, '99ab1');
    type(/Account holder name/, 'Nguyễn Văn Đức');
    expect(screen.getByTestId('payee-name-preview').textContent).toBe('Will be saved as NGUYEN VAN DUC');

    backend.on(PUT, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Save payee account' }));
    const saved = answer({ bankBin: '970422', bankName: 'MBBank', accountNumber: '99ab1', accountName: 'NGUYEN VAN DUC', updatedAt: '2026-12-04T01:00:00Z' });
    await verifyWithTotp(backend, ok(saved));
    expect(await toast('Payee account saved')).toBeTruthy();
    const put = backend.last(PUT);
    expect(put.body).toEqual({ bankBin: '970422', accountNumber: '99ab1', accountName: 'NGUYEN VAN DUC' });
    expect(put.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(screen.getByLabelText(/Account holder name/).value).toBe('NGUYEN VAN DUC');
    expect(screen.getByRole('button', { name: 'Save payee account' }).disabled).toBe(true);
  });

  it("shows the store's 400 next to the field and keeps the draft", async () => {
    const { backend } = await at();
    await form();
    fireEvent.change(screen.getByLabelText(/^Bank/, { selector: 'select' }), { target: { value: '970422' } });
    backend.on(PUT, fail(400, 'VALIDATION_ERROR', 'bankBin: is not a supported NAPAS member bank'));
    fireEvent.click(screen.getByRole('button', { name: 'Save payee account' }));
    const summary = await screen.findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('Bank: is not a supported NAPAS member bank');
    expect(screen.getByLabelText(/^Bank/, { selector: 'select' }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText(/^Bank/, { selector: 'select' }).value).toBe('970422');
  });

  it('cancelling verification keeps the changes; Discard returns to the saved account', async () => {
    const { backend } = await at();
    await form();
    type(/Account number/, '0123456780');
    backend.on(PUT, fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Save payee account' }));
    expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await toast('Not saved')).toBeTruthy();
    expect(screen.getByLabelText(/Account number/).value).toBe('0123456780');
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(screen.getByLabelText(/Account number/).value).toBe('0123456789'));
  });

  it('keeps a saved bank that is no longer on the list selectable', async () => {
    await at({ payee: answer({ ...ACCOUNT, bankBin: '970999', bankName: 'Old Bank' }) });
    await form();
    expect(screen.getByLabelText(/^Bank/, { selector: 'select' }).value).toBe('970999');
    expect(screen.getByRole('option', { name: 'Old Bank (970999)' })).toBeTruthy();
  });
});
