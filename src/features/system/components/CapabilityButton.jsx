import { Button, Tooltip } from '@common/components/ui';

/**
 * An action that IAM may not support yet. When `available` is false it stays focusable (aria-disabled, not `disabled`) so the
 * tooltip can say why, and it does nothing. Never wire a fallback behind it (user decision 2026-12-05).
 */
export function CapabilityButton({ available, hint, onClick, label, children, ...rest }) {
  if (available) return <Button {...rest} aria-label={label} onClick={onClick}>{children}</Button>;
  return (
    <Tooltip content={hint}>
      <Button {...rest} aria-label={label} aria-disabled="true" onClick={(event) => event.preventDefault()}>{children}</Button>
    </Tooltip>
  );
}
