import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, IconButton } from './Button.jsx';
import { Icon } from './Icon.jsx';

/**
 * Action menu, WAI-ARIA APG "Menu Button" (Plan 6), e.g. a row's "⋮" actions.
 * - Button: Enter/Space/ArrowDown open and focus the first item; ArrowUp opens on the last.
 * - Menu: ArrowUp/Down move (wrapping), Home/End jump, typing a character jumps to the next item starting with it,
 *   Enter/Space activate, Escape closes and returns focus to the button, Tab closes and lets focus move on.
 * - Disabled items stay focusable (aria-disabled) so they are discoverable, but do nothing.
 * `items`: [{ id, label, icon?, onSelect, disabled?, tone?: 'danger' }]. With `iconOnly`, `label` names the button.
 * The menu is fixed-positioned below the button (above it when there is no room), so a table's scroll area never
 * clips it; it closes when a scroll moves its button, and on resize, instead of drifting away from its button.
 */
export function MenuButton({ label, icon = 'dots-vertical', iconOnly = false, items, variant = 'default' }) {
  const [open, setOpen] = useState(false);
  const buttonId = useId();
  const menuId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);
  const pendingFocus = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState(null);
  const anchor = useRef(null); // the button's viewport position when the menu was placed

  const focusItem = (index) => {
    const count = items.length;
    // preventScroll: the menu is already placed at its button; a focus-triggered scroll would close it again.
    itemRefs.current[((index % count) + count) % count]?.focus({ preventScroll: true });
  };

  const openAt = (index) => {
    pendingFocus.current = index;
    setOpen(true);
  };

  const close = (returnFocus) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (open && pendingFocus.current !== null) {
      focusItem(pendingFocus.current);
      pendingFocus.current = null;
    }
  });

  // Place the open menu against the viewport: right-aligned with the button, below it, or above when it would
  // overflow the bottom edge. Runs before paint, so there is no visible jump.
  useLayoutEffect(() => {
    if (!open) return;
    const button = buttonRef.current.getBoundingClientRect();
    anchor.current = { top: button.top, left: button.left };
    const menuHeight = menuRef.current?.offsetHeight ?? 0;
    const gap = 4;
    const below = button.bottom + gap;
    const top = below + menuHeight > window.innerHeight && button.top - gap - menuHeight >= 0 ? button.top - gap - menuHeight : below;
    setPosition({ top, right: Math.max(0, window.innerWidth - button.right) });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onViewportChange = (event) => {
      // Scrolling inside the menu itself is fine; a window scroll has `window` (not a Node) as its target.
      const insideMenu = event.target instanceof Node && menuRef.current?.contains(event.target);
      if (insideMenu) return;
      // Scroll events arrive a frame late: a scroll that ended just before the menu opened (a phone scrolling the
      // button into view, a fling) must not close it. Only a scroll that moved the button does (TASK-009).
      if (event.type === 'scroll' && anchor.current) {
        const now = buttonRef.current?.getBoundingClientRect();
        if (now && Math.abs(now.top - anchor.current.top) < 1 && Math.abs(now.left - anchor.current.left) < 1) return;
      }
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [open]);

  const activate = (item) => {
    if (item.disabled) return;
    close(true);
    item.onSelect?.();
  };

  // Enter and Space reach onClick through the button's native activation; handling them here too would open the
  // menu on keydown and toggle it shut again on the click that follows (Space activates on keyup).
  const onButtonKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openAt(0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      openAt(items.length - 1);
    }
  };

  const onMenuKeyDown = (event) => {
    const index = itemRefs.current.indexOf(document.activeElement);
    const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 };
    if (event.key in moves) {
      event.preventDefault();
      focusItem(moves[event.key]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const char = event.key.toLowerCase();
      for (let step = 1; step <= items.length; step += 1) {
        const next = (index + step) % items.length;
        if (items[next].label.toLowerCase().startsWith(char)) {
          focusItem(next);
          break;
        }
      }
    }
  };

  const trigger = {
    ref: buttonRef,
    id: buttonId,
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': menuId,
    onClick: () => (open ? close(false) : openAt(0)),
    onKeyDown: onButtonKeyDown,
    variant,
  };

  return (
    <div ref={rootRef} className="disclosure">
      {iconOnly ? <IconButton icon={icon} label={label} {...trigger} /> : <Button icon={icon} {...trigger}>{label}</Button>}
      <ul
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-labelledby={buttonId}
        className="disclosure-panel menu menu--floating"
        hidden={!open}
        onKeyDown={onMenuKeyDown}
        // Runtime-measured coordinates only (RULES §6.4 exception); all styling stays in .menu--floating.
        style={position ? { '--menu-top': `${position.top}px`, '--menu-right': `${position.right}px` } : undefined}
      >
        {items.map((item, i) => (
          <li key={item.id} role="none">
            <button
              ref={(el) => (itemRefs.current[i] = el)}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={['menu-item', item.tone === 'danger' && 'menu-item--danger'].filter(Boolean).join(' ')}
              aria-disabled={item.disabled || undefined}
              onClick={() => activate(item)}
            >
              {item.icon && <Icon name={item.icon} />}
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
