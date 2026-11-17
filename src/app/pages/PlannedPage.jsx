import { useMatches } from 'react-router';

/** Stand-in for a feature page that a later task (TASK-007…013) builds. Loaded lazily, like real pages will be. */
export function PlannedPage() {
  const title = useMatches().at(-1)?.handle?.route?.title ?? 'Page';
  return (
    <>
      <div className="page-header">
        <h1>{title}</h1>
      </div>
      <section className="card">
        <p className="text-muted">This page is planned and not built yet.</p>
      </section>
    </>
  );
}

export default PlannedPage;
