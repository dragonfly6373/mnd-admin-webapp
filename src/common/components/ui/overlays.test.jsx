import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../testing/a11y.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { Dialog, Drawer } from './Dialog.jsx';

afterEach(cleanup);

function Harness({ Component = Dialog, onClose: report = () => {}, ...props }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <Component
        open={open}
        title="Edit store"
        description="Changes apply to all channels."
        onClose={(reason) => {
          report(reason);
          setOpen(false);
        }}
        {...props}
      >
        <label htmlFor="d-name">Name</label>
        <input id="d-name" />
      </Component>
    </>
  );
}

describe('Dialog', () => {
  it('is not rendered while closed; opening names, describes and focuses it; closing returns focus', async () => {
    const { container } = render(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
    const opener = screen.getByRole('button', { name: 'Open' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Edit store' });
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(document.getElementById(dialog.getAttribute('aria-describedby')).textContent).toBe('Changes apply to all channels.');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' })); // first focusable
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('Escape asks the parent to close (reason "escape"); the parent decides', () => {
    const report = vi.fn();
    render(<Harness onClose={report} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' });
    expect(report).toHaveBeenCalledWith('escape');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a parent that refuses to close keeps the dialog open (e.g. while saving)', () => {
    const onClose = vi.fn();
    render(<Dialog open title="Saving" onClose={onClose}><p>…</p></Dialog>);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledWith('escape');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('data-autofocus chooses the first focus; no focusable content focuses the dialog', () => {
    function WithAutoFocus() {
      return <Dialog open title="A" onClose={() => {}} showCloseButton={false}><button type="button">x</button><input aria-label="auto" data-autofocus /></Dialog>;
    }
    const { unmount } = render(<WithAutoFocus />);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'auto' }));
    unmount();
    render(<Dialog open title="Empty" onClose={() => {}} showCloseButton={false}><p>Read only</p></Dialog>);
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Empty' }));
  });

  it('backdrop clicks close only when dismissOnBackdrop is set; Drawer sets it and is a side sheet', () => {
    const report = vi.fn();
    const { unmount } = render(<Harness onClose={report} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    fireEvent.click(screen.getByRole('dialog'));
    expect(report).not.toHaveBeenCalled();
    unmount();

    render(<Harness Component={Drawer} onClose={report} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const drawer = screen.getByRole('dialog', { name: 'Edit store' });
    expect(drawer.className).toBe('dialog dialog--drawer');
    fireEvent.click(screen.getByRole('textbox', { name: 'Name' })); // inside content: stays
    expect(report).not.toHaveBeenCalled();
    fireEvent.click(drawer);
    expect(report).toHaveBeenCalledWith('backdrop');
  });
});

describe('ConfirmDialog', () => {
  function Confirm({ onConfirm = vi.fn(), pending = false }) {
    const [open, setOpen] = useState(true);
    return (
      <ConfirmDialog open={open} title="Cancel SAMPLE-2043?" confirmLabel="Cancel order" pendingLabel="Cancelling…" pending={pending} onConfirm={onConfirm} onCancel={() => setOpen(false)}>
        The customer is notified and reserved stock is released.
      </ConfirmDialog>
    );
  }

  it('starts on the safe choice, names the action, and states the consequence', async () => {
    const { container } = render(<Confirm />);
    expect(screen.getByRole('dialog', { name: 'Cancel SAMPLE-2043?' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Cancel order' }).className).toBe('button button--danger');
    expect(screen.getByText('The customer is notified and reserved stock is released.')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('confirm calls onConfirm; cancel and Escape close', () => {
    const onConfirm = vi.fn();
    render(<Confirm onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('while pending it cannot be dismissed or confirmed twice', () => {
    render(<Confirm pending />);
    expect(screen.getByRole('button', { name: 'Cancelling…' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
    act(() => {
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
