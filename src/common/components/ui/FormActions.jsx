/** Save/Cancel bar for a form; sticky at the bottom of the viewport while the form scrolls (`.form-actions`). */
export function FormActions({ children, className }) {
  return <div className={['form-actions', className].filter(Boolean).join(' ')}>{children}</div>;
}
