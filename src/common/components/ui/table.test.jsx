import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, ErrorKind } from '../../api/api-error.js';
import { axeViolations } from '../../testing/a11y.js';
import { DataTable } from './DataTable.jsx';
import { Pagination } from './Pagination.jsx';

afterEach(cleanup);

const ROWS = [
  { id: 'o1', number: 'SAMPLE-2041', customer: 'Customer A', total: 450000 },
  { id: 'o2', number: 'SAMPLE-2042', customer: 'Customer B', total: 1200000 },
  { id: 'o3', number: 'SAMPLE-2043', customer: 'Customer C', total: 320000 },
];
const COLUMNS = [
  { id: 'number', header: 'Order', rowHeader: true, sortable: true, cell: (r) => r.number },
  { id: 'customer', header: 'Customer', cell: (r) => r.customer },
  { id: 'total', header: 'Total', align: 'end', sortable: true, cell: (r) => r.total },
];

function Table(props) {
  const [sort, setSort] = useState({ id: 'number', direction: 'ascending' });
  const [selected, setSelected] = useState(new Set());
  return (
    <DataTable
      caption="Sample orders"
      columns={COLUMNS}
      rows={ROWS}
      getRowLabel={(r) => r.number}
      sort={sort}
      onSortChange={setSort}
      selected={selected}
      onSelectionChange={setSelected}
      rowActions={(r) => [{ id: 'view', label: 'View', onSelect: () => props.onView?.(r.id) }]}
      {...props}
    />
  );
}

describe('DataTable', () => {
  it('captioned scroll region; row headers; numeric cells; axe-clean', async () => {
    const { container } = render(<Table />);
    expect(screen.getByRole('region', { name: 'Sample orders' }).tabIndex).toBe(0);
    expect(screen.getByRole('rowheader', { name: 'SAMPLE-2042' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: '450000' }).className).toBe('cell--end text-numeric');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows no action menu for a row that has no action (booking transitions, TASK-027)', () => {
    render(<Table rowActions={(r) => (r.id === 'o2' ? [] : [{ id: 'view', label: 'View', onSelect: () => {} }])} />);
    expect(screen.getByRole('button', { name: 'Actions for SAMPLE-2041' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Actions for SAMPLE-2042' })).toBeNull();
  });

  it('sortable headers are buttons with aria-sort that cycle ascending/descending', () => {
    render(<Table />);
    const order = screen.getByRole('columnheader', { name: /Order/ });
    const total = screen.getByRole('columnheader', { name: /Total/ });
    expect(order.getAttribute('aria-sort')).toBe('ascending');
    expect(total.getAttribute('aria-sort')).toBe('none');
    expect(screen.getByRole('columnheader', { name: 'Customer' }).hasAttribute('aria-sort')).toBe(false);
    fireEvent.click(within(order).getByRole('button'));
    expect(order.getAttribute('aria-sort')).toBe('descending');
    fireEvent.click(within(total).getByRole('button'));
    expect(total.getAttribute('aria-sort')).toBe('ascending');
    expect(order.getAttribute('aria-sort')).toBe('none');
  });

  it('row selection with a tri-state select-all', () => {
    render(<Table />);
    const all = screen.getByRole('checkbox', { name: 'Select all rows' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select SAMPLE-2042' }));
    expect(all.indeterminate).toBe(true);
    expect(all.checked).toBe(false);
    expect(screen.getByRole('rowheader', { name: 'SAMPLE-2042' }).closest('tr').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(all);
    const deselect = screen.getByRole('checkbox', { name: 'Deselect all rows' });
    expect(deselect.checked).toBe(true);
    expect(deselect.indeterminate).toBe(false);
    fireEvent.click(deselect);
    expect(screen.getAllByRole('checkbox').every((c) => !c.checked)).toBe(true);
  });

  it('row actions use a labelled menu per row', () => {
    const onView = vi.fn();
    render(<Table onView={onView} />);
    fireEvent.click(screen.getByRole('button', { name: 'Actions for SAMPLE-2043' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'View' }));
    expect(onView).toHaveBeenCalledWith('o3');
  });

  it('loading (first load), refetching, error and empty states', () => {
    const { rerender } = render(<DataTable caption="Orders" columns={COLUMNS} rows={[]} loading />);
    expect(screen.getByRole('status').textContent).toBe('Loading…');
    rerender(<DataTable caption="Orders" columns={COLUMNS} rows={ROWS} loading />);
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
    expect(screen.getAllByRole('row')).toHaveLength(4);
    const onRetry = vi.fn();
    rerender(<DataTable caption="Orders" columns={COLUMNS} rows={ROWS} error={new ApiRequestError({ kind: ErrorKind.NETWORK })} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.queryByText('SAMPLE-2041')).toBeNull();
    rerender(<DataTable caption="Orders" columns={COLUMNS} rows={[]} empty={<p>No orders yet</p>} />);
    expect(screen.getByText('No orders yet').closest('td').colSpan).toBe(3);
  });
});

describe('Pagination', () => {
  it('shows the 1-based range and pages; buttons disable at the ends; limit select', async () => {
    const onPageChange = vi.fn();
    const onLimitChange = vi.fn();
    const { container, rerender } = render(<Pagination page={0} limit={20} total={57} onPageChange={onPageChange} onLimitChange={onLimitChange} />);
    expect(screen.getByText('Showing 1–20 of 57')).toBeTruthy();
    expect(screen.getByText('Page 1 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
    fireEvent.change(screen.getByRole('combobox', { name: 'Rows per page' }), { target: { value: '50' } });
    expect(onLimitChange).toHaveBeenCalledWith(50);
    expect(await axeViolations(container)).toEqual([]);
    rerender(<Pagination page={2} limit={20} total={57} onPageChange={onPageChange} />);
    expect(screen.getByText('Showing 41–57 of 57')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true);
    rerender(<Pagination page={0} limit={20} total={0} onPageChange={onPageChange} />);
    expect(screen.getByText('No results')).toBeTruthy();
  });
});

describe('DataTable stacked', () => {
  it('adds the stacked class and labels each non-header cell with its column header', () => {
    render(<DataTable caption="Orders" stacked columns={COLUMNS} rows={[{ id: 'o1', number: '#1', total: '10' }]} />);
    expect(screen.getByRole('table').className).toContain('data-table--stacked');
    expect(screen.getByRole('cell', { name: '10' }).getAttribute('data-label')).toBe('Total');
    expect(screen.getByRole('rowheader', { name: '#1' }).getAttribute('data-label')).toBeNull();
  });
});
