import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, ErrorKind } from '../../api/api-error.js';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { describeError, ErrorState } from './ErrorState.jsx';

afterEach(cleanup);

const err = (kind, errors = [], extra = {}) => new ApiRequestError({ kind, errors, requestId: 'req-9', ...extra });

describe('describeError', () => {
  it.each([
    [ErrorKind.UNAUTHORIZED, /Session expired/, false],
    [ErrorKind.FORBIDDEN, /Access denied/, false],
    [ErrorKind.SERVER, /Something went wrong/, true],
    [ErrorKind.NETWORK, /Cannot reach the server/, true],
  ])('%s -> own copy (retryable: %s)', (kind, title, retryable) => {
    const d = describeError(err(kind, [{ code: 'INTERNAL_ERROR', message: 'stack trace leak?' }]));
    expect(d.title).toMatch(title);
    expect(d.body).not.toMatch(/stack trace/); // infrastructure messages are not shown verbatim
    expect(d.retryable).toBe(retryable);
  });

  it('422 shows the backend domain message, not retryable', () => {
    const d = describeError(err(ErrorKind.UNPROCESSABLE, [{ code: 'VALIDATION_ERROR', message: 'The survey is closed' }]));
    expect(d.body).toBe('The survey is closed');
    expect(d.retryable).toBe(false);
  });

  it('step-up requirement gets its own message', () => {
    const d = describeError(err(ErrorKind.FORBIDDEN, [{ code: 'STEP_UP_REQUIRED', message: 'x' }]));
    expect(d.title).toBe('Verification required');
  });

  it('non-API errors get a generic retryable message', () => {
    expect(describeError(new Error('boom'))).toMatchObject({ title: 'Something went wrong', retryable: true });
  });
});

describe('ErrorState', () => {
  it('renders an alert with the request reference and a retry button for transient failures', () => {
    const onRetry = vi.fn();
    render(<ErrorState error={err(ErrorKind.NETWORK)} onRetry={onRetry} />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/Cannot reach the server/);
    expect(alert.textContent).toMatch(/req-9/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('offers no retry for a permission failure', () => {
    render(<ErrorState error={err(ErrorKind.FORBIDDEN)} onRetry={() => {}} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('ErrorBoundary', () => {
  it('shows a failure state instead of a blank page, and recovers on retry', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;
    function Flaky() {
      if (shouldThrow) throw new Error('render failed');
      return <p>Recovered content</p>;
    }
    render(<ErrorBoundary><Flaky /></ErrorBoundary>);
    expect(screen.getByRole('alert').textContent).toMatch(/Something went wrong/);

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Recovered content')).toBeTruthy();
  });
});
