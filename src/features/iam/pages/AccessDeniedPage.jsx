import { Link } from 'react-router';

/** Insufficient permission for a page (also served at /unauthorized). Wording never implies a sign-in problem. */
export function AccessDeniedPage() {
  return (
    <section className="empty-state stack" aria-labelledby="access-denied-title">
      <h1 id="access-denied-title">You don't have access to this page</h1>
      <p className="text-muted">Your account does not have the permission this page needs. If you think it should, ask a store owner to update your role.</p>
      <div className="inline">
        <Link className="button" to="/">Go to the dashboard</Link>
      </div>
    </section>
  );
}
