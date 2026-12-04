import { QueryClient, QueryClientProvider, focusManager, useQuery } from '@tanstack/react-query';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollEvery, POLL_LIST_MS } from './polling.js';

let calls;
function Probe() {
  useQuery({ queryKey: ['poll'], queryFn: async () => ++calls, ...pollEvery(POLL_LIST_MS) });
  return null;
}

beforeEach(() => {
  calls = 0;
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('pollEvery', () => {
  it('polls while the tab is visible and pauses while it is hidden', async () => {
    render(<QueryClientProvider client={new QueryClient()}><Probe /></QueryClientProvider>);
    await tick(0);
    expect(calls).toBe(1);
    await tick(POLL_LIST_MS);
    expect(calls).toBe(2);
    await act(async () => focusManager.setFocused(false));
    await tick(POLL_LIST_MS * 3);
    expect(calls).toBe(2);
    await act(async () => focusManager.setFocused(true));
    await tick(0);
    expect(calls).toBeGreaterThanOrEqual(3); // refetched on return
  });
});
