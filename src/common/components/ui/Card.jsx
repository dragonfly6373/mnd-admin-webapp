import { useId } from 'react';

/**
 * Card section. With `title` it is a labelled region (heading `level`, default 2) and `actions` sit beside the title.
 */
export function Card({ title, level = 2, actions, as: Tag = 'section', className, children, ...rest }) {
  const id = useId();
  const Heading = `h${level}`;
  return (
    <Tag className={['card', 'stack', className].filter(Boolean).join(' ')} aria-labelledby={title ? id : undefined} {...rest}>
      {title && (
        <div className="card-header">
          <Heading id={id}>{title}</Heading>
          {actions && <div className="inline">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}
