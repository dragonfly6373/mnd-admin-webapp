import { useEffect, useRef } from 'react';
import { Alert, ErrorState } from '@common/components/ui';
import { REACH, reachOf } from '../utils/pricing-copy.js';

/**
 * A failed pricing write that no field can show. A 403 or 404 is the backend's permission or stall rule, explained as
 * reach (`reach` maps error kinds to `{ title, body }`); anything else is an `ErrorState`. It scrolls into view because
 * on a phone the submit button is far below it.
 */
export function WriteError({ error, reach = REACH }) {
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
