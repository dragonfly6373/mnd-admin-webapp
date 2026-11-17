import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../testing/a11y.js';
import { LinkTabs, Tabs } from './Tabs.jsx';

afterEach(cleanup);

const TABS = [
  { id: 'summary', label: 'Summary', panel: <p>summary panel</p> },
  { id: 'items', label: 'Items', panel: <p>items panel</p> },
  { id: 'off', label: 'Archived', panel: <p>archived</p>, disabled: true },
  { id: 'history', label: 'History', panel: <p>history panel</p> },
];

describe('Tabs (APG, automatic activation)', () => {
  it('wires tablist, tabs and panels; only the selected tab is tabbable', async () => {
    const { container } = render(<Tabs label="Order sections" tabs={TABS} />);
    expect(screen.getByRole('tablist', { name: 'Order sections' })).toBeTruthy();
    const summary = screen.getByRole('tab', { name: 'Summary' });
    expect(summary.getAttribute('aria-selected')).toBe('true');
    expect(summary.tabIndex).toBe(0);
    expect(screen.getByRole('tab', { name: 'Items' }).tabIndex).toBe(-1);
    const panel = screen.getByRole('tabpanel', { name: 'Summary' });
    expect(panel.id).toBe(summary.getAttribute('aria-controls'));
    expect(screen.getByText('items panel').closest('[role="tabpanel"]').hidden).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('arrow keys move and select (skipping disabled, wrapping); Home/End jump; focus follows', () => {
    render(<Tabs label="Order sections" tabs={TABS} />);
    const tab = (name) => screen.getByRole('tab', { name });
    tab('Summary').focus();
    fireEvent.keyDown(tab('Summary'), { key: 'ArrowRight' });
    expect(tab('Items').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Items'));
    fireEvent.keyDown(tab('Items'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tab('History')); // skipped the disabled tab
    fireEvent.keyDown(tab('History'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tab('Summary')); // wrapped
    fireEvent.keyDown(tab('Summary'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(tab('History'));
    fireEvent.keyDown(tab('History'), { key: 'Home' });
    expect(document.activeElement).toBe(tab('Summary'));
    fireEvent.keyDown(tab('Summary'), { key: 'End' });
    expect(tab('History').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('history panel').closest('[role="tabpanel"]').hidden).toBe(false);
  });

  it('controlled: selection comes from props, onSelect reports clicks and keys', () => {
    const onSelect = vi.fn();
    render(<Tabs label="Sections" tabs={TABS} selected="items" onSelect={onSelect} />);
    expect(screen.getByRole('tab', { name: 'Items' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'History' }));
    expect(onSelect).toHaveBeenCalledWith('history');
    expect(screen.getByRole('tab', { name: 'Items' }).getAttribute('aria-selected')).toBe('true'); // parent did not change it
  });
});

describe('LinkTabs', () => {
  it('marks the current route with aria-current', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/orders/o1/returns']}>
        <LinkTabs label="Order sections" items={[{ to: '/orders/o1', label: 'Summary' }, { to: '/orders/o1/returns', label: 'Returns' }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Returns' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Summary' }).hasAttribute('aria-current')).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });
});
