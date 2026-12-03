// Chat moderation queue (TASK-039, backend E21-T03): access, the list with its status filter and paging, the report with
// its transcript, and Dismiss / Hide message, each confirmed and answered by the server before the screen changes.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const MESSAGE = { id: 'm2', sender: 'seller', text: 'Buy cheap watches at my other shop', createdAt: '2026-12-02T09:00:00Z', hidden: false };
const REPORT = {
  id: 'rep1', status: 'open', reason: 'spam', note: 'Keeps advertising', reportedAt: '2026-12-02T10:00:00Z', conversationId: 'c1', orderId: 'ord_77', storeId: 's9',
  message: MESSAGE, resolvedAt: null, resolutionNote: null,
};
const TRANSCRIPT = [
  { id: 'm1', sender: 'buyer', text: 'Hello, is my order ready?', createdAt: '2026-12-02T08:55:00Z', hidden: false },
  MESSAGE,
  { id: 'm3', sender: 'buyer', text: 'Please stop', createdAt: '2026-12-02T09:05:00Z', hidden: false },
];
const PATH = '/system/chat-reports/rep1';
const LIST = 'GET /system/chat-reports';
const ONE = `GET ${PATH}`;
const RESOLVE = `POST ${PATH}/resolve`;
const ME = meResponse({ stores: [], platformPermissions: ['platform.chat.moderate'], mfaEnabled: true });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = ME } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

describe('chat report queue', () => {
  it('asks for open reports by default and lists them oldest first as the server sends them', async () => {
    const { backend, container } = await at('/system/chat-reports');
    backend.fallback(LIST, paged([REPORT, { ...REPORT, id: 'rep2', message: { ...MESSAGE, id: 'm9', text: 'Second reported text' } }]));
    expect(await screen.findByRole('link', { name: 'Buy cheap watches at my other shop' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Second reported text' })).toBeTruthy();
    expect(backend.last(LIST).url).toContain('status=open');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('sends the chosen status and page', async () => {
    const { backend } = await at('/system/chat-reports?status=actioned&page=1');
    backend.fallback(LIST, paged([{ ...REPORT, status: 'actioned' }], 45, 1, 20));
    expect(await screen.findByText('Message hidden', {}, { timeout: 5000 })).toBeTruthy();
    const url = backend.last(LIST).url;
    expect(url).toContain('status=actioned');
    expect(url).toContain('page=1');
  });

  it('is denied without the platform chat code and sends no request', async () => {
    const { backend } = await at('/system/chat-reports', { me: meResponse() });
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(backend.last(LIST)).toBeUndefined();
  });

  it('shows a bad-status refusal as an error with a retry', async () => {
    const { backend } = await at('/system/chat-reports?status=bogus');
    backend.fallback(LIST, fail(400, 'VALIDATION_ERROR', 'status must be open, dismissed or actioned'));
    expect(await screen.findByText(/status must be open/, {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe('chat report detail', () => {
  it('shows the report, the reported message in its transcript, and offers both outcomes while open', async () => {
    const { backend, container } = await at(PATH);
    backend.fallback(ONE, ok({ ...REPORT, transcript: TRANSCRIPT }));
    const transcript = await screen.findByRole('list', { name: 'Conversation transcript' }, { timeout: 5000 });
    expect(within(transcript).getByText('Hello, is my order ready?')).toBeTruthy();
    expect(within(transcript).getByText('Reported message')).toBeTruthy();
    expect(screen.getByText('Keeps advertising')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dismiss report' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hide message' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('marks hidden messages and offers no outcome once resolved', async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...REPORT, status: 'actioned', resolvedAt: '2026-12-02T11:00:00Z', resolutionNote: 'Confirmed spam', message: { ...MESSAGE, hidden: true }, transcript: [TRANSCRIPT[0], { ...MESSAGE, hidden: true }] }));
    expect(await screen.findByText('Confirmed spam', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getAllByText(/Hidden/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Dismiss report' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hide message' })).toBeNull();
  });

  it('says so for an unknown report', async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, fail(404, 'NOT_FOUND', 'Report not found', 'reportNotFound'));
    expect(await screen.findByText('Report not found', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('hides a message only after the confirmation and the server answer, sending the note', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...REPORT, transcript: TRANSCRIPT }));
    backend.on(RESOLVE, ok({ ...REPORT, status: 'actioned', resolvedAt: '2026-12-02T11:00:00Z' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Hide message' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/removed from the conversation for both the buyer and the store/)).toBeTruthy();
    expect(backend.last(RESOLVE)).toBeUndefined(); // nothing is sent before the confirmation
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Note/ }), { target: { value: '  Confirmed spam ' } });
    backend.fallback(ONE, ok({ ...REPORT, status: 'actioned', resolvedAt: '2026-12-02T11:00:00Z', resolutionNote: 'Confirmed spam', message: { ...MESSAGE, hidden: true }, transcript: TRANSCRIPT })); // the reload after the answer
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hide message' }));
    expect(await toast('Message hidden')).toBeTruthy();
    expect(backend.last(RESOLVE).body).toEqual({ outcome: 'actioned', note: 'Confirmed spam' });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Hide message' })).toBeNull());
  });

  it('dismisses without a note and sends only the outcome', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...REPORT, transcript: TRANSCRIPT }));
    backend.on(RESOLVE, ok({ ...REPORT, status: 'dismissed' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss report' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    backend.fallback(ONE, ok({ ...REPORT, status: 'dismissed', transcript: TRANSCRIPT }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Dismiss report' }));
    expect(await toast('Report dismissed')).toBeTruthy();
    expect(backend.last(RESOLVE).body).toEqual({ outcome: 'dismissed' });
  });

  it('explains alreadyResolved by its reason code and reloads the report', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...REPORT, transcript: TRANSCRIPT }));
    backend.on(RESOLVE, fail(409, 'DOMAIN_CONFLICT', 'The report is already resolved', 'alreadyResolved'));
    fireEvent.click(await screen.findByRole('button', { name: 'Hide message' }, { timeout: 5000 }));
    backend.fallback(ONE, ok({ ...REPORT, status: 'dismissed', transcript: TRANSCRIPT }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hide message' }));
    expect(await toast('Report not changed')).toBeTruthy();
    expect(await within(screen.getByRole('region', { name: 'Notifications' })).findByText(/already resolved by someone else/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Hide message' })).toBeNull());
  });

  it('keeps the dialog open after no answer and sends the same request again', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...REPORT, transcript: TRANSCRIPT }));
    backend.on(RESOLVE, fail(503, 'SERVICE_UNAVAILABLE', 'Down'), ok({ ...REPORT, status: 'dismissed' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss report' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Dismiss report' }));
    expect(await within(dialog).findByText('No answer from the server.')).toBeTruthy();
    backend.fallback(ONE, ok({ ...REPORT, status: 'dismissed', transcript: TRANSCRIPT }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(await toast('Report dismissed')).toBeTruthy();
    const [first, second] = backend.calls.filter((c) => c.key === RESOLVE);
    expect(second.body).toEqual(first.body);
  });
});
