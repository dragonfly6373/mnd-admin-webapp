import { useEffect, useId, useRef, useState } from 'react';
import { Button, IconButton } from './Button.jsx';
import { Icon } from './Icon.jsx';

/**
 * Action menu, WAI-ARIA APG "Menu Button" (Plan 6), e.g. a row's "⋮" actions.
 * - Button: Enter/Space/ArrowDown open and focus the first item; ArrowUp opens on the last.
 * - Menu: ArrowUp/Down move (wrapping), Home/End jump, typing a character jumps to the next item starting with it,
 *   Enter/Space activate, Escape closes and returns focus to the button, Tab closes and lets focus move on.
 * - Disabled items stay focusable (aria-disabled) so they are discoverable, but do nothing.
 * `items`: [{ id, label, icon?, onSelect, disabled?, tone?: 'danger' }]. With `iconOnly`, `label` names the button.
 */
export function MenuButton({ label, icon = 'dots-vertical', iconOnly = false, items, variant = 'default' }) {
  const [open, setOpen] = useState(false);
  const buttonId = useId();
  const menuId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);
  const pendingFocus = useRef(null);

  const focusItem = (index) => {
    const count = items.length;
    itemRefs.current[((index % count) + count) % count]?.focus();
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

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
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
      <ul id={menuId} role="menu" aria-labelledby={buttonId} className="disclosure-panel menu" hidden={!open} onKeyDown={onMenuKeyDown}>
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
