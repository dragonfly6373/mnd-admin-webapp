import { Button } from './Button.jsx';
import { Select } from './Field.jsx';

/**
 * Page navigation driven by the API's pagination `meta` (Plan 6). `page` is 0-based like the backend's
 * `page` parameter; the UI shows 1-based numbers. "Showing 21–40 of 57" is always visible text.
 * `onLimitChange` (optional) adds a rows-per-page select.
 */
export function Pagination({ label = 'Pagination', page, limit, total, onPageChange, onLimitChange, limitOptions = [20, 50, 100], disabled = false }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = total === 0 ? 0 : page * limit + 1;
  const last = Math.min(total, (page + 1) * limit);
  return (
    <nav className="pagination" aria-label={label}>
      <p className="text-small" aria-live="polite">
        {total === 0 ? 'No results' : `Showing ${first}–${last} of ${total}`}
      </p>
      <div className="inline">
        {onLimitChange && (
          <Select
            label="Rows per page"
            value={String(limit)}
            onChange={(event) => onLimitChange(Number(event.target.value))}
            options={limitOptions.map((n) => ({ value: String(n), label: String(n) }))}
            disabled={disabled}
          />
        )}
        <Button icon="chevron-left" disabled={disabled || page <= 0} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <span className="text-small">Page {Math.min(page + 1, pages)} of {pages}</span>
        <Button disabled={disabled || page >= pages - 1} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}
