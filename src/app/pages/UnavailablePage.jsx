/** A route the backend cannot serve to a signed-in person yet (decision D2). Reached only by direct navigation. */
export function UnavailablePage({ route }) {
  return (
    <section className="empty-state stack" aria-labelledby="unavailable-title">
      <h1 id="unavailable-title">{route.title} is not available yet</h1>
      <p className="text-muted">{route.unavailable.reason}</p>
      <p className="text-small text-muted">Tracking: <code>{route.unavailable.request}</code></p>
    </section>
  );
}
