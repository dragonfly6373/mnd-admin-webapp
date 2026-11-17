import { useId, useRef, useState } from 'react';
import { NavLink } from 'react-router';

/**
 * Navigation tabs: each tab is a link to its own route; the current one gets aria-current (NavLink).
 * `items`: [{ to, label, end? }]. Use when tabs change the URL (e.g. order Summary / Changes / Returns).
 */
export function LinkTabs({ label, items }) {
  return (
    <nav aria-label={label}>
      <ul className="tabs">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end ?? true}>{item.label}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * In-page tabs, WAI-ARIA APG "Tabs with automatic activation": Left/Right move and select (wrapping), Home/End jump,
 * only the selected tab is in the Tab sequence, and its panel follows in the Tab order.
 * `tabs`: [{ id, label, panel, disabled? }]. Controlled with `selected` + `onSelect(id)`, or `defaultSelected`.
 * Panels stay mounted (hidden) so their state survives switching.
 */
export function Tabs({ label, tabs, selected, defaultSelected, onSelect }) {
  const baseId = useId();
  const [inner, setInner] = useState(defaultSelected ?? tabs.find((t) => !t.disabled)?.id);
  const current = selected ?? inner;
  const buttons = useRef(new Map());

  const choose = (id, focus) => {
    if (selected === undefined) setInner(id);
    onSelect?.(id);
    if (focus) buttons.current.get(id)?.focus();
  };

  const onKeyDown = (event) => {
    const enabled = tabs.filter((t) => !t.disabled);
    const index = enabled.findIndex((t) => t.id === current);
    const target = {
      ArrowRight: enabled[(index + 1) % enabled.length],
      ArrowLeft: enabled[(index - 1 + enabled.length) % enabled.length],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    }[event.key];
    if (!target) return;
    event.preventDefault();
    choose(target.id, true);
  };

  return (
    <div className="stack">
      <div role="tablist" aria-label={label} className="tabs" onKeyDown={onKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            ref={(el) => (el ? buttons.current.set(tab.id, el) : buttons.current.delete(tab.id))}
            type="button"
            role="tab"
            id={`${baseId}-tab-${tab.id}`}
            aria-selected={tab.id === current}
            aria-controls={`${baseId}-panel-${tab.id}`}
            tabIndex={tab.id === current ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => choose(tab.id, false)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== current}
          tabIndex={0}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
