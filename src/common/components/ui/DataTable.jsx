import { useEffect, useId, useRef } from 'react';
import { EmptyState } from '../feedback/EmptyState.jsx';
import { ErrorState } from '../feedback/ErrorState.jsx';
import { LoadingState } from '../feedback/LoadingState.jsx';
import { Icon } from './Icon.jsx';
import { MenuButton } from './MenuButton.jsx';

const NEXT_DIRECTION = { ascending: 'descending', descending: 'ascending' };

/**
 * Data table (Plan 6). Rendering only: rows and state come from the feature's TanStack Query.
 *
 * @param {object} props
 * @param {string} props.caption  visible table caption (also names the scroll region)
 * @param {Array<{ id: string, header: string, cell: (row) => any, sortable?: boolean, align?: 'end',
 *   rowHeader?: boolean }>} props.columns
 * @param {Array<object>} props.rows
 * @param {(row) => string} [props.getRowId]      default row.id
 * @param {(row) => string} [props.getRowLabel]   names the row in checkbox and action labels; default the row id
 * @param {{ id: string, direction: 'ascending'|'descending' } | null} [props.sort]
 * @param {(sort) => void} [props.onSortChange]   sortable headers become buttons when provided
 * @param {Set<string>} [props.selected]          enables the selection column (with onSelectionChange)
 * @param {(next: Set<string>) => void} [props.onSelectionChange]
 * @param {(row) => Array} [props.rowActions]     MenuButton items per row (a row with no items shows no menu)
 * @param {boolean} [props.loading]  first load (no rows) shows a loading row; with rows, marks the table busy
 * @param {Error|null} [props.error]  shows ErrorState in place of rows
 * @param {() => void} [props.onRetry]
 * @param {any} [props.empty]        content for an empty result; defaults to a generic EmptyState
 * @param {boolean} [props.stacked]  below the medium breakpoint rows stack as blocks, each cell labelled by its column header
 */
export function DataTable({
  caption,
  columns,
  rows,
  getRowId = (row) => row.id,
  getRowLabel,
  sort = null,
  onSortChange,
  selected,
  onSelectionChange,
  rowActions,
  loading = false,
  error = null,
  onRetry,
  empty,
  stickyHeader = false,
  stacked = false,
}) {
  const captionId = useId();
  const selectable = Boolean(selected && onSelectionChange);
  // A row with no action available shows no menu (an empty menu would be a dead control).
  const actionsOf = (row) => {
    const items = rowActions(row);
    return items.length ? <MenuButton label={`Actions for ${labelOf(row)}`} iconOnly items={items} /> : null;
  };
  const labelOf = (row) => (getRowLabel ? getRowLabel(row) : getRowId(row));
  const ids = rows.map(getRowId);
  const selectedCount = selectable ? ids.filter((id) => selected.has(id)).length : 0;
  const allSelected = selectable && ids.length > 0 && selectedCount === ids.length;
  const someSelected = selectable && selectedCount > 0 && !allSelected;
  const columnCount = columns.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0);

  const selectAllRef = useRef(null);
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const toggleAll = () => {
    const next = new Set(selected);
    if (allSelected) ids.forEach((id) => next.delete(id));
    else ids.forEach((id) => next.add(id));
    onSelectionChange(next);
  };
  const toggleRow = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  const stateRow = (content) => (
    <tr>
      <td className="cell--state" colSpan={columnCount}>{content}</td>
    </tr>
  );

  let body;
  if (error) body = stateRow(<ErrorState error={error} onRetry={onRetry} />);
  else if (loading && rows.length === 0) body = stateRow(<LoadingState label="Loading…" />);
  else if (rows.length === 0) body = stateRow(empty ?? <EmptyState title="Nothing to show" />);
  else
    body = rows.map((row) => {
      const id = getRowId(row);
      const isSelected = selectable && selected.has(id);
      return (
        <tr key={id} aria-selected={selectable ? isSelected : undefined}>
          {selectable && (
            <td className="cell--select">
              <input type="checkbox" checked={isSelected} onChange={() => toggleRow(id)} aria-label={`Select ${labelOf(row)}`} />
            </td>
          )}
          {columns.map((col) => {
            const Cell = col.rowHeader ? 'th' : 'td';
            return (
              <Cell key={col.id} scope={col.rowHeader ? 'row' : undefined} data-label={stacked && !col.rowHeader ? col.header : undefined} className={col.align === 'end' ? 'cell--end text-numeric' : undefined}>
                {col.cell(row)}
              </Cell>
            );
          })}
          {rowActions && (
            <td className="cell--actions" data-label={stacked ? 'Actions' : undefined}>
              {actionsOf(row)}
            </td>
          )}
        </tr>
      );
    });

  return (
    // A named <section> is a region landmark natively; tabIndex lets keyboard users scroll it.
    <section className="table-scroll" aria-labelledby={captionId} tabIndex={0}>
      <table className={['data-table', stickyHeader && 'data-table--sticky', stacked && 'data-table--stacked'].filter(Boolean).join(' ')} aria-busy={loading || undefined}>
        <caption id={captionId}>{caption}</caption>
        <thead>
          <tr>
            {selectable && (
              <th scope="col" className="cell--select">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  disabled={rows.length === 0}
                  aria-label={allSelected ? 'Deselect all rows' : 'Select all rows'}
                />
              </th>
            )}
            {columns.map((col) => {
              const direction = sort?.id === col.id ? sort.direction : null;
              const sortable = col.sortable && onSortChange;
              return (
                <th
                  key={col.id}
                  scope="col"
                  className={col.align === 'end' ? 'cell--end' : undefined}
                  aria-sort={sortable ? direction ?? 'none' : undefined}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className="sort-button"
                      onClick={() => onSortChange({ id: col.id, direction: direction ? NEXT_DIRECTION[direction] : 'ascending' })}
                    >
                      {col.header}
                      <Icon name={direction === 'ascending' ? 'menu-up' : direction === 'descending' ? 'menu-down' : 'swap-vertical'} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
            {rowActions && (
              <th scope="col" className="cell--actions">
                <span className="visually-hidden">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    </section>
  );
}
