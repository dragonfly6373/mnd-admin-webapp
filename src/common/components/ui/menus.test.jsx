import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../testing/a11y.js';
import { MenuButton } from './MenuButton.jsx';
import { Popover } from './Popover.jsx';
import { ProgressBar, Spinner } from './Progress.jsx';
import { Tooltip } from './Tooltip.jsx';

afterEach(cleanup);

describe('Popover', () => {
  it('toggles a panel; Escape closes and returns focus; outside press closes; function children can close', async () => {
    const { container } = render(
      <>
        <Popover label="Account" buttonProps={{ icon: 'account-circle' }}>
          {({ close }) => <button type="button" onClick={close}>Sign out</button>}
        </Popover>
        <p>outside</p>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Account' });
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    expect(panel.hidden).toBe(true);
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Sign out' }), { key: 'Escape' });
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(panel.hidden).toBe(true);
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(panel.hidden).toBe(true);
  });

  it('close({ returnFocus: true }) puts focus back on the trigger', () => {
    render(
      <Popover label="Store">
        {({ close }) => <button type="button" onClick={() => close({ returnFocus: true })}>Main store</button>}
      </Popover>,
    );
    const button = screen.getByRole('button', { name: 'Store' });
    fireEvent.click(button);
    const choice = screen.getByRole('button', { name: 'Main store' });
    choice.focus();
    fireEvent.click(choice);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });
});

describe('MenuButton (APG)', () => {
  const setup = (onSelect = vi.fn()) => {
    const items = [
      { id: 'edit', label: 'Edit', icon: 'pencil-outline', onSelect: () => onSelect('edit') },
      { id: 'dup', label: 'Duplicate', icon: 'content-copy', onSelect: () => onSelect('dup') },
      { id: 'exp', label: 'Export', disabled: true, onSelect: () => onSelect('exp') },
      { id: 'del', label: 'Delete', icon: 'delete-outline', tone: 'danger', onSelect: () => onSelect('del') },
    ];
    const view = render(<><MenuButton label="Actions for SAMPLE-2042" iconOnly items={items} /><p>outside</p></>);
    return { ...view, onSelect, button: screen.getByRole('button', { name: 'Actions for SAMPLE-2042' }) };
  };
  const item = (name) => screen.getByRole('menuitem', { name });

  it('wires button and menu; click opens on the first item; axe-clean', async () => {
    const { button, container } = setup();
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    const menu = document.getElementById(button.getAttribute('aria-controls'));
    expect(menu.hidden).toBe(true);
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu', { name: 'Actions for SAMPLE-2042' })).toBe(menu);
    expect(document.activeElement).toBe(item('Edit'));
    expect(await axeViolations(container)).toEqual([]);
  });

  it('ArrowDown opens on the first item, ArrowUp on the last; arrows wrap; Home/End jump; type-ahead', () => {
    const { button } = setup();
    fireEvent.keyDown(button, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(item('Delete'));
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('Edit')); // wrapped
    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(document.activeElement).toBe(item('Delete'));
    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(document.activeElement).toBe(item('Edit'));
    fireEvent.keyDown(document.activeElement, { key: 'e' });
    expect(document.activeElement).toBe(item('Export')); // next item starting with "e"
    fireEvent.keyDown(document.activeElement, { key: 'd' });
    expect(document.activeElement).toBe(item('Delete'));
  });

  it('activating an item runs it, closes the menu and returns focus; disabled items do nothing', () => {
    const { button, onSelect } = setup();
    fireEvent.click(button);
    fireEvent.click(item('Export'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(item('Export').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(item('Duplicate'));
    expect(onSelect).toHaveBeenCalledWith('dup');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('is fixed-positioned from the button (so scroll areas cannot clip it) and closes when a scroll moves it, or on resize', () => {
    const { button } = setup();
    let rect = { top: 100, bottom: 130, left: 200, right: 240, width: 40, height: 30 };
    button.getBoundingClientRect = () => rect;
    fireEvent.click(button);
    const menu = screen.getByRole('menu');
    expect(menu.className).toContain('menu--floating');
    expect(menu.style.getPropertyValue('--menu-top')).toMatch(/px$/);
    // A late scroll event that did not move the button (it scrolled into view before opening) keeps it open.
    fireEvent.scroll(window);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    rect = { ...rect, top: 60, bottom: 90 };
    fireEvent.scroll(window);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    fireEvent(window, new Event('resize'));
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape closes and returns focus; Tab and outside presses close', () => {
    const { button } = setup();
    fireEvent.click(button);
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.keyDown(document.activeElement, { key: 'Tab' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Tooltip', () => {
  it('describes its trigger and shows on hover or focus; Escape hides it', async () => {
    const { container } = render(
      <Tooltip content="Copies the order number">
        <button type="button" aria-label="Copy">c</button>
      </Tooltip>,
    );
    const button = screen.getByRole('button', { name: 'Copy' });
    const tip = document.getElementById(button.getAttribute('aria-describedby'));
    expect(tip.getAttribute('role')).toBe('tooltip');
    expect(tip.hidden).toBe(true);
    fireEvent.focus(button);
    expect(tip.hidden).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(tip.hidden).toBe(true);
    fireEvent.blur(button);
    fireEvent.mouseEnter(button.parentElement);
    expect(tip.hidden).toBe(false);
    fireEvent.mouseLeave(button.parentElement);
    expect(tip.hidden).toBe(true);
  });

  it('keeps an existing description', () => {
    render(<Tooltip content="tip"><button type="button" aria-describedby="other">x</button></Tooltip>);
    expect(screen.getByRole('button').getAttribute('aria-describedby').split(' ')[0]).toBe('other');
  });
});

describe('Spinner and ProgressBar', () => {
  it('Spinner is a labelled status; ProgressBar is a labelled progress with text', async () => {
    const { container } = render(<><Spinner label="Saving" /><ProgressBar label="Import" value={30} max={120} /></>);
    expect(screen.getByRole('status').textContent).toBe('Saving');
    const bar = screen.getByRole('progressbar', { name: 'Import' });
    expect(bar.getAttribute('aria-valuetext')).toBe('25%');
    expect(await axeViolations(container)).toEqual([]);
  });
});
