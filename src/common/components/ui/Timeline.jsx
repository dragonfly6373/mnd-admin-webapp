/** Ordered events, newest first. `items`: [{ key, title, meta? }]. */
export function Timeline({ items }) {
  return (
    <ol className="timeline">
      {items.map(({ key, title, meta }) => (
        <li key={key}>
          <strong>{title}</strong>
          {meta && <p className="text-small text-muted">{meta}</p>}
        </li>
      ))}
    </ol>
  );
}
