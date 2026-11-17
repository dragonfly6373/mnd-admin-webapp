import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { axeViolations } from '../../testing/a11y.js';
import { DateRangeField } from './DateRangeField.jsx';
import { FilterBar } from './FilterBar.jsx';
import { SearchInput } from './SearchInput.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('SearchInput', () => {
  it('debounces onChange, clears with the button or Escape, and adopts outside values', async () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { container, rerender } = render(<SearchInput label="Search orders" value="" onChange={onChange} delay={300} />);
    const input = screen.getByRole('searchbox', { name: 'Search orders' });
    fireEvent.change(input, { target: { value: 'sam' } });
    fireEvent.change(input, { target: { value: 'sample' } });
    act(() => vi.advanceTimersByTime(299));
    expect(onChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('sample');
    rerender(<SearchInput label="Search orders" value="sample" onChange={onChange} />);
    vi.useRealTimers();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search orders' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    rerender(<SearchInput label="Search orders" value="from-url" onChange={onChange} />);
    expect(input.value).toBe('from-url');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.value).toBe('');
  });
});

describe('DateRangeField', () => {
  it('binds min/max and reports an out-of-order range as an error', async () => {
    function Range() {
      const [range, setRange] = useState({ from: '2026-11-10', to: '2026-11-17' });
      return <DateRangeField legend="Placed" from={range.from} to={range.to} onChange={setRange} />;
    }
    const { container } = render(<Range />);
    const from = screen.getByLabelText('From');
    const to = screen.getByLabelText('To');
    expect(from.max).toBe('2026-11-17');
    expect(to.min).toBe('2026-11-10');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(from, { target: { value: '2026-11-20' } });
    const group = screen.getByRole('group', { name: 'Placed' });
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(group.getAttribute('aria-describedby')).textContent).toBe('Error: The start date must be on or before the end date.');
  });
});

describe('useUrlFilters + FilterBar', () => {
  function OrdersFilters() {
    const { filters, setFilters, reset } = useUrlFilters({ q: '', status: '', page: '0' });
    const active = [
      filters.q && { key: 'q', label: `Search: ${filters.q}`, onRemove: () => setFilters({ q: '' }) },
      filters.status && { key: 'status', label: `Status: ${filters.status}`, onRemove: () => setFilters({ status: '' }) },
    ].filter(Boolean);
    return (
      <FilterBar label="Order filters" active={active} onClearAll={reset}>
        <SearchInput label="Search orders" value={filters.q} onChange={(q) => setFilters({ q }, { replace: true })} delay={0} />
        <label htmlFor="st">Status</label>
        <select id="st" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })}>
          <option value="">Any</option>
          <option value="open">open</option>
        </select>
        <button type="button" onClick={() => setFilters({ page: String(Number(filters.page) + 1) })}>Next page</button>
        <output>{`page=${filters.page}`}</output>
      </FilterBar>
    );
  }

  const renderAt = (url) => {
    const router = createMemoryRouter([{ path: '/orders', element: <OrdersFilters /> }], { initialEntries: [url] });
    const view = render(<RouterProvider router={router} />);
    return { ...view, router, search: () => router.state.location.search };
  };

  it('reads filters from the URL; defaults are omitted; other query keys are kept', async () => {
    const { search, container } = renderAt('/orders?status=open&ref=mail');
    expect(screen.getByLabelText('Status').value).toBe('open');
    expect(screen.getByRole('button', { name: 'Remove filter Status: open' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter Status: open' }));
    expect(search()).toBe('?ref=mail');
  });

  it('changing a filter resets the page; paging alone keeps filters; back restores them', async () => {
    const { router, search } = renderAt('/orders?status=open');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(search()).toBe('?status=open&page=1');
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } });
    expect(search()).toBe(''); // page back to default 0 and omitted
    await act(() => router.navigate(-1));
    expect(search()).toBe('?status=open&page=1');
    expect(screen.getByText('page=1')).toBeTruthy();
  });

  it('typing replaces the history entry instead of pushing one per keystroke; Clear all resets', async () => {
    const { router, search } = renderAt('/orders');
    const input = screen.getByRole('searchbox', { name: 'Search orders' });
    fireEvent.change(input, { target: { value: 'sam' } });
    await act(() => new Promise((r) => setTimeout(r, 5)));
    fireEvent.change(input, { target: { value: 'sample' } });
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(search()).toBe('?q=sample');
    expect(router.state.historyAction).toBe('REPLACE');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(search()).toBe('');
  });
});
