import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * List filters, sorting and paging kept in the URL query (Plan 6), so they survive reload, back/forward and sharing.
 *
 * @param {Record<string, string>} defaults  every filter key with its default ('' for "any"); values are strings.
 *   A key named `page` is the page index and returns to its default whenever another key changes.
 * @returns {{ filters: Record<string, string>, setFilters: (patch, options?) => void, reset: () => void, isDefault: boolean }}
 *   setFilters(patch, { replace }) pushes a history entry, or replaces it (use replace for typing).
 *   Values equal to their default are left out of the URL; unknown query keys are preserved.
 */
export function useUrlFilters(defaults) {
  const [params, setParams] = useSearchParams();
  // Callers usually pass a new object literal each render; key on its content instead of its identity.
  const defaultsKey = JSON.stringify(defaults);
  const stable = useMemo(() => JSON.parse(defaultsKey), [defaultsKey]);

  const filters = useMemo(
    () => Object.fromEntries(Object.entries(stable).map(([name, fallback]) => [name, params.get(name) ?? fallback])),
    [params, stable],
  );

  const setFilters = useCallback(
    (patch, { replace = false } = {}) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          const merged = { ...patch };
          const touchesFilters = Object.keys(patch).some((name) => name !== 'page');
          if (touchesFilters && 'page' in stable && !('page' in patch)) merged.page = stable.page;
          for (const [name, value] of Object.entries(merged)) {
            const text = value == null ? '' : String(value);
            if (text === (stable[name] ?? '')) next.delete(name);
            else next.set(name, text);
          }
          return next;
        },
        { replace },
      );
    },
    [setParams, stable],
  );

  const reset = useCallback(() => setFilters({ ...stable }), [setFilters, stable]);
  const isDefault = Object.entries(stable).every(([name, fallback]) => filters[name] === fallback);
  return { filters, setFilters, reset, isDefault };
}
