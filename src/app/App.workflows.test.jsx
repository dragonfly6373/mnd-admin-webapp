// Workflow operations (TASK-013, backend E13-T06 slice B): the run list with its filters, the run detail, and Resume and
// Cancel behind `platform.workflows.operate` (the list and the run also open with `platform.workflows.read`, user decision 2026-12-04, follow-up 5), each confirmed and answered by the server before the screen changes.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const RUN = {
  workflowId: 'order-payment-capture', transactionId: 't1', runId: 'r1', state: 'failed', lastStep: 'capture.charge', lastStepStatus: 'failed', checkpointCount: 3,
  retentionTime: 86400, purgeAfter: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z',
};
const PATH = '/system/workflows/order-payment-capture/t1/r1';
const LIST = 'GET /system/workflows';
const ONE = `GET ${PATH}`;
const RESUME = `POST ${PATH}/resume`;
const CANCEL = `POST ${PATH}/cancel`;
const ME = meResponse({ stores: [], platformPermissions: ['platform.workflows.operate'], mfaEnabled: true });
const READ_ONLY = meResponse({ stores: [], platformPermissions: ['platform.workflows.read'], mfaEnabled: true });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = ME } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

describe('workflow run list', () => {
  it('lists failed runs by default and sends the filters', async () => {
    const { backend, container } = await at('/system/workflows?state=invoking&workflowId=order-payment-capture');
    backend.fallback(LIST, paged([{ ...RUN, state: 'invoking' }]));
    expect(await screen.findByText('capture.charge', {}, { timeout: 5000 })).toBeTruthy();
    const url = backend.last(LIST).url;
    expect(url).toContain('state=invoking');
    expect(url).toContain('workflowId=order-payment-capture');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('asks for failed runs when no state is chosen', async () => {
    const { backend } = await at('/system/workflows');
    backend.fallback(LIST, paged([RUN]));
    expect(await screen.findByRole('link', { name: 'order-payment-capture' }, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(LIST).url).toContain('state=failed');
  });

  it('is denied without the platform workflow code and sends no request', async () => {
    const { backend } = await at('/system/workflows', { me: meResponse() });
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(backend.last(LIST)).toBeUndefined();
  });
});

describe('workflow run detail', () => {
  it('shows the run and retries it only after the server answers', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok(RUN));
    backend.on(RESUME, ok({ ...RUN, state: 'invoking' }));
    expect(await screen.findByText('capture.charge', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel run' })).toBeNull(); // a failed run cannot be canceled
    fireEvent.click(screen.getByRole('button', { name: 'Resume run' }));
    const dialog = await screen.findByRole('dialog');
    expect(backend.last(RESUME)).toBeUndefined(); // nothing is sent before the confirmation
    backend.fallback(ONE, ok({ ...RUN, state: 'invoking' })); // the reload after the answer
    fireEvent.click(within(dialog).getByRole('button', { name: 'Resume run' }));
    expect(await toast('Run reopened')).toBeTruthy();
    expect(backend.last(RESUME)).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Resume run' })).toBeNull());
  });

  it('says that cancel does not undo completed steps, and cancels an unfinished run', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...RUN, state: 'invoking' }));
    backend.on(CANCEL, ok({ ...RUN, state: 'failed', lastStep: 'operator.cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel run' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/does NOT undo the steps that already completed/)).toBeTruthy();
    backend.fallback(ONE, ok({ ...RUN, state: 'failed', lastStep: 'operator.cancel' })); // the reload after the answer
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel run' }));
    expect(await toast('Run canceled')).toBeTruthy();
    expect(await screen.findByText('operator.cancel')).toBeTruthy();
  });

  it('explains a 409 and reloads the run', { timeout: 20000 }, async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok(RUN));
    backend.on(RESUME, fail(409, 'CONFLICT', 'workflowNotFailed: only a failed run can be resumed'));
    fireEvent.click(await screen.findByRole('button', { name: 'Resume run' }, { timeout: 5000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Resume run' }));
    expect(await toast('Run not changed')).toBeTruthy();
    expect(await screen.findByText(/resume needs a failed run/)).toBeTruthy();
  });

  it('hides the actions of a finished run', async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...RUN, state: 'done' }));
    await screen.findByText('capture.charge', {}, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Resume run' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel run' })).toBeNull();
  });

  it('shows the retention time in units, the last step status and the purge date of a finished run', async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...RUN, state: 'done', lastStepStatus: 'done', retentionTime: 5400, purgeAfter: '2026-12-03T11:30:00Z' }));
    await screen.findByText('capture.charge', {}, { timeout: 5000 });
    expect(screen.getByText('Last step status')).toBeTruthy();
    expect(screen.getByText('90 minutes')).toBeTruthy();
    expect(screen.getByText('Purge after')).toBeTruthy();
    expect(screen.queryByText(/Not scheduled/)).toBeNull();
  });

  it('says a run with no retention time is kept and has no purge date', async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, ok({ ...RUN, retentionTime: null, purgeAfter: null }));
    await screen.findByText('capture.charge', {}, { timeout: 5000 });
    expect(screen.getByText(/Kept \(no retention time\)/)).toBeTruthy();
    expect(screen.getByText(/Not scheduled/)).toBeTruthy();
  });

  it('shows a missing run', async () => {
    const { backend } = await at(PATH);
    backend.fallback(ONE, fail(404, 'NOT_FOUND', 'Workflow run not found'));
    expect(await screen.findByText('Run not found', {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe('read-only access (platform.workflows.read)', () => {
  it('opens the list with the read code alone', async () => {
    const { backend } = await at('/system/workflows', { me: READ_ONLY });
    backend.fallback(LIST, paged([RUN]));
    expect(await screen.findByRole('link', { name: 'order-payment-capture' }, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(LIST)).toBeDefined();
  });

  it('shows the run without Resume or Cancel and says which permission they need', async () => {
    const { backend } = await at(PATH, { me: READ_ONLY });
    backend.fallback(ONE, ok(RUN));
    expect(await screen.findByText('capture.charge', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Resume run' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel run' })).toBeNull();
    expect(screen.getByText('Resuming and canceling need another permission.')).toBeTruthy();
  });

  it('keeps Resume for a holder of both codes', async () => {
    const both = meResponse({ stores: [], platformPermissions: ['platform.workflows.read', 'platform.workflows.operate'], mfaEnabled: true });
    const { backend } = await at(PATH, { me: both });
    backend.fallback(ONE, ok(RUN));
    expect(await screen.findByRole('button', { name: 'Resume run' }, { timeout: 5000 })).toBeTruthy();
  });
});
