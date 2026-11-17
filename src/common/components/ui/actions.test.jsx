import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../testing/a11y.js';
import { Button, IconButton, LinkButton } from './Button.jsx';

afterEach(cleanup);

describe('Button', () => {
  it('is a type="button" with the variant class and a decorative icon', async () => {
    const { container } = render(<Button variant="action" icon="plus">Add</Button>);
    const button = screen.getByRole('button', { name: 'Add' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toBe('button button--action');
    expect(button.querySelector('.mdi-plus').getAttribute('aria-hidden')).toBe('true');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('unknown variants fall back to the default look', () => {
    render(<Button variant="weird">Go</Button>);
    expect(screen.getByRole('button').className).toBe('button');
  });

  it('pending: disabled, busy, spinner, and renamed so it cannot run twice', () => {
    const onClick = vi.fn();
    render(<Button variant="primary" pending pendingLabel="Saving…" onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Saving…' });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('.mdi-loading.mdi-spin')).toBeTruthy();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('passes ref and extra props through to the <button>', () => {
    let node;
    render(<Button ref={(el) => (node = el)} type="submit" aria-describedby="help">Send</Button>);
    expect(node.tagName).toBe('BUTTON');
    expect(node.getAttribute('type')).toBe('submit');
    expect(node.getAttribute('aria-describedby')).toBe('help');
  });
});

describe('LinkButton', () => {
  it('is a link styled as a button', async () => {
    const { container } = render(<MemoryRouter><LinkButton to="/orders" icon="arrow-left">Back to orders</LinkButton></MemoryRouter>);
    const link = screen.getByRole('link', { name: 'Back to orders' });
    expect(link.getAttribute('href')).toBe('/orders');
    expect(link.className).toBe('button');
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('IconButton', () => {
  it('requires a label and exposes it as the accessible name', async () => {
    const { container } = render(<IconButton icon="pencil-outline" label="Edit SAMPLE-2042" />);
    const button = screen.getByRole('button', { name: 'Edit SAMPLE-2042' });
    expect(button.className).toBe('button button--icon');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('throws without a label (an unnamed control is a bug)', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<IconButton icon="close" />)).toThrow(/needs a label/);
  });
});
