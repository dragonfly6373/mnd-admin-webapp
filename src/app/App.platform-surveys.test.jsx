// Platform surveys and survey templates (TASK-029, backend E16-T10 and E16-T15): read only lists behind the platform code.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SURVEYS = 'GET /system/feedback/surveys';
const TEMPLATES = 'GET /system/feedback/survey-templates';
const admin = () => meResponse({ stores: [], platformPermissions: ['platform.feedback.surveys.manage'], mfaEnabled: true });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, me = admin()) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

describe('platform surveys and templates', () => {
  it('lists the platform surveys', async () => {
    const { backend, container } = await at('/system/feedback/surveys');
    backend.fallback(SURVEYS, ok({ data: [{ id: 'p1', name: 'Staff check-in', trigger: 'periodic', status: 'active', currentVersion: 2, closesAt: null, createdAt: '2026-11-20T10:00:00Z', audience: 'staff' }], total: 1, page: 0, limit: 20 }));
    expect(await screen.findByText('Staff check-in', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('No due date')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('lists template versions with their state', async () => {
    const { backend, container } = await at('/system/feedback/survey-templates');
    backend.fallback(TEMPLATES, ok({ data: [
      { code: 'nps_basic', version: 2, name: 'Basic NPS', status: 'active', respondentMode: 'identified', questions: [{ key: 'nps' }], publishedAt: '2026-11-20T10:00:00Z', retiredAt: null },
      { code: 'nps_basic', version: 1, name: 'Basic NPS', status: 'retired', respondentMode: 'identified', questions: [], publishedAt: '2026-10-20T10:00:00Z', retiredAt: '2026-11-20T10:00:00Z' },
    ] }));
    expect(await screen.findAllByText('Basic NPS', {}, { timeout: 5000 })).toHaveLength(2);
    expect(screen.getByText('Retired')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('retires one active template version after a confirmation', { timeout: 20000 }, async () => {
    const { backend } = await at('/system/feedback/survey-templates');
    const rows = [
      { code: 'nps_basic', version: 2, name: 'Basic NPS', status: 'active', respondentMode: 'identified', questions: [], publishedAt: '2026-11-20T10:00:00Z', retiredAt: null },
      { code: 'nps_basic', version: 1, name: 'Basic NPS', status: 'retired', respondentMode: 'identified', questions: [], publishedAt: '2026-10-20T10:00:00Z', retiredAt: '2026-11-20T10:00:00Z' },
    ];
    backend.fallback(TEMPLATES, ok({ data: rows }));
    backend.on('POST /system/feedback/survey-templates/nps_basic/retirement', ok({ data: [{ ...rows[0], status: 'retired', retiredAt: '2026-12-03T10:00:00Z' }, rows[1]] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retire' }, { timeout: 5000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Retire' }));
    expect(await within(screen.getByRole('region', { name: 'Notifications' })).findByText('Template version retired')).toBeTruthy();
    expect(backend.last('POST /system/feedback/survey-templates/nps_basic/retirement').url).toContain('version=2');
  });

  it('says the engine is off on a 404', async () => {
    const { backend } = await at('/system/feedback/surveys');
    backend.fallback(SURVEYS, fail(404, 'NOT_FOUND', 'off'));
    expect(await screen.findByText('Surveys are not available', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('is denied without the platform survey code', async () => {
    const { backend } = await at('/system/feedback/surveys', meResponse());
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(backend.last(SURVEYS)).toBeUndefined();
  });
});
