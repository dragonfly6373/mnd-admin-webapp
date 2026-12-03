import { useCallback } from 'react';

/**
 * Helpers for list screens that save only some of their URL filters (TASK-037). `keys` is the screen's own constant list
 * of savable filter names: free text, date ranges, paging and deep-link ids stay out of a saved view.
 */
export function pickFilters(filters, keys) {
  return Object.fromEntries(keys.map((name) => [name, String(filters[name] ?? '').trim()]));
}

/** Returns the `onApply` callback for `SavedViewControls`: puts back only the known keys, and only when they are strings. */
export function useApplySavedFilters(setFilters, keys) {
  return useCallback(
    (saved) => {
      const patch = {};
      for (const name of keys) if (typeof saved[name] === 'string') patch[name] = saved[name];
      if (Object.keys(patch).length) setFilters(patch, { replace: true });
    },
    [setFilters, keys],
  );
}
