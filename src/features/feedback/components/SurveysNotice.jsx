import { Alert } from '@common/components/ui';

/** Shown when the store grants no `feedback.surveys.manage`; no request is sent (reads need the manage code too). */
export function SurveysNotice() {
  return (
    <Alert tone="info" title="Surveys are not shown to you.">
      Viewing and changing surveys needs the feedback.surveys.manage permission in this store. Ask a store owner if you need it.
    </Alert>
  );
}
