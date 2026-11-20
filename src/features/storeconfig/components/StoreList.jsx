import { Button } from '@common/components/ui';
import { useCurrentStore } from '../hooks/store-context.js';
import { useStoreSummaries } from '../hooks/useStoreSummaries.js';

/** The caller's stores as buttons; the current one is marked. A store that cannot be opened is disabled. */
export function StoreList({ onSelect }) {
  const { stores, storeId } = useCurrentStore();
  const summaries = useStoreSummaries(stores.map((s) => s.storeId));
  return (
    <ul className="list-reset stack stack--tight" aria-label="Your stores">
      {stores.map(({ storeId: id }) => {
        const { label, name, unavailable } = summaries.get(id);
        const current = id === storeId;
        return (
          <li key={id}>
            <Button
              icon={current ? 'check' : 'store-outline'}
              aria-current={current ? 'true' : undefined}
              disabled={unavailable}
              onClick={() => onSelect(id)}
            >
              {label}
              {name && ' '}
              {name && <span className="text-small text-muted text-mono">{id}</span>}
              {unavailable && ' '}
              {unavailable && <span className="text-small">(unavailable)</span>}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
