import { EmptyState } from '@common/components/ui';

/** Shown instead of the role screens when the signed-in person lacks `platform.roles.grant` (no request is sent). */
export function RolesNotice() {
  return (
    <EmptyState title="Platform roles are not available to you">
      <p className="text-muted">Viewing and assigning platform roles needs the role grant permission. Platform permissions only apply after two-step verification.</p>
    </EmptyState>
  );
}
