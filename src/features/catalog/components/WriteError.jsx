import { Alert, ErrorState } from '@common/components/ui';
import { reachOf, WRITE_REACH } from '../utils/catalog-copy.js';

/**
 * A failed catalog or inventory write that the form cannot show at a field. A 403 or 404 is the backend's owner or
 * stall rule (E04-T12), explained as reach (`reach` maps error kinds to `{ title, body }`); anything else is an
 * `ErrorState`.
 */
export function WriteError({ error, reach = WRITE_REACH }) {
  const copy = reachOf(error, reach);
  if (!copy) return <ErrorState error={error} />;
  return (
    <Alert tone="warning" title={copy.title} live="polite">
      {copy.body}
    </Alert>
  );
}
