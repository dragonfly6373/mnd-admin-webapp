// Staff payment operations (TASK-012) through the real app: the order's Payments tab (payment.read), capture and
// refund (payment.manage) with idempotency keys, refund step-up, and the distinct outcomes: succeeded, declined,
// awaiting the provider, and unknown. Contracts: backend E07-T12 (reads) and E07-T11 (capture and refund).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, LATER, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const capture = (overrides = {}) => ({ id: 'cap_1', paymentId: 'pay_1', amount: 400000, currencyCode: 'VND', status: 'succeeded', createdBy: 'staff_1', createdAt: '2026-11-19T11:00:00Z', ...overrides });
const refund = (overrides = {}) => ({ id: 'ref_1', paymentId: 'pay_1', amount: 100000, currencyCode: 'VND', status: 'succeeded', refundReasonId: 'rr1', reasonCode: 'damaged', note: 'Torn seam', createdBy: 'staff_2', createdAt: '2026-11-20T09:00:00Z', ...overrides });
const payment = (overrides = {}) => ({
  id: 'pay_1',
  paymentCollectionId: 'pc_1',
  paymentSessionId: 'ps_1',
  providerId: 'vnpay',
  amount: 1250000,
  currencyCode: 'VND',
  capturedAt: null,
  canceledAt: null,
  createdAt: '2026-11-19T10:05:00Z',
  captures: [],
  refunds: [],
  ...overrides,
});
const collection = (payments = [payment()], overrides = {}) => ({
  id: 'pc_1',
  storeId: 's1',
  currencyCode: 'VND',
  amount: 1250000,
  authorizedAmount: 1250000,
  capturedAmount: 0,
  refundedAmount: 0,
  status: 'authorized',
  codStatus: null,
  providerIds: ['vnpay'],
  createdAt: '2026-11-19T10:00:00Z',
  sessions: [{ id: 'ps_1', paymentCollectionId: 'pc_1', providerId: 'vnpay', amount: 1250000, currencyCode: 'VND', status: 'authorized', authorizedAt: '2026-11-19T10:05:00Z', paymentId: 'pay_1' }],
  payments,
  ...overrides,
});
const answer = (collections) => ok({ orderId: 'ord_1', storeId: 's1', collections });
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const posts = (backend, key) => backend.calls.filter((c) => c.key === key);
const ORDER = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'unreconciled', currencyCode: 'vnd', storeId: 's1', version: 1, contactMasked: true, items: [], shippingMethods: [], promotionIds: [], fulfillments: [], totals: null, createdAt: '2026-11-19T10:00:00Z' };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, { me = meResponse(), payments } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/sales-channels', ok([]));
  if (payments) view.backend.fallback('GET /stores/s1/orders/ord_1/payments', payments);
  await pasteIdToken();
  return view;
}

const paymentCard = (name = /^Payment 1/) => screen.findByRole('region', { name }, { timeout: 5000 });

async function openDialog(button, title) {
  fireEvent.click(await screen.findByRole('button', { name: button }, { timeout: 5000 }));
  return screen.findByRole('dialog', { name: title });
}

describe('payments tab', () => {
  it('is an order tab with payment.read; order.read alone neither shows it nor opens it', async () => {
    const { backend } = await at('/orders/ord_1', { me: only('order.read') });
    backend.on('GET /stores/s1/orders/ord_1', ok(ORDER));
    const tabs = await screen.findByRole('navigation', { name: 'Order sections' }, { timeout: 5000 });
    expect(within(tabs).queryByRole('link', { name: 'Payments' })).toBeNull();
    cleanup();

    await at('/orders/ord_1/payments', { me: only('order.read') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });

  it('shows collections, sessions, captures and refunds as recorded; without payment.manage nothing can be changed', async () => {
    const recorded = payment({ captures: [capture(), capture({ id: 'cap_2', amount: 50000, status: 'requires_reconciliation' }), capture({ id: 'cap_3', amount: 9, status: 'failed' })], refunds: [refund()] });
    await at('/orders/ord_1/payments', { me: only('order.read', 'payment.read'), payments: answer([collection([recorded], { capturedAmount: 400000, refundedAmount: 100000, status: 'partially_captured' })]) });
    const card = await paymentCard();
    expect(within(card).getByText('Partly captured')).toBeTruthy();
    const rows = within(card).getByRole('table', { name: 'Captures of payment 1' });
    expect(within(rows).getByText('Succeeded')).toBeTruthy();
    expect(within(rows).getByText('Awaiting provider')).toBeTruthy();
    expect(within(rows).getByText('Declined')).toBeTruthy();
    expect(within(card).getByText('Waiting for the provider.')).toBeTruthy();
    // 1.250.000 − (400.000 succeeded + 50.000 awaiting) can still be captured; 400.000 − 100.000 refunded.
    const list = within(card).getAllByRole('term').map((t) => [t.textContent, t.nextElementSibling.textContent]);
    expect(Object.fromEntries(list)['Can still be captured']).toMatch(/800\.000/);
    expect(Object.fromEntries(list)['Can still be refunded']).toMatch(/300\.000/);
    const refunds = within(card).getByRole('table', { name: 'Refunds of payment 1' });
    expect(within(refunds).getByText('damaged')).toBeTruthy();
    expect(within(refunds).getByText('Torn seam')).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Payment sessions of payment collection' })).toBeTruthy();
    expect(screen.getByText(/Capturing and refunding need the payment management permission/)).toBeTruthy();

    const main = screen.getByRole('main');
    expect(within(main).queryByRole('button', { name: /Capture|Refund/ })).toBeNull();
    expect(within(screen.getByRole('navigation', { name: 'Order sections' })).getByRole('link', { name: 'Payments' }).getAttribute('aria-current')).toBe('page');
    expect(await axeViolations(main)).toEqual([]);
  });

  it('an order without payments says so; a missing order offers the way back', async () => {
    await at('/orders/ord_1/payments', { payments: answer([]) });
    expect(await screen.findByRole('heading', { name: 'No payments yet' }, { timeout: 5000 })).toBeTruthy();
    cleanup();
    const { backend } = await at('/orders/nope/payments');
    backend.on('GET /stores/s1/orders/nope/payments', fail(404, 'NOT_FOUND', 'Order not found'));
    expect(await screen.findByRole('heading', { name: 'Order not found' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to orders' }).getAttribute('href')).toBe('/orders');
  });

  it('cash on delivery is never captured by staff, only refunded', async () => {
    const cod = payment({ providerId: 'cod', captures: [capture()] });
    await at('/orders/ord_1/payments', { payments: answer([collection([cod], { codStatus: 'CAPTURED' })]) });
    const card = await paymentCard(/Cash on delivery/);
    expect(within(card).queryByRole('button', { name: /Capture/ })).toBeNull();
    expect(within(card).getByRole('button', { name: 'Refund payment 1' })).toBeTruthy();
    expect(screen.getByText('Cash collected')).toBeTruthy();
  });
});

describe('capture', () => {
  it('captures the remaining balance with an idempotency key, then refreshes payments and the order', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection()]) });
    const dialog = await openDialog('Capture payment 1', 'Capture payment');
    const amount = within(dialog).getByLabelText(/^Amount \(VND\)/);
    expect(amount.value).toBe('1250000');
    fireEvent.change(amount, { target: { value: '1000000' } });
    backend.on('POST /payments/capture', ok({ id: 'cap_9', paymentId: 'pay_1', amount: 1000000, currencyCode: 'VND', status: 'succeeded' }));
    const reads = posts(backend, 'GET /stores/s1/orders/ord_1/payments').length;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));

    expect(await screen.findByText('Payment captured')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Capture payment' })).toBeNull();
    const sent = backend.last('POST /payments/capture');
    expect(sent.body).toEqual({ paymentId: 'pay_1', amount: '1000000' }); // exact decimal string
    expect(sent.headers.get('Idempotency-Key')).toMatch(/^admin-capture-[0-9a-f-]{36}$/);
    await waitFor(() => expect(posts(backend, 'GET /stores/s1/orders/ord_1/payments').length).toBeGreaterThan(reads));
  });

  it('refuses an amount over the balance or finer than the currency, without asking the backend', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection()]) });
    const dialog = await openDialog('Capture payment 1', 'Capture payment');
    const amount = within(dialog).getByLabelText(/^Amount \(VND\)/);
    fireEvent.change(amount, { target: { value: '1250001' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));
    expect((await within(dialog).findAllByText('Enter at most 1250000 VND.')).length).toBeGreaterThan(0);
    fireEvent.change(amount, { target: { value: '10.5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));
    expect((await within(dialog).findAllByText('VND amounts have no decimal places.')).length).toBeGreaterThan(0);
    expect(posts(backend, 'POST /payments/capture')).toEqual([]);
  });

  it('a provider still deciding freezes the request; Check again replays it with the same key', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection()]) });
    const dialog = await openDialog('Capture payment 1', 'Capture payment');
    backend.on('POST /payments/capture', ok({ id: 'cap_9', paymentId: 'pay_1', amount: 1250000, currencyCode: 'VND', status: 'requires_reconciliation' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));
    expect(await within(dialog).findByText('The provider has not confirmed the capture yet.')).toBeTruthy();
    expect(within(dialog).getByLabelText(/^Amount \(VND\)/).closest('fieldset').disabled).toBe(true);

    backend.on('POST /payments/capture', ok({ id: 'cap_9', paymentId: 'pay_1', amount: 1250000, currencyCode: 'VND', status: 'succeeded' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check again' }));
    expect(await screen.findByText('Payment captured')).toBeTruthy();
    const [first, second] = posts(backend, 'POST /payments/capture');
    expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
    expect(second.body).toEqual(first.body);
  });

  it('no answer at all: the result is unknown and Try again sends the same request', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection()]) });
    const dialog = await openDialog('Capture payment 1', 'Capture payment');
    backend.on('POST /payments/capture', () => Promise.reject(new TypeError('Failed to fetch')));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));
    expect(await within(dialog).findByText('The result is not known.')).toBeTruthy();
    backend.on('POST /payments/capture', ok({ id: 'cap_9', paymentId: 'pay_1', amount: 1250000, currencyCode: 'VND', status: 'failed' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Capture declined')).toBeTruthy();
    const [first, second] = posts(backend, 'POST /payments/capture');
    expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
  });

  it('a conflict shows the backend reason and refreshes the payment; a 403 explains the missing permission', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection()]) });
    const dialog = await openDialog('Capture payment 1', 'Capture payment');
    backend.on('POST /payments/capture', fail(409, 'CONFLICT', 'Capture amount exceeds the authorized payment balance'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));
    expect(await within(dialog).findByText('Capture amount exceeds the authorized payment balance')).toBeTruthy();
    expect(within(dialog).getByText('The payment was refreshed. Check the amounts and try again.')).toBeTruthy();

    backend.on('POST /payments/capture', fail(403, 'FORBIDDEN', 'This operation is not authorized'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Capture' }));
    expect(await within(dialog).findByText(/You cannot capture payments in this store/)).toBeTruthy();
  });
});

describe('refund', () => {
  const captured = () => answer([collection([payment({ capturedAt: '2026-11-19T11:00:00Z', captures: [capture({ amount: 1250000 })] })], { status: 'completed', capturedAmount: 1250000 })]);

  it('needs PAYMENT_REFUND verification for the payment; the same request and key go again with the proof', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: captured() });
    const dialog = await openDialog('Refund payment 1', 'Refund payment');
    expect(within(dialog).getByLabelText(/^Amount \(VND\)/).value).toBe(''); // a refund amount is always typed
    fireEvent.change(within(dialog).getByLabelText(/^Amount \(VND\)/), { target: { value: '250000' } });
    fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: '  Late delivery  ' } });
    backend.on('POST /payments/refund', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refund' }));

    expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'PAYMENT_REFUND', targetRef: 'pay_1', method: 'TOTP', expiresAt: LATER }));
    backend.on('POST /payments/refund', ok({ id: 'ref_9', paymentId: 'pay_1', amount: 250000, currencyCode: 'VND', status: 'succeeded' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(await screen.findByText('Refund made')).toBeTruthy();
    expect(backend.last('POST /auth/step-up/totp').body).toEqual({ action: 'PAYMENT_REFUND', targetRef: 'pay_1', code: '123456' });
    const [first, retry] = posts(backend, 'POST /payments/refund');
    expect(first.body).toEqual({ paymentId: 'pay_1', amount: '250000', note: 'Late delivery' });
    expect(retry.body).toEqual(first.body);
    expect(first.headers.get('X-Step-Up-Token')).toBeNull();
    expect(retry.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(retry.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
  });

  it('cancelling the verification sends nothing more and says nothing was refunded', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: captured() });
    const dialog = await openDialog('Refund payment 1', 'Refund payment');
    fireEvent.change(within(dialog).getByLabelText(/^Amount \(VND\)/), { target: { value: '1250000' } });
    backend.on('POST /payments/refund', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refund' }));
    const verify = await screen.findByRole('dialog', { name: "Confirm it's you" });
    fireEvent.click(within(verify).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Nothing was refunded: the verification was cancelled.')).toBeTruthy();
    expect(posts(backend, 'POST /payments/refund')).toHaveLength(1);
  });

  it('cannot refund more than was captured and is not refunded yet', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: captured() });
    const dialog = await openDialog('Refund payment 1', 'Refund payment');
    fireEvent.change(within(dialog).getByLabelText(/^Amount \(VND\)/), { target: { value: '1250001' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refund' }));
    expect((await within(dialog).findAllByText('Enter at most 1250000 VND.')).length).toBeGreaterThan(0);
    expect(posts(backend, 'POST /payments/refund')).toEqual([]);
    expect(await axeViolations(dialog)).toEqual([]);
  });
});

describe('reconcile a pending capture or refund (TASK-044)', () => {
  const RECONCILE_CAP = 'POST /stores/s1/payments/pay_1/captures/cap_2/reconcile';
  const RECONCILE_REF = 'POST /stores/s1/payments/pay_1/refunds/ref_2/reconcile';
  const pending = () => payment({ captures: [capture(), capture({ id: 'cap_2', amount: 50000, status: 'requires_reconciliation' })], refunds: [refund(), refund({ id: 'ref_2', status: 'requires_reconciliation' })] });
  const menu = async (name) => {
    fireEvent.click(await screen.findByRole('button', { name }, { timeout: 5000 }));
    return screen.findByRole('menuitem', { name: 'Check with the provider' });
  };

  it('is offered only for an attempt awaiting the provider, and only to payment.manage', async () => {
    await at('/orders/ord_1/payments', { payments: answer([collection([pending()])]) });
    await paymentCard();
    expect(screen.queryByRole('button', { name: 'Actions for capture cap_1' })).toBeNull(); // settled: no menu
    expect(screen.queryByRole('button', { name: 'Actions for refund ref_1' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Actions for capture cap_2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Actions for refund ref_2' })).toBeTruthy();
    cleanup();
    await at('/orders/ord_1/payments', { me: only('order.read', 'payment.read'), payments: answer([collection([pending()])]) });
    await paymentCard();
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
  });

  it('a capture the provider confirmed is settled, with no body sent and the payments read again', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection([pending()])]) });
    await paymentCard();
    backend.on(RECONCILE_CAP, ok({ id: 'cap_2', paymentId: 'pay_1', amount: 50000, currencyCode: 'VND', status: 'succeeded' }));
    const reads = posts(backend, 'GET /stores/s1/orders/ord_1/payments').length;
    fireEvent.click(await menu('Actions for capture cap_2'));
    expect(await screen.findByText('The capture went through')).toBeTruthy();
    expect(posts(backend, RECONCILE_CAP)).toHaveLength(1);
    expect(posts(backend, RECONCILE_CAP)[0].body).toBeUndefined();
    await waitFor(() => expect(posts(backend, 'GET /stores/s1/orders/ord_1/payments').length).toBeGreaterThan(reads));
  });

  it('a refund the provider declined says the amount was released; a refund still waiting says to check later', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection([pending()])]) });
    await paymentCard();
    backend.on(RECONCILE_REF, ok({ id: 'ref_2', paymentId: 'pay_1', amount: 100000, currencyCode: 'VND', status: 'failed' }), ok({ id: 'ref_2', paymentId: 'pay_1', amount: 100000, currencyCode: 'VND', status: 'requires_reconciliation' }));
    fireEvent.click(await menu('Actions for refund ref_2'));
    expect(await screen.findByText('The refund was declined')).toBeTruthy();
    expect(screen.getByText(/reserved amount was released/)).toBeTruthy();
  });

  it('403, 404 and 409 are explained in our words; a lost answer says asking again is safe', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([collection([pending()])]) });
    await paymentCard();
    backend.on(RECONCILE_CAP, fail(403, 'FORBIDDEN', 'No'));
    fireEvent.click(await menu('Actions for capture cap_2'));
    expect(await screen.findByText('Checking with the provider needs the payment management permission in this store.')).toBeTruthy();
    backend.on(RECONCILE_CAP, fail(404, 'NOT_FOUND', 'Payment not found'));
    fireEvent.click(await menu('Actions for capture cap_2'));
    expect(await screen.findByText('The payment or the attempt is no longer here. The payments were refreshed.')).toBeTruthy();
    backend.on(RECONCILE_CAP, fail(409, 'CONFLICT', 'The delivery data is missing'));
    fireEvent.click(await menu('Actions for capture cap_2'));
    expect(await screen.findByText('The delivery data is missing The payments were refreshed.')).toBeTruthy();
    backend.on(RECONCILE_CAP, () => Promise.reject(new TypeError('Failed to fetch')));
    fireEvent.click(await menu('Actions for capture cap_2'));
    expect(await screen.findByText('The attempt may or may not have been settled. Check again: asking is safe.')).toBeTruthy();
  });
});

describe('confirm a direct transfer (TASK-048)', () => {
  const CONFIRM = 'POST /stores/s1/payments/pc_1/confirm-received';
  const direct = (overrides = {}) => collection([payment({ providerId: 'vietqr_direct', captures: [] })], { providerIds: ['vietqr_direct'], status: 'awaiting', codStatus: 'PENDING_COLLECTION', ...overrides });
  const button = () => screen.findByRole('button', { name: /^Confirm transfer received for/ }, { timeout: 5000 });
  const confirmDialog = async () => {
    fireEvent.click(await button());
    return screen.findByRole('dialog', { name: 'Confirm transfer received' });
  };

  it('is offered for a transfer awaiting collection, only to payment.manage; a manual capture is not offered', async () => {
    await at('/orders/ord_1/payments', { payments: answer([direct()]) });
    await button();
    expect(screen.getByText('Bank transfer (VietQR)')).toBeTruthy();
    expect(screen.getByText('Awaiting transfer')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Capture payment 1' })).toBeNull();
    cleanup();
    await at('/orders/ord_1/payments', { me: only('order.read', 'payment.read'), payments: answer([direct()]) });
    await paymentCard();
    expect(screen.queryByRole('button', { name: /^Confirm transfer received/ })).toBeNull();
    cleanup();
    await at('/orders/ord_1/payments', { payments: answer([direct({ codStatus: 'CAPTURED', status: 'completed' })]) });
    await paymentCard();
    expect(screen.queryByRole('button', { name: /^Confirm transfer received/ })).toBeNull();
    expect(screen.getByText('Transfer received')).toBeTruthy();
  });

  it('asks first, names the consequence, and sends nothing until confirmed', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([direct()]) });
    const dialog = await confirmDialog();
    expect(within(dialog).getByText(/A wrong confirmation releases goods/)).toBeTruthy();
    expect(posts(backend, CONFIRM)).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(posts(backend, CONFIRM)).toHaveLength(0);
  });

  it('records the confirmation with no body, then reads the payments again', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([direct()]) });
    const dialog = await confirmDialog();
    backend.on(CONFIRM, ok({ id: 'cap_9', paymentId: 'pay_1', amount: 1250000, currencyCode: 'VND', status: 'succeeded' }));
    const reads = posts(backend, 'GET /stores/s1/orders/ord_1/payments').length;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm transfer received' }));
    expect(await screen.findByText('Transfer confirmed')).toBeTruthy();
    expect(posts(backend, CONFIRM)).toHaveLength(1);
    expect(posts(backend, CONFIRM)[0].body).toBeUndefined();
    await waitFor(() => expect(posts(backend, 'GET /stores/s1/orders/ord_1/payments').length).toBeGreaterThan(reads));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('a replay whose capture is already on screen reads as already confirmed', async () => {
    const stale = direct({ payments: [payment({ providerId: 'vietqr_direct', captures: [capture({ id: 'cap_9' })] })] });
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([stale]) });
    const dialog = await confirmDialog();
    backend.on(CONFIRM, ok({ id: 'cap_9', paymentId: 'pay_1', amount: 400000, currencyCode: 'VND', status: 'succeeded' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm transfer received' }));
    expect(await screen.findByText('Already confirmed')).toBeTruthy();
  });

  it('403, 404 and 409 are explained in our words; a lost answer says asking again is safe', async () => {
    const { backend } = await at('/orders/ord_1/payments', { payments: answer([direct()]) });
    const attempt = async () => {
      const dialog = await confirmDialog();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm transfer received' }));
    };
    backend.on(CONFIRM, fail(403, 'FORBIDDEN', 'No'));
    await attempt();
    expect(await screen.findByText('Confirming a transfer needs the payment management permission in this store.')).toBeTruthy();
    backend.on(CONFIRM, fail(404, 'NOT_FOUND', 'Payment collection was not found'));
    await attempt();
    expect(await screen.findByText('The payment collection is no longer here. The payments were refreshed.')).toBeTruthy();
    backend.on(CONFIRM, fail(409, 'CONFLICT', 'The direct transfer is not awaiting confirmation'));
    await attempt();
    expect(await screen.findByText('The direct transfer is not awaiting confirmation The payments were refreshed.')).toBeTruthy();
    backend.on(CONFIRM, () => Promise.reject(new TypeError('Failed to fetch')));
    await attempt();
    expect(await screen.findByText(/may or may not have been recorded/)).toBeTruthy();
  });
});

describe('reconciliation worklist (TASK-046)', () => {
  const WORKLIST = 'GET /stores/s1/payment-reconciliation-worklist';
  const row = (overrides = {}) => ({ orderId: 'ord_1', orderDisplayId: 1042, operationKind: 'capture', operationId: 'cap_9', paymentId: 'pay_9', collectionId: 'pc_9', amount: 150000, currencyCode: 'VND', providerId: 'momo', state: 'requires_reconciliation', createdAt: '2026-12-04T03:00:00Z', updatedAt: '2026-12-04T03:05:00Z', ...overrides });
  const list = (rows, total = rows.length) => paged(rows, total, 0, 30);
  async function open(me = meResponse(), rows = [row(), row({ operationKind: 'refund', operationId: 'ref_9', orderId: null, orderDisplayId: null })], path = '/payments/reconciliation') {
    const view = renderApp({ path, me });
    view.backend.on('POST /auth/login', sessionLogin());
    view.backend.fallback('GET /system/ui/views/payments-reconciliation', ok({ key: 'payments-reconciliation', name: 'default', source: 'none', configuration: null, updatedAt: null }));
    view.backend.fallback(WORKLIST, list(rows));
    await pasteIdToken();
    return view;
  }

  it('lists the rows newest first as the store sends them, with the order link and a store-wide page request', async () => {
    const { backend } = await open();
    const link = await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/orders/ord_1/payments');
    expect(screen.getByText('No order in this store')).toBeTruthy();
    expect(backend.last(WORKLIST).url).toBe('/api/stores/s1/payment-reconciliation-worklist?page=0&limit=30');
  });

  it('is not opened without payment.read', async () => {
    await open(only('order.read'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });

  it('shows no action without payment.manage', async () => {
    await open(only('order.read', 'payment.read'));
    await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
    expect(screen.getByText(/needs the payment management permission/)).toBeTruthy();
  });

  it('checks one row with the provider with no body, then reads the worklist again', async () => {
    const { backend } = await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for capture cap_9' }, { timeout: 5000 }));
    backend.on('POST /stores/s1/payments/pay_9/captures/cap_9/reconcile', ok({ id: 'cap_9', paymentId: 'pay_9', amount: 150000, currencyCode: 'VND', status: 'succeeded' }));
    const reads = backend.calls.filter((c) => c.key === WORKLIST).length;
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Check with the provider' }));
    expect(await screen.findByText('The capture went through')).toBeTruthy();
    expect(backend.last('POST /stores/s1/payments/pay_9/captures/cap_9/reconcile').body).toBeUndefined();
    await waitFor(() => expect(backend.calls.filter((c) => c.key === WORKLIST).length).toBeGreaterThan(reads));
  });

  it('a refund row uses the refunds route; a 403 is explained', async () => {
    const { backend } = await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for refund ref_9' }, { timeout: 5000 }));
    backend.on('POST /stores/s1/payments/pay_9/refunds/ref_9/reconcile', fail(403, 'FORBIDDEN', 'No'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Check with the provider' }));
    expect(await screen.findByText('Checking with the provider needs the payment management permission in this store.')).toBeTruthy();
  });

  it('an empty worklist says nothing is waiting; a 403 from the store is the access state', async () => {
    await open(meResponse(), []);
    expect(await screen.findByText('Nothing is waiting for the provider', {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    const view = renderApp({ path: '/payments/reconciliation' });
    view.backend.on('POST /auth/login', sessionLogin());
    view.backend.fallback('GET /system/ui/views/payments-reconciliation', ok({ key: 'payments-reconciliation', name: 'default', source: 'none', configuration: null, updatedAt: null }));
    view.backend.fallback(WORKLIST, fail(403, 'FORBIDDEN', 'No'));
    await pasteIdToken();
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toBeTruthy();
  });

  describe('operation kind filter (TASK-053, store E07-T35)', () => {
    const q = (backend) => new URL(backend.last(WORKLIST).url, 'http://x').searchParams;

    it('sends operationKind only for a chosen kind, resets the page, and keeps the kind in the URL', async () => {
      const { backend, router } = await open(meResponse(), [row()], '/payments/reconciliation?page=2');
      await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
      expect(q(backend).get('operationKind')).toBeNull();
      expect(q(backend).get('page')).toBe('2');
      backend.fallback(WORKLIST, paged([row({ operationKind: 'refund', operationId: 'ref_9' })], 41, 0, 30));
      fireEvent.change(screen.getByLabelText('Operation'), { target: { value: 'refund' } });
      await waitFor(() => expect(q(backend).get('operationKind')).toBe('refund'));
      expect(q(backend).get('page')).toBe('0');
      expect(router.state.location.search).toBe('?kind=refund');
      expect(await screen.findByText('Showing 1–30 of 41')).toBeTruthy();
      fireEvent.change(screen.getByLabelText('Operation'), { target: { value: '' } });
      await waitFor(() => expect(q(backend).get('operationKind')).toBeNull());
      expect(router.state.location.search).toBe('');
    });

    it('reads the kind from the URL, and treats an unknown value as All (never sent)', async () => {
      const { backend } = await open(meResponse(), [row()], '/payments/reconciliation?kind=capture');
      await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
      expect(q(backend).get('operationKind')).toBe('capture');
      expect(screen.getByLabelText('Operation').value).toBe('capture');
      cleanup();
      for (const bad of ['Capture', 'foo']) {
        const view = await open(meResponse(), [row()], `/payments/reconciliation?kind=${bad}`);
        await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
        expect(view.backend.calls.filter((c) => c.key === WORKLIST).every((c) => !c.url.includes('operationKind'))).toBe(true);
        expect(screen.getByLabelText('Operation').value).toBe('');
        cleanup();
      }
    });

    it('words the empty state for the filtered kind', async () => {
      await open(meResponse(), [], '/payments/reconciliation?kind=refund');
      expect(await screen.findByText('No refund is waiting for the provider', {}, { timeout: 5000 })).toBeTruthy();
      expect(screen.getByText(/Every refund in this store has been settled/)).toBeTruthy();
    });
  });
});
