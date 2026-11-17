const TONES = new Set(['info', 'success', 'warning', 'danger']);

/**
 * Inline message (Plan 6).
 * - A string body renders as one paragraph, led by the bold `title` if given: "<b>Title</b> body".
 * - Any other body (paragraphs, lists) renders under a separate title paragraph.
 * - `live` announces it when it appears after an action: 'assertive' -> role="alert" (errors),
 *   'polite' -> role="status". Static notes need no live role.
 */
export function Alert({ tone = 'info', title, live, actions, className, children, ...rest }) {
  const role = live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined;
  const inline = typeof children === 'string' || children == null;
  const classes = ['alert', `alert--${TONES.has(tone) ? tone : 'info'}`, (!inline || actions) && 'stack', className];
  return (
    <div className={classes.filter(Boolean).join(' ')} role={role} {...rest}>
      {inline ? (
        <p>
          {title && <strong>{title}</strong>}
          {title && children ? ' ' : null}
          {children}
        </p>
      ) : (
        <>
          {title && <p><strong>{title}</strong></p>}
          {children}
        </>
      )}
      {actions && <div className="inline">{actions}</div>}
    </div>
  );
}
