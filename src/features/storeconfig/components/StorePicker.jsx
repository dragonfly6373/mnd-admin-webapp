import { Badge, Icon, Popover, VisuallyHidden } from '@common/components/ui';
import { useCurrentStore } from '../hooks/store-context.js';
import { useStoreSummaries } from '../hooks/useStoreSummaries.js';
import { StoreStatus } from '../utils/store-selection.js';
import { StoreList } from './StoreList.jsx';

/**
 * Header store context (TASK-020): the current store's name, with a switcher when the caller has several.
 * Nothing shows while GET /iam/me loads or after it failed; store pages explain that themselves.
 */
export function StorePicker() {
  const { status, storeId, stores, setStoreId } = useCurrentStore();
  const summaries = useStoreSummaries(storeId ? [storeId] : []);
  if (status === StoreStatus.LOADING || status === StoreStatus.ERROR) return null;
  if (status === StoreStatus.NONE) return <Badge>No store access</Badge>;

  const label = storeId ? summaries.get(storeId).label : null;
  if (stores.length === 1) {
    return (
      <span className="inline">
        <Icon name="store-outline" />
        <span><VisuallyHidden>Store: </VisuallyHidden>{label}</span>
      </span>
    );
  }
  return (
    <Popover
      className="disclosure--start"
      label={label ? `Store: ${label}` : 'Choose store'}
      buttonProps={{ icon: 'store-outline' }}
    >
      {({ close }) => (
        <StoreList
          onSelect={(id) => {
            setStoreId(id);
            close({ returnFocus: true });
          }}
        />
      )}
    </Popover>
  );
}
