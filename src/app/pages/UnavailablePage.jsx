import { EmptyState } from '@common/components/feedback/EmptyState.jsx';

/** A route the backend cannot serve to a signed-in person yet (TASK-005 decision D2). Reached only by direct navigation. */
export function UnavailablePage({ route }) {
  return (
    <EmptyState title="Not available yet">
      <p className="text-muted">{route.unavailable.reason}</p>
      <p className="text-small text-muted">Tracking: <code>{route.unavailable.request}</code></p>
    </EmptyState>
  );
}
