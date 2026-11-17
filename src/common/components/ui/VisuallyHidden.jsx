/** Text for assistive technology only (e.g. extra context for an icon or a table column). */
export function VisuallyHidden({ as: Tag = 'span', children, ...rest }) {
  return <Tag className="visually-hidden" {...rest}>{children}</Tag>;
}
