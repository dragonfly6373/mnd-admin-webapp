import { EmptyState } from '@common/components/ui';

/** Shown instead of the screens when the signed-in person lacks `platform.workflows.operate` (no request is sent). */
export function WorkflowsNotice() {
  return (
    <EmptyState title="Workflow operations are not available to you">
      <p className="text-muted">Viewing and operating workflow runs needs the workflow operations permission. Platform permissions only apply after two-step verification.</p>
    </EmptyState>
  );
}
