/**
 * Material Design Icons webfont glyph (ADR-001). `name` must be listed in src/styles/icons.scss ($used);
 * the build fails for unknown names there, and tests check names used by the route table.
 * - Decorative (default): hidden from assistive technology; put visible text next to it.
 * - With `label`: exposed as an image with that accessible name (for icon-only meaning).
 */
export function Icon({ name, label, className }) {
  const classes = ['mdi', `mdi-${name}`, className].filter(Boolean).join(' ');
  return label ? <span className={classes} role="img" aria-label={label} /> : <span className={classes} aria-hidden="true" />;
}
