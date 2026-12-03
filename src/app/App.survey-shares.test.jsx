// Survey result links, restricted grants, responses and featured answers (TASK-029, backend E16-T13) through the real app.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const SURVEY = {
  id: 'sv1', storeId: 's1', name: 'After delivery', trigger: 'post_delivery', status: 'active', version: 5, scopeType: 'store', audience: 'customer', open: true, responseCount: 3, currentVersion: 1,
  current: { version: 1, respondentMode: 'identified', defaultLocale: 'vi', questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' }, required: true }, { key: 'why', type: 'text', label: { vi: 'Vì sao?' }, required: false }], profileFields: [] },
  versions: [],
};
const SHARE = { id: 'sh1', surveyId: 'sv1', audience: 'restricted', release: 'after_close', includeFeaturedText: true, questionKeys: null, expiresAt: null, revokedAt: null, createdAt: '2026-12-01T10:00:00Z' };
const SHARES = 'GET /stores/s1/feedback/surveys/sv1/result-shares';
const POST_SHARE = 'POST /stores/s1/feedback/surveys/sv1/result-shares';
const GRANTS = 'GET /stores/s1/feedback/surveys/sv1/result-shares/sh1/grants';
const RESPONSES = 'GET /stores/s1/feedback/surveys/sv1/responses';
const RESPONSE = 'GET /stores/s1/feedback/surveys/sv1/responses/r1';
const FEATURED = 'GET /stores/s1/feedback/surveys/sv1/featured-answers';
const FEATURE = '/stores/s1/feedback/surveys/sv1/responses/r1/answers/why/featured';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path) {
  const view = renderApp({ path, me: meResponse() });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  view.backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(SURVEY));
  await pasteIdToken();
  return view;
}

describe('result links', () => {
  it('lists links, makes one and shows its token once', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1/shares');
    backend.fallback(SHARES, ok({ data: [SHARE] }));
    expect(await screen.findByText('Named staff only', {}, { timeout: 5000 })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    backend.on(POST_SHARE, ok({ ...SHARE, id: 'sh2', audience: 'respondents', token: 'TOKEN-ABC' }));
    fireEvent.click(screen.getByRole('button', { name: 'New link' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Who can open it'), { target: { value: 'respondents' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create link' }));
    expect(await screen.findByText('TOKEN-ABC')).toBeTruthy();
    expect(backend.last(POST_SHARE).body).toEqual({ audience: 'respondents', release: 'after_close', expiresAt: null, includeFeaturedText: false, questionKeys: null });
    fireEvent.click(screen.getByRole('button', { name: 'I have copied it' }));
    await waitFor(() => expect(screen.queryByText('TOKEN-ABC')).toBeNull());
  });

  it('refuses "anyone" released after the person answered without sending a request', async () => {
    const { backend } = await at('/feedback/surveys/sv1/shares');
    backend.fallback(SHARES, ok({ data: [] }));
    fireEvent.click(await screen.findByRole('button', { name: 'New link' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Who can open it'), { target: { value: 'anyone' } });
    expect(within(dialog).getByRole('option', { name: 'After the person has answered' }).disabled).toBe(true);
    expect(backend.calls.filter((c) => c.method === 'POST' && c.url.includes('result-shares'))).toHaveLength(0);
  });

  it('revokes after a confirmation', async () => {
    const { backend } = await at('/feedback/surveys/sv1/shares');
    backend.fallback(SHARES, ok({ data: [SHARE] }));
    backend.on('DELETE /stores/s1/feedback/surveys/sv1/result-shares/sh1', ok({ ...SHARE, revokedAt: '2026-12-03T10:00:00Z' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke' }, { timeout: 5000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoke link' }));
    expect(await toast('Link revoked')).toBeTruthy();
  });

  it('adds a named person by email and says when no staff member matches', async () => {
    const { backend } = await at('/feedback/surveys/sv1/shares');
    backend.fallback(SHARES, ok({ data: [SHARE] }));
    backend.fallback(GRANTS, ok({ data: [{ shareId: 'sh1', userId: 'u1', createdAt: '2026-12-02T10:00:00Z' }] }));
    fireEvent.click(await screen.findByRole('button', { name: 'People' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('u1')).toBeTruthy();
    backend.on('POST /stores/s1/feedback/surveys/sv1/result-shares/sh1/grants', fail(404, 'NOT_FOUND', 'No such user'));
    fireEvent.change(within(dialog).getByLabelText('Staff email'), { target: { value: 'who@example.com' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add person' }));
    expect(await within(dialog).findByText(/No active staff member has that address/)).toBeTruthy();
    expect(JSON.stringify(backend.calls.filter((c) => c.method === 'GET'))).not.toContain('who@example.com');
  });
});

describe('responses and featured answers', () => {
  const SUMMARY = { id: 'r1', surveyVersion: 1, submittedOn: '2026-12-01', submittedAt: null, authenticated: true, answers: [{ questionKey: 'why', text: 'Giao nhanh' }], maskedContact: 'a***@example.com' };

  it('lists featured answers newest first with the question label', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1/responses');
    backend.fallback(RESPONSES, ok({ data: [], suppressed: false, total: 0, page: 0, limit: 20 }));
    backend.fallback(FEATURED, ok({ data: [{ responseId: 'r1', questionKey: 'why', text: 'Giao nhanh', featuredAt: '2026-12-03T08:15:00Z' }] }));
    expect(await screen.findByText('Giao nhanh', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Vì sao?')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('lists with the contact masked and opens a response only after asking', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1/responses');
    backend.fallback(FEATURED, ok({ data: [] }));
    backend.fallback(RESPONSES, ok({ data: [SUMMARY], suppressed: false, total: 1, page: 0, limit: 20 }));
    expect(await screen.findByText('a***@example.com', {}, { timeout: 5000 })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    expect(backend.calls.filter((c) => c.url.endsWith('/responses/r1'))).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog');
    backend.on(RESPONSE, ok({ ...SUMMARY, name: 'An', contactType: 'email', contactValue: 'an@example.com', answers: [{ questionKey: 'why', text: 'Giao nhanh', featured: false, featuredAt: null }] }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open response' }));
    expect(await within(dialog).findByText('an@example.com')).toBeTruthy();
    backend.on(`PUT ${FEATURE}`, ok({ responseId: 'r1', questionKey: 'why', featuredAt: '2026-12-03T10:00:00Z' }));
    expect(within(dialog).queryByRole('button', { name: 'Remove from featured' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Feature this answer' }));
    expect(await toast('Answer featured')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Feature this answer' })).toBeNull();
    backend.on(`DELETE ${FEATURE}`, ok(null));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove from featured' }));
    expect(await toast('Answer removed from featured')).toBeTruthy();
  });

  it('says why a confidential survey lists nothing yet', async () => {
    const { backend } = await at('/feedback/surveys/sv1/responses');
    backend.fallback(FEATURED, ok({ data: [] }));
    backend.fallback(RESPONSES, ok({ data: [], suppressed: true, total: null, page: 0, limit: 20 }));
    expect(await screen.findByText('Hidden: too few answers', {}, { timeout: 5000 })).toBeTruthy();
  });
});
