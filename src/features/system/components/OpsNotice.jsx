import { EmptyState } from '@common/components/ui';

/** Shown instead of a read-only operations screen when the person lacks its platform code (no request is sent). */
export function OpsNotice({ title, what }) {
  return (
    <EmptyState title={title}>
      <p className="text-muted">{what} Platform permissions only apply after two-step verification.</p>
    </EmptyState>
  );
}
