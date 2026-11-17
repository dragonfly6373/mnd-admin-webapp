import { cloneElement, useEffect, useId, useState } from 'react';

/**
 * Supplementary hint for one focusable child, shown on hover AND keyboard focus (Plan 6). Never the only label:
 * the child keeps its own accessible name; the tooltip text is added as its description (aria-describedby).
 * WCAG 1.4.13: the tooltip sits inside the anchor, so moving the pointer onto it keeps it open, and Escape hides it.
 */
export function Tooltip({ content, children }) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const visible = (hover || focus) && !dismissed;

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDismissed(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  const describedBy = [children.props['aria-describedby'], id].filter(Boolean).join(' ');
  return (
    <span
      className="tooltip-anchor"
      onMouseEnter={() => { setHover(true); setDismissed(false); }}
      onMouseLeave={() => setHover(false)}
      onFocus={() => { setFocus(true); setDismissed(false); }}
      onBlur={() => setFocus(false)}
    >
      {cloneElement(children, { 'aria-describedby': describedBy })}
      <span id={id} role="tooltip" className="tooltip" hidden={!visible}>
        {content}
      </span>
    </span>
  );
}
