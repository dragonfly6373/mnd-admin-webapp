import { LinkButton } from '@common/components/ui/Button.jsx';
import { EmptyState } from '@common/components/feedback/EmptyState.jsx';

/**
 * Insufficient permission. In the shell it renders under the page title (level 2); at /unauthorized it stands alone.
 * The wording never suggests a sign-in problem.
 */
export function AccessDeniedPage({ standalone = false }) {
  return (
    <EmptyState
      level={standalone ? 1 : 2}
      title="You don't have access to this page"
      actions={<LinkButton to="/">Go to the dashboard</LinkButton>}
    >
      <p className="text-muted">Your account does not have the permission this page needs. If you think it should, ask a store owner to update your role.</p>
    </EmptyState>
  );
}
