import { Icon } from './Icon.jsx';

/**
 * Chosen values as removable chips (Plan 6), e.g. the categories a multi-picker holds: pair it with a Combobox that
 * adds to the list. `items`: [{ id, label }]. Each chip is a button named "Remove <label>"; `emptyText` shows when the
 * list is empty. `label` names the list for assistive technology.
 */
export function ChipList({ label, items, onRemove, emptyText = 'None chosen', disabled = false }) {
  if (items.length === 0) return <p className="text-small text-muted">{emptyText}</p>;
  return (
    <ul className="inline list-reset" aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" className="chip" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.label}`} disabled={disabled}>
            {item.label}
            <Icon name="close" />
          </button>
        </li>
      ))}
    </ul>
  );
}
