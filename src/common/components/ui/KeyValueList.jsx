import { Fragment } from 'react';

/**
 * Term/value pairs on a <dl>. `items`: [{ term, value, key? }]. `totals` emphasises the last pair (order totals).
 * dt/dd stay direct children of the <dl>, as the .key-value grid requires.
 */
export function KeyValueList({ items, totals = false, className }) {
  return (
    <dl className={['key-value', totals && 'key-value--totals', className].filter(Boolean).join(' ')}>
      {items.map(({ term, value, key }) => (
        <Fragment key={key ?? term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
