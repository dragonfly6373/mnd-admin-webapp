/** Section- or page-level loading message, announced politely to screen readers. */
export function LoadingState({ label = 'Loading…' }) {
  return (
    <p className="text-muted" role="status">
      {label}
    </p>
  );
}
