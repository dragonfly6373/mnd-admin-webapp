import { Badge, Popover } from '@common/components/ui';
import { useCurrentStore } from '../hooks/store-context.js';
import { StoreIdForm } from './StoreIdForm.jsx';

/** Header control showing the current store; opens the (provisional) store ID form. */
export function StorePicker() {
  const { storeId } = useCurrentStore();
  return (
    <div className="inline">
      <Popover
        label={storeId ? `Store: ${storeId}` : 'Choose store'}
        buttonProps={{ icon: 'store-outline' }}
      >
        {({ close }) => <StoreIdForm onDone={close} />}
      </Popover>
      {storeId && <Badge tone="warning">Provisional</Badge>}
    </div>
  );
}
