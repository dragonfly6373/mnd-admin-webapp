// The dev-only /__ui review page: every Plan 6 widget rendered together in the real app, checked with axe.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { renderApp } from './testing/render-app.jsx';

afterEach(cleanup);

describe('/__ui widget review page (dev builds only)', () => {
  it('renders without a session and has no WCAG A/AA violations', async () => {
    const { container } = renderApp({ path: '/__ui' });
    expect(await screen.findByRole('heading', { level: 1, name: 'UI widgets' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('the sample form shows a focused error summary linked to the field', async () => {
    renderApp({ path: '/__ui' });
    fireEvent.click(await screen.findByRole('button', { name: 'Save (shows the error summary)' }));
    const summary = await screen.findByRole('region', { name: 'Fix the following, then try again' });
    expect(document.activeElement).toBe(summary);
    expect(screen.getByRole('textbox', { name: 'Store name (required)' }).getAttribute('aria-invalid')).toBe('true');
  });
});
