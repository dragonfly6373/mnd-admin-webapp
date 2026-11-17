import { useState } from 'react';
import { Button, TextInput } from '@common/components/ui';
import { useCurrentStore } from '../hooks/store-context.js';
import { normalizeStoreId } from '../utils/store-preference.js';

const HELP = 'Provisional: ask a store owner for the store ID. This becomes a list of your stores once the backend can provide it.';

/** Enter or change the store ID (provisional until GET /iam/me). */
export function StoreIdForm({ onDone, autoFocus = false }) {
  const { storeId, setStoreId } = useCurrentStore();
  const [value, setValue] = useState(storeId ?? '');
  const [error, setError] = useState(null);
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const id = normalizeStoreId(value);
        if (!id) {
          setError('Enter a store ID without spaces (at most 255 characters).');
          return;
        }
        setError(null);
        setStoreId(id);
        onDone?.(id);
      }}
    >
      <TextInput label="Store ID" className="text-mono" value={value} onChange={(e) => setValue(e.target.value)} help={HELP} error={error} autoComplete="off" spellCheck={false} data-autofocus={autoFocus || undefined} />
      <div className="inline">
        <Button type="submit" variant="primary">Use this store</Button>
      </div>
    </form>
  );
}
