import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';

/** Route-level error boundary: unknown paths get "not found"; anything thrown while rendering gets ErrorState. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return (
    <main id="main-content" className="page-content">
      <ErrorState error={error} onRetry={() => globalThis.location.reload()} />
    </main>
  );
}

export function NotFoundPage() {
  return (
    <section className="empty-state stack" aria-labelledby="not-found-title">
      <h1 id="not-found-title">Page not found</h1>
      <p className="text-muted">The address may be mistyped, or the page was moved.</p>
      <div className="inline">
        <Link className="button" to="/">Go to the dashboard</Link>
      </div>
    </section>
  );
}
