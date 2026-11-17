import { Button } from './Button.jsx';
import { Icon } from './Icon.jsx';

/**
 * Filter toolbar (Plan 6): the filter controls, then the active filters as removable chips and "Clear all".
 * `active`: [{ key, label, onRemove }] where label reads like "Status: Open".
 * Pair it with useUrlFilters so the state lives in the URL.
 */
export function FilterBar({ label = 'Filters', children, active = [], onClearAll }) {
  return (
    <section className="stack" aria-label={label}>
      <div className="toolbar">{children}</div>
      {active.length > 0 && (
        <div className="inline">
          <span className="text-small text-muted">Active filters:</span>
          <ul className="inline list-reset">
            {active.map((filter) => (
              <li key={filter.key}>
                <button type="button" className="chip" onClick={filter.onRemove} aria-label={`Remove filter ${filter.label}`}>
                  {filter.label}
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
          {onClearAll && <Button onClick={onClearAll}>Clear all</Button>}
        </div>
      )}
    </section>
  );
}
