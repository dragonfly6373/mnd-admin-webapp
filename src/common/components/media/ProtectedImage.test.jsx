import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { ProtectedImage } from './ProtectedImage.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function view(client) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiClientProvider client={client}>
        <ProtectedImage path="/p/1/800" alt="Front of the stall" fallback="No image" />
      </ApiClientProvider>
    </QueryClientProvider>,
  );
}

describe('ProtectedImage', () => {
  it('fetches the bytes through the client and shows them from an object URL, revoked on unmount', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:abc');
    URL.revokeObjectURL = vi.fn();
    const get = vi.fn(async () => ({ data: new Blob(['x'], { type: 'image/jpeg' }) }));
    const { unmount } = view({ get });
    const img = await screen.findByRole('img', { name: 'Front of the stall' });
    expect(img.getAttribute('src')).toBe('blob:abc');
    expect(get).toHaveBeenCalledWith('/p/1/800', expect.objectContaining({ binary: true }));
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:abc');
  });

  it('says so when the image cannot be read', async () => {
    view({ get: vi.fn(async () => { throw new Error('nope'); }) });
    expect(await screen.findByText('No image')).toBeTruthy();
  });
});
