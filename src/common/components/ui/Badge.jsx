const TONES = new Set(['neutral', 'info', 'success', 'warning', 'danger']);

/** Small status label. The text carries the meaning; the tone colour only reinforces it. */
export function Badge({ tone = 'neutral', className, children, ...rest }) {
  const t = TONES.has(tone) ? tone : 'neutral';
  const classes = ['badge', t !== 'neutral' && `badge--${t}`, className].filter(Boolean).join(' ');
  return <span className={classes} {...rest}>{children}</span>;
}

/**
 * Maps a domain status to tone and label, e.g.
 * <StatusBadge status="awaiting_fulfillment" map={{ awaiting_fulfillment: { tone: 'info', label: 'Awaiting fulfillment' } }} />
 * Unknown statuses fall back to a neutral badge with the raw value, so nothing silently disappears.
 */
export function StatusBadge({ status, map }) {
  const entry = map?.[status];
  return <Badge tone={entry?.tone ?? 'neutral'}>{entry?.label ?? status}</Badge>;
}
