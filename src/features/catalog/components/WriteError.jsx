import { useEffect, useRef } from 'react';
import { Alert, ErrorState } from '@common/components/ui';
import { reachOf, WRITE_REACH } from '../utils/catalog-copy.js';

/**
 * A failed catalog or inventory write that the form cannot show at a field. A 403 or 404 is the backend's owner or
 * stall rule (E04-T12), explained as reach (`reach` maps error kinds to `{ title, body }`); anything else is an
 * `ErrorState`. It sits above the form, so it scrolls itself into view: on a phone the submit button is far below it
 * (TASK-024).
 */
export function WriteError({ error, reach = WRITE_REACH }) {
  const box = useRef(null);
  const copy = reachOf(error, reach);
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: 'nearest' });
  }, [error]);
  return (
    <div ref={box}>
      {copy ? (
        <Alert tone="warning" title={copy.title} live="polite">
          {copy.body}
        </Alert>
      ) : (
        <ErrorState error={error} />
      )}
    </div>
  );
}
