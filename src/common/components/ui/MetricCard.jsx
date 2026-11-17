/** A headline number with its label and an optional hint or badge. `level` sets the label's heading level. */
export function MetricCard({ label, value, hint, badge, level = 3 }) {
  const Heading = `h${level}`;
  return (
    <article className="card">
      <Heading className="eyebrow">{label}</Heading>
      <p className="metric-value">{value}</p>
      {hint && <p className="text-small text-muted">{hint}</p>}
      {badge}
    </article>
  );
}
