import { Link } from 'react-router';
import { Icon } from './Icon.jsx';

const VARIANTS = new Set(['default', 'primary', 'action', 'danger']);

function buttonClass(variant, className, extra) {
  const v = VARIANTS.has(variant) ? variant : 'default';
  return ['button', v !== 'default' && `button--${v}`, extra, className].filter(Boolean).join(' ');
}

/**
 * Button (Plan 6). A native <button>, `type="button"` unless set.
 * - variant: 'default' | 'primary' | 'action' (commit, green) | 'danger'
 * - icon: MDI name shown before the label (decorative)
 * - pending: disables the button, shows a spinner and `pendingLabel` (e.g. "Saving…"), and sets aria-busy, so the
 *   action cannot run twice and the change is announced by its new name
 */
export function Button({ variant = 'default', icon, pending = false, pendingLabel, disabled, className, type = 'button', children, ref, ...rest }) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass(variant, className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {pending ? <Icon name="loading" className="mdi-spin" /> : icon && <Icon name={icon} />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/** A router link that looks like a button (navigation, not an action). */
export function LinkButton({ to, variant = 'default', icon, className, children, ref, ...rest }) {
  return (
    <Link ref={ref} to={to} className={buttonClass(variant, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}

/** Icon-only button. `label` is required: it becomes the accessible name. */
export function IconButton({ icon, label, variant = 'default', className, type = 'button', ref, ...rest }) {
  if (!label) throw new Error(`IconButton "${icon}" needs a label`);
  return (
    <button ref={ref} type={type} className={buttonClass(variant, className, 'button--icon')} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
