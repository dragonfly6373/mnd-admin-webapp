import { useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

/** Visible items in display order, with their level, parent and position among siblings. */
function flatten(nodes, expanded, level = 1, parentId = null, out = []) {
  nodes.forEach((node, index) => {
    out.push({ node, level, parentId, posinset: index + 1, setsize: nodes.length });
    if (node.children?.length && expanded.has(node.id)) flatten(node.children, expanded, level + 1, node.id, out);
  });
  return out;
}

/**
 * Tree view, WAI-ARIA APG pattern (Plan 6): e.g. the category hierarchy.
 * Keys: Up/Down move through visible items; Right expands a closed item or moves to its first child; Left collapses an
 * open item or moves to the parent; Home/End jump; Enter/Space select; typing a character moves to the next item
 * starting with it. One item is in the Tab sequence (roving tabindex).
 * `nodes`: [{ id, label, children? }]. Expansion: `expanded` + `onExpandedChange`, or `defaultExpanded` (ids).
 * Selection: `selected` + `onSelect(id)`.
 */
export function TreeView({ label, nodes, expanded: expandedProp, defaultExpanded = [], onExpandedChange, selected = null, onSelect }) {
  const [innerExpanded, setInnerExpanded] = useState(() => new Set(defaultExpanded));
  const expanded = expandedProp ?? innerExpanded;
  const visible = useMemo(() => flatten(nodes, expanded), [nodes, expanded]);
  const [focusedId, setFocusedId] = useState(null);
  const tabStop = visible.some((v) => v.node.id === focusedId) ? focusedId : selected ?? visible[0]?.node.id;
  const items = useRef(new Map());

  const setExpanded = (next) => {
    if (expandedProp === undefined) setInnerExpanded(next);
    onExpandedChange?.(next);
  };
  const toggle = (id, open) => {
    const next = new Set(expanded);
    if (open) next.add(id);
    else next.delete(id);
    setExpanded(next);
  };
  const focus = (id) => {
    setFocusedId(id);
    items.current.get(id)?.focus();
  };

  const onKeyDown = (event, entry) => {
    const { node } = entry;
    const index = visible.findIndex((v) => v.node.id === node.id);
    const hasChildren = Boolean(node.children?.length);
    const isOpen = expanded.has(node.id);
    const handlers = {
      ArrowDown: () => visible[index + 1] && focus(visible[index + 1].node.id),
      ArrowUp: () => visible[index - 1] && focus(visible[index - 1].node.id),
      ArrowRight: () => {
        if (hasChildren && !isOpen) toggle(node.id, true);
        else if (hasChildren) focus(node.children[0].id);
      },
      ArrowLeft: () => {
        if (hasChildren && isOpen) toggle(node.id, false);
        else if (entry.parentId) focus(entry.parentId);
      },
      Home: () => focus(visible[0].node.id),
      End: () => focus(visible[visible.length - 1].node.id),
      Enter: () => onSelect?.(node.id),
      ' ': () => onSelect?.(node.id),
    };
    if (handlers[event.key]) {
      event.preventDefault();
      event.stopPropagation();
      handlers[event.key]();
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const char = event.key.toLowerCase();
      for (let step = 1; step <= visible.length; step += 1) {
        const next = visible[(index + step) % visible.length];
        if (next.node.label.toLowerCase().startsWith(char)) {
          focus(next.node.id);
          break;
        }
      }
    }
  };

  const renderLevel = (levelNodes, level, parentId) =>
    levelNodes.map((node, index) => {
      const entry = { node, level, parentId, posinset: index + 1, setsize: levelNodes.length };
      const hasChildren = Boolean(node.children?.length);
      const isOpen = hasChildren && expanded.has(node.id);
      return (
        <li
          key={node.id}
          ref={(el) => (el ? items.current.set(node.id, el) : items.current.delete(node.id))}
          role="treeitem"
          aria-level={level}
          aria-setsize={levelNodes.length}
          aria-posinset={index + 1}
          aria-expanded={hasChildren ? isOpen : undefined}
          aria-selected={node.id === selected}
          tabIndex={node.id === tabStop ? 0 : -1}
          onKeyDown={(event) => onKeyDown(event, entry)}
          onFocus={(event) => {
            if (event.target === event.currentTarget) setFocusedId(node.id);
          }}
        >
          <div
            className="tree-row"
            onClick={() => {
              focus(node.id);
              onSelect?.(node.id);
            }}
          >
            <span
              className="tree-toggle"
              aria-hidden="true"
              onClick={(event) => {
                if (!hasChildren) return;
                event.stopPropagation();
                toggle(node.id, !isOpen);
                focus(node.id);
              }}
            >
              {hasChildren && <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />}
            </span>
            {node.label}
          </div>
          {isOpen && <ul role="group">{renderLevel(node.children, level + 1, node.id)}</ul>}
        </li>
      );
    });

  return (
    <ul role="tree" aria-label={label} className="tree">
      {renderLevel(nodes, 1, null)}
    </ul>
  );
}
