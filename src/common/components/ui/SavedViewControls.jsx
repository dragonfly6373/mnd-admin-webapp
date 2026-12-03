import { useEffect, useRef } from 'react';
import { useSavedView } from '../../hooks/useSavedView.js';
import { Button } from './Button.jsx';
import { useNotify } from '../notifications/NotificationProvider.jsx';

/**
 * Save and restore a list screen's view (its filters) through `/system/ui/views/{entity}` (E11-T04, first slice).
 * - `current`: the filters now in use (an object of strings); saved as `{ version: 1, filters }`.
 * - `isDefault`: true while the URL carries no filter. A saved view is applied once, on load, only then, so a shared link wins.
 * - `onApply(filters)`: put the saved filters in the URL.
 * The controls are hidden while loading and when the read fails (route not served, signed-out): the list works without them.
 */
export function SavedViewControls({ entity, current, isDefault, onApply }) {
  const { view, save, reset } = useSavedView(entity);
  const { notify } = useNotify();
  const applied = useRef(false);
  const configuration = view.data?.configuration;
  const stored = view.data?.source === 'user' ? configuration : null;

  useEffect(() => {
    if (applied.current || !view.data) return;
    applied.current = true;
    const filters = configuration?.version === 1 ? configuration.filters : null;
    if (isDefault && filters && typeof filters === 'object') onApply(filters);
  }, [view.data, configuration, isDefault, onApply]);

  if (!view.data) return null;
  const run = (mutation, title, arg) =>
    mutation.mutate(arg, {
      onSuccess: () => notify({ tone: 'success', title }),
      onError: () => notify({ tone: 'warning', title: 'View not changed', body: 'The change could not be saved. Try again.' }),
    });
  return (
    <div role="group" aria-label="Saved view" className="inline">
      <Button onClick={() => run(save, 'View saved', { version: 1, filters: current })} pending={save.isPending} pendingLabel="Saving…">Save view</Button>
      {stored && <Button onClick={() => run(reset, 'View reset')} pending={reset.isPending} pendingLabel="Resetting…">Reset view</Button>}
    </div>
  );
}
