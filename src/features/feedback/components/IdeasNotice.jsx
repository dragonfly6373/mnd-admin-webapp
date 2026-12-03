import { Alert } from '@common/components/ui';

/** Shown when the store grants no `feedback.ideas.manage`; no request is sent (reads need the manage code too). */
export function IdeasNotice() {
  return (
    <Alert tone="info" title="Ideas are not shown to you.">
      Viewing and changing ideas needs the feedback.ideas.manage permission in this store. Ask a store owner if you need it.
    </Alert>
  );
}
