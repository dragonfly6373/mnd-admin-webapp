import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotificationProvider, useNotify } from './NotificationProvider.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Trigger({ tone, title = `${tone} message` }) {
  const { notify } = useNotify();
  return <button type="button" onClick={() => notify({ tone, title, body: 'details' })}>{`notify ${tone}`}</button>;
}

const region = () => screen.getByRole('region', { name: 'Notifications' });

describe('NotificationProvider', () => {
  it('keeps an always-present polite live region', () => {
    render(<NotificationProvider><p>app</p></NotificationProvider>);
    expect(region().getAttribute('aria-live')).toBe('polite');
    expect(region().children).toHaveLength(0);
  });

  it('success toasts dismiss themselves; danger toasts stay, are role=alert, and can be dismissed', () => {
    vi.useFakeTimers();
    render(
      <NotificationProvider autoDismissMs={1000}>
        <Trigger tone="success" />
        <Trigger tone="danger" />
      </NotificationProvider>,
    );
    fireEvent.click(screen.getByText('notify success'));
    fireEvent.click(screen.getByText('notify danger'));
    expect(within(region()).getByText('success message')).toBeTruthy();
    expect(within(region()).getByRole('alert').textContent).toContain('danger message');

    act(() => vi.advanceTimersByTime(1000));
    expect(within(region()).queryByText('success message')).toBeNull();
    expect(within(region()).getByText('danger message')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss: danger message' }));
    expect(region().children).toHaveLength(0);
  });

  it('keeps at most five toasts and maps unknown tones to info', () => {
    render(<NotificationProvider><Trigger tone="weird" /></NotificationProvider>);
    for (let i = 0; i < 7; i += 1) fireEvent.click(screen.getByText('notify weird'));
    expect(region().children).toHaveLength(5);
    expect(region().children[0].className).toContain('alert--info');
  });

  it('useNotify fails loudly outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger tone="info" />)).toThrow(/NotificationProvider/);
  });
});
