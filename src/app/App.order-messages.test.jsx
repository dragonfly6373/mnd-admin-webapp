// The order's Messages tab (TASK-049) through the real app: the conversation found by order, the thread (oldest first,
// older pages by cursor), the reply box with the 1000-character limit, order.read / order.manage, the refusal reasons,
// refresh on focus only. Contract: backend E21-T02, ADR-084 A3 (ChatStoreController, ChatService).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ORDER = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'unreconciled', currencyCode: 'vnd', storeId: 's1', version: 1, contactMasked: true, items: [], shippingMethods: [], promotionIds: [], fulfillments: [], totals: null, createdAt: '2026-12-01T10:00:00Z' };
const CONVERSATIONS = [
  { id: 'conv_other', orderId: 'ord_9', storeId: 's1', createdAt: '2026-12-03T10:00:00Z', lastMessageAt: '2026-12-03T10:05:00Z' },
  { id: 'conv_1', orderId: 'ord_1', storeId: 's1', createdAt: '2026-12-02T10:00:00Z', lastMessageAt: '2026-12-02T10:05:00Z' },
];
const msg = (id, sender, text, at) => ({ id, sender, text, createdAt: at });
const NEWEST = [msg('m3', 'seller', 'It ships tomorrow.', '2026-12-02T10:05:00Z'), msg('m2', 'buyer', 'Line one\nLine two', '2026-12-02T10:01:00Z')];
const page = (rows, cursor = null) => new Response(JSON.stringify({ data: rows, meta: { total: rows.length, page: 0, limit: 30, cursor }, errors: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const as = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const LIST = 'GET /stores/s1/order-conversations';
const MESSAGES = 'GET /stores/s1/order-conversations/conv_1/messages';
const SEND = 'POST /stores/s1/order-conversations/conv_1/messages';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at({ me = as('order.read', 'order.manage'), conversations = ok(CONVERSATIONS), messages = page(NEWEST) } = {}) {
  const view = renderApp({ path: '/orders/ord_1/messages', me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/orders/ord_1', ok(ORDER));
  if (conversations) view.backend.fallback(LIST, conversations);
  if (messages) view.backend.fallback(MESSAGES, messages);
  await pasteIdToken();
  return view;
}

const thread = () => screen.findByRole('list', { name: 'Messages, oldest first' }, { timeout: 5000 });
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const calls = (backend, key) => backend.calls.filter((c) => c.key === key);

describe('order messages', () => {
  it('is an order tab; the conversation of this order is read with ?orderId= and shown oldest first', async () => {
    const { backend, container } = await at();
    const list = await thread();
    expect(within(screen.getByRole('navigation', { name: 'Order sections' })).getByRole('link', { name: 'Messages' })).toBeTruthy();
    const items = within(list).getAllByRole('listitem');
    expect(items[0].textContent).toContain('Buyer');
    expect(items[0].textContent).toContain('Line one');
    expect(items[1].textContent).toContain('Seller');
    expect(backend.last(LIST).url).toBe('/api/stores/s1/order-conversations?orderId=ord_1');
    expect(backend.last(MESSAGES).url).toBe('/api/stores/s1/order-conversations/conv_1/messages?limit=30');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('says so when the buyer has not written about this order, and shows no reply box', async () => {
    await at({ conversations: ok([CONVERSATIONS[0]]), messages: null });
    expect(await screen.findByText('No conversation yet', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Reply to the buyer' })).toBeNull();
  });

  it('loads older messages by cursor and puts them above', async () => {
    const { backend } = await at({ messages: page(NEWEST, 'cur-1') });
    await thread();
    backend.on(MESSAGES, page([msg('m1', 'buyer', 'Is it in stock?', '2026-12-02T09:55:00Z')]));
    fireEvent.click(screen.getByRole('button', { name: 'Load older messages' }));
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Messages, oldest first' })).getAllByRole('listitem')).toHaveLength(3));
    expect(backend.last(MESSAGES).url).toBe('/api/stores/s1/order-conversations/conv_1/messages?limit=30&cursor=cur-1');
    expect(within(screen.getByRole('list', { name: 'Messages, oldest first' })).getAllByRole('listitem')[0].textContent).toContain('Is it in stock?');
    expect(screen.queryByRole('button', { name: 'Load older messages' })).toBeNull();
  });

  it('order.read alone reads the thread but cannot reply', async () => {
    await at({ me: as('order.read') });
    await thread();
    expect(screen.getByText(/needs the order management permission/)).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Reply to the buyer' })).toBeNull();
  });

  it('a 403 on the conversations shows the access-denied state', async () => {
    await at({ conversations: fail(403, 'FORBIDDEN', 'No'), messages: null });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });
});

describe('reply', () => {
  const box = () => screen.findByLabelText('Your reply', {}, { timeout: 5000 });

  it('shows the 1000-character limit with a live count, and refuses an empty or too long text before sending', async () => {
    const { backend } = await at();
    const field = await box();
    expect(screen.getByText(/0 \/ 1000 characters/)).toBeTruthy();
    fireEvent.change(field, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    expect(screen.getByRole('button', { name: 'Send reply' }).disabled).toBe(true); // a blank text cannot be sent
    fireEvent.change(field, { target: { value: 'x'.repeat(1001) } });
    expect(screen.getByText(/1001 \/ 1000 characters/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    expect(await screen.findByText(/at most 1000 characters \(now 1001\)/)).toBeTruthy();
    expect(calls(backend, SEND)).toHaveLength(0);
  });

  it('sends the text, clears the box and reads the thread again', async () => {
    const { backend } = await at();
    const field = await box();
    fireEvent.change(field, { target: { value: 'Thanks, we will check.' } });
    backend.on(SEND, new Response(JSON.stringify({ data: msg('m4', 'seller', 'Thanks, we will check.', '2026-12-02T11:00:00Z'), meta: null, errors: [] }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    const reads = calls(backend, MESSAGES).length;
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    expect(await toast('Message sent')).toBeTruthy();
    expect(calls(backend, SEND)[0].body).toEqual({ text: 'Thanks, we will check.' });
    expect(field.value).toBe('');
    await waitFor(() => expect(calls(backend, MESSAGES).length).toBeGreaterThan(reads));
  });

  it('explains each refusal by its stable reason, in our words', async () => {
    const { backend } = await at();
    const field = await box();
    fireEvent.change(field, { target: { value: 'Hello' } });
    const send = () => fireEvent.click(screen.getByRole('button', { name: /^Send/ }));
    backend.on(SEND, fail(409, 'CONFLICT', 'The order is closed', 'orderClosed'));
    send();
    expect(await screen.findByText('This order is closed, so it can no longer be answered.')).toBeTruthy();
    backend.on(SEND, fail(409, 'CONFLICT', 'The buyer has not written yet', 'conversationNotStarted'));
    send();
    expect(await screen.findByText(/A seller answers once the buyer has written first/)).toBeTruthy();
    backend.on(SEND, fail(429, 'TOO_MANY_REQUESTS', 'Too many messages, wait a moment', 'rateLimited'));
    send();
    expect(await screen.findByText(/Too many messages were sent in a minute/)).toBeTruthy();
    backend.on(SEND, fail(403, 'FORBIDDEN', 'No'));
    send();
    expect(await screen.findByText('Answering the buyer needs the order management permission in this store.')).toBeTruthy();
    expect(field.value).toBe('Hello'); // nothing was lost
  });

  it('after an unknown outcome the thread is reloaded and the button says Send again', async () => {
    const { backend } = await at();
    const field = await box();
    fireEvent.change(field, { target: { value: 'Hello' } });
    backend.on(SEND, () => Promise.reject(new TypeError('Failed to fetch')));
    const reads = calls(backend, MESSAGES).length;
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    expect(await screen.findByText('Check before sending again.')).toBeTruthy();
    await waitFor(() => expect(calls(backend, MESSAGES).length).toBeGreaterThan(reads));
    expect(screen.getByRole('button', { name: 'Send again' })).toBeTruthy();
    expect(field.value).toBe('Hello');
  });
});
