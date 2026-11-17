/**
 * A centered message for "nothing here" situations: an empty list, not found, access denied, unavailable.
 * `level` sets the heading level, so the state fits under the shell's page title (2) or stands alone (1).
 */
export function EmptyState({ title, children, actions, level = 2 }) {
  const Heading = `h${level}`;
  return (
    <section className="empty-state stack">
      <Heading>{title}</Heading>
      {children}
      {actions && <div className="inline">{actions}</div>}
    </section>
  );
}
