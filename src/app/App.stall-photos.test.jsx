// Stall photos (TASK-031 slice 3) through the real app: the stall's own list with upload, order and removal, and the platform
// review queue (backend E19-T15, E19-T16). Images are fetched with the bearer token and shown from object URLs.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const LIST = 'GET /stores/s1/local-market/stall/photos';
const UPLOAD = 'POST /stores/s1/local-market/stall/photos';
const ORDER = 'PUT /stores/s1/local-market/stall/photos/order';
const SIZES = [{ size: 800, width: 800, height: 600, byteLength: 1000 }, { size: 1600, width: 1600, height: 1200, byteLength: 3000 }];
const photo = (id, status, extra = {}) => ({ id, status, caption: `Photo ${id}`, position: 0, reviewReason: null, reviewedAt: null, sizes: SIZES, createdAt: '2026-12-01T10:00:00Z', ...extra });
const jpeg = () => new Response('x', { status: 200, headers: { 'Content-Type': 'image/jpeg' } });

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function stall(path = '/settings/stall/photos') {
  const view = renderApp({ path, me: meResponse(), storeKinds: { s1: 'market_stall' } });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  view.backend.fallback('GET /stores/s1/local-market/stall/photos/a/800', jpeg);
  view.backend.fallback('GET /stores/s1/local-market/stall/photos/b/800', jpeg);
  await pasteIdToken();
  return view;
}

describe('stall photos (store side)', () => {
  it('lists the photos with status and reason, and loads thumbnails with the token', { timeout: 20000 }, async () => {
    const { backend, container } = await stall();
    backend.fallback(LIST, ok([photo('a', 'APPROVED'), photo('b', 'REJECTED', { reviewReason: 'Too blurry', sizes: [] })]));
    expect(await screen.findByText('Approved', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Too blurry')).toBeTruthy();
    expect(screen.getByText('The images were erased after rejection.')).toBeTruthy();
    await waitFor(() => expect(document.querySelector('img[alt="Photo a"]')).toBeTruthy(), { timeout: 5000 });
    expect(backend.last('GET /stores/s1/local-market/stall/photos/a/800').headers.get('Authorization')).toMatch(/^Bearer /);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('uploads a photo as multipart with its caption', { timeout: 20000 }, async () => {
    const { backend, container } = await stall();
    backend.fallback(LIST, ok([]));
    backend.on(UPLOAD, ok(photo('n', 'PENDING')));
    await screen.findByText('No photos yet', {}, { timeout: 5000 });
    const input = container.querySelector('input[type="file"]');
    const file = new File(['abc'], 'front.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText(/Caption/), { target: { value: 'Front' } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    expect(await toast('Photo uploaded')).toBeTruthy();
    const form = backend.last(UPLOAD).body;
    expect(form.get('caption')).toBe('Front');
    expect(form.get('file').name).toBe('front.png');
  });

  it('refuses a GIF before sending', async () => {
    const { backend, container } = await stall();
    backend.fallback(LIST, ok([]));
    await screen.findByText('No photos yet', {}, { timeout: 5000 });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'a.gif', { type: 'image/gif' })] } });
    expect(await screen.findByText(/this file type is not accepted/)).toBeTruthy();
    expect(backend.last(UPLOAD)).toBeUndefined();
  });

  it('reorders the live photos and removes one after asking', { timeout: 20000 }, async () => {
    const { backend } = await stall();
    backend.fallback(LIST, ok([photo('a', 'APPROVED'), photo('b', 'PENDING')]));
    backend.on(ORDER, ok([photo('b', 'PENDING'), photo('a', 'APPROVED')]));
    fireEvent.click(await screen.findByRole('button', { name: 'Move Photo b earlier' }, { timeout: 5000 }));
    await waitFor(() => expect(backend.last(ORDER)).toBeTruthy());
    expect(backend.last(ORDER).body).toEqual({ photoIds: ['b', 'a'] });
    backend.on('DELETE /stores/s1/local-market/stall/photos/a', ok([photo('b', 'PENDING')]));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Photo a' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }));
    expect(await toast('Photo removed')).toBeTruthy();
  });

  it('explains a full stall (409) on upload', { timeout: 20000 }, async () => {
    const { backend, container } = await stall();
    backend.fallback(LIST, ok([]));
    backend.on(UPLOAD, fail(409, 'CONFLICT', 'A stall can have at most 6 pending or approved photos'));
    await screen.findByText('No photos yet', {}, { timeout: 5000 });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [new File(['abc'], 'a.jpg', { type: 'image/jpeg' })] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    expect(await screen.findByText(/at most 6 pending or approved photos/)).toBeTruthy();
  });
});

describe('stall photo review queue (platform)', () => {
  const me = () => meResponse({ stores: [], platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });
  const QUEUE = 'GET /system/local-market/stall-photos';

  async function platform(path = '/system/local-market/stall-photos') {
    const view = renderApp({ path, me: me() });
    view.backend.on('POST /auth/login', sessionLogin());
    view.backend.fallback('GET /system/local-market/stall-photos/p1/800', jpeg);
    await pasteIdToken();
    return view;
  }

  it('lists pending photos oldest first and approves one', { timeout: 20000 }, async () => {
    const { backend } = await platform();
    backend.fallback(QUEUE, paged([photo('p1', 'PENDING', { stallId: 'st1' })]));
    backend.on('POST /system/local-market/stall-photos/p1/approve', ok(photo('p1', 'APPROVED', { stallId: 'st1' })));
    expect(await screen.findByRole('button', { name: 'Actions for photo Photo p1' }, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(QUEUE).url).toContain('status=PENDING');
    fireEvent.click(screen.getByRole('button', { name: 'Actions for photo Photo p1' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Approve' }));
    expect(await toast('Photo approved')).toBeTruthy();
  });

  it('rejects with a reason', { timeout: 20000 }, async () => {
    const { backend } = await platform();
    backend.fallback(QUEUE, paged([photo('p1', 'PENDING', { stallId: 'st1' })]));
    backend.on('POST /system/local-market/stall-photos/p1/reject', ok(photo('p1', 'REJECTED', { stallId: 'st1' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for photo Photo p1' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject photo' }));
    expect(await within(dialog).findByText('Enter a reason. The stall sees it.')).toBeTruthy();
    expect(backend.last('POST /system/local-market/stall-photos/p1/reject')).toBeUndefined();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'Not the stall' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject photo' }));
    expect(await toast('Photo rejected')).toBeTruthy();
    expect(backend.last('POST /system/local-market/stall-photos/p1/reject').body).toEqual({ reason: 'Not the stall' });
  });

  it('says local market is off on a 404', async () => {
    const { backend } = await platform();
    backend.fallback(QUEUE, fail(404, 'NOT_FOUND', 'off'));
    expect(await screen.findByText('Not available', {}, { timeout: 5000 })).toBeTruthy();
  });
});
