import { isRouteErrorResponse, useRouteError } from 'react-router';
import { LinkButton } from '@common/components/ui/Button.jsx';
import { EmptyState } from '@common/components/feedback/EmptyState.jsx';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';

const reload = () => globalThis.location.reload();

/** Error inside the shell: the navigation stays usable and only the page area shows the failure. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return <ErrorState error={error} onRetry={reload} />;
}

/** Last-resort error outside any shell (e.g. a public page failed). */
export function RootErrorPage() {
  const error = useRouteError();
  return (
    <main id="main-content" className="auth-layout">
      <div className="auth-panel stack">
        <h1>Something went wrong</h1>
        <ErrorState error={error} onRetry={reload} />
      </div>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <EmptyState title="We couldn't find that page" actions={<LinkButton to="/">Go to the dashboard</LinkButton>}>
      <p className="text-muted">The address may be mistyped, or the page was moved.</p>
    </EmptyState>
  );
}
