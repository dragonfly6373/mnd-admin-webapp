// Survey follow-up queue (TASK-029, backend E16-T16) through the real app: list, status and note, assignment, reply and the
// audited contact read.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const SURVEY = { id: 'sv1', storeId: 's1', name: 'After delivery', trigger: 'post_delivery', status: 'active', version: 5, scopeType: 'store', audience: 'customer', current: null, versions: [], open: true, responseCount: 3, currentVersion: 1 };
const ITEM = {
  id: 'f1', surveyId: 'sv1', responseId: 'r1', reason: 'rule', ruleKey: 'low_nps', status: 'open', assigneeAuthIdentityId: null, internalNote: null,
  reply: null, repliedAt: null, hasAccount: true, hasContact: true, version: 2, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
};
const RULES = 'GET /stores/s1/feedback/surveys/sv1/follow-up-rules';
const PUT_RULES = 'PUT /stores/s1/feedback/surveys/sv1/follow-up-rules';
const WITH_NPS = { ...SURVEY, current: { version: 1, defaultLocale: 'vi', respondentMode: 'identified', questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' } }, { key: 'why', type: 'text', label: { vi: 'Vì sao?' } }], profileFields: [] } };
const LIST = 'GET /stores/s1/feedback/surveys/sv1/follow-ups';
const ROUTE = (suffix) => `/stores/s1/feedback/surveys/sv1/follow-ups/f1/${suffix}`;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, me = meResponse()) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  view.backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(SURVEY));
  view.backend.fallback(RULES, ok({ version: 5, rules: [] }));
  await pasteIdToken();
  return view;
}
const page = (rows) => ok({ data: rows, total: rows.length, page: 0, limit: 20 });

describe('survey follow-ups', () => {
  it('lists the queue with the reason and filters by status', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback(LIST, page([ITEM, { ...ITEM, id: 'f2', reason: 'contact_requested', ruleKey: null, hasAccount: false, status: 'resolved' }]));
    expect(await screen.findByText('Rule low_nps', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Asked to be contacted')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Reply' })[1].disabled).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'open' } });
    await screen.findByText('Rule low_nps');
    expect(backend.last(LIST).url).toContain('status=open');
  });

  it('changes the status with the item version and sends the note only when it changed', async () => {
    const { backend } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback(LIST, page([ITEM]));
    backend.on(`POST ${ROUTE('status')}`, ok({ ...ITEM, status: 'in_progress', version: 3 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Status' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Status'), { target: { value: 'in_progress' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await toast('Follow-up updated')).toBeTruthy();
    expect(backend.last(`POST ${ROUTE('status')}`).body).toEqual({ version: 2, status: 'in_progress' });
  });

  it('assigns, then clears with null', async () => {
    const { backend } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback(LIST, page([{ ...ITEM, assigneeAuthIdentityId: 'auth_1' }]));
    backend.on(`POST ${ROUTE('assignment')}`, ok({ ...ITEM, version: 3 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Assign' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Staff identity ID'), { target: { value: '' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await toast('Assignment cleared')).toBeTruthy();
    expect(backend.last(`POST ${ROUTE('assignment')}`).body).toEqual({ version: 2, assigneeAuthIdentityId: null });
  });

  it('replies after checking the text, and explains a refusal', async () => {
    const { backend } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback(LIST, page([ITEM]));
    fireEvent.click(await screen.findByRole('button', { name: 'Reply' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send reply' }));
    expect(await within(dialog).findByText('Write a reply.')).toBeTruthy();
    expect(backend.last(`PUT ${ROUTE('reply')}`)).toBeUndefined();
    backend.on(`PUT ${ROUTE('reply')}`, fail(409, 'CONFLICT', 'The follow-up changed'));
    fireEvent.change(within(dialog).getByLabelText('Reply'), { target: { value: ' Thank you ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send reply' }));
    expect(await toast('Not saved')).toBeTruthy();
    expect(backend.last(`PUT ${ROUTE('reply')}`).body).toEqual({ version: 2, reply: 'Thank you' });
  });

  it('reads the contact only after the person asks, and warns that it is audited', async () => {
    const { backend } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback(LIST, page([ITEM]));
    backend.on(`GET ${ROUTE('contact')}`, ok({ followUpId: 'f1', name: 'Lan', contactType: 'phone', contactValue: '0901234567', inApp: true }));
    fireEvent.click(await screen.findByRole('button', { name: 'Contact' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/recorded in the audit log/)).toBeTruthy();
    expect(backend.last(`GET ${ROUTE('contact')}`)).toBeUndefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Show contact' }));
    expect(await within(dialog).findByText('0901234567')).toBeTruthy();
  });

  it('is not shown without the survey permission and sends no request', async () => {
    const { backend } = await at('/feedback/surveys/sv1/follow-ups', meResponse({ stores: [{ storeId: 's1', permissions: ['catalog.read'] }] }));
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(backend.last(LIST)).toBeUndefined();
  });

  it('edits the follow-up rules: only scale questions, the survey version, replace-all', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(WITH_NPS));
    backend.fallback(LIST, page([]));
    backend.fallback(RULES, ok({ version: 7, rules: [{ key: 'low_nps', questionKey: 'nps', op: 'lte', value: 6 }] }));
    expect(await screen.findByDisplayValue('low_nps', {}, { timeout: 5000 })).toBeTruthy();
    const question = screen.getByLabelText('When the answer to');
    expect(within(question).queryByRole('option', { name: 'Vì sao?' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    backend.on(PUT_RULES, ok({ version: 8, rules: [{ key: 'low_nps', questionKey: 'nps', op: 'lte', value: 5 }] }));
    fireEvent.change(screen.getByLabelText('Score'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(await toast('Rules saved')).toBeTruthy();
    expect(backend.last(PUT_RULES).body).toEqual({ version: 7, rules: [{ key: 'low_nps', questionKey: 'nps', op: 'lte', value: 5 }] });
  });

  it('refuses an out-of-range score without a request and shows the backend reason otherwise', async () => {
    const { backend } = await at('/feedback/surveys/sv1/follow-ups');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(WITH_NPS));
    backend.fallback(LIST, page([]));
    backend.fallback(RULES, ok({ version: 7, rules: [{ key: 'low_nps', questionKey: 'nps', op: 'lte', value: 6 }] }));
    fireEvent.change(await screen.findByLabelText('Score', {}, { timeout: 5000 }), { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(await screen.findByText(/Use 0 to 10/)).toBeTruthy();
    expect(backend.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    backend.on(PUT_RULES, fail(409, 'CONFLICT', 'The survey was changed'));
    fireEvent.change(screen.getByLabelText('Score'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(await screen.findByText(/reloaded/)).toBeTruthy();
  });
});
