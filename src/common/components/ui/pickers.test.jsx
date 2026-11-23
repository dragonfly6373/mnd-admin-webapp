import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../testing/a11y.js';
import { ChipList } from './ChipList.jsx';
import { Combobox } from './Combobox.jsx';
import { FileDrop, matchesAccept, MediaGrid } from './FileDrop.jsx';
import { TreeView } from './TreeView.jsx';

afterEach(cleanup);

const CATEGORIES = [
  { value: 'tshirts', label: 'T-shirts' },
  { value: 'totes', label: 'Totes' },
  { value: 'mugs', label: 'Mugs' },
];

function Picker({ initial = null, ...props }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <Combobox label="Category" options={CATEGORIES} value={value} onChange={setValue} {...props} />
      <p>{`value=${value}`}</p>
    </>
  );
}

describe('Combobox (APG list autocomplete)', () => {
  it('typing filters and opens; arrows move aria-activedescendant; Enter selects', async () => {
    const { container } = render(<Picker />);
    const input = screen.getByRole('combobox', { name: 'Category' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.change(input, { target: { value: 't' } });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['T-shirts', 'Totes']);
    expect(screen.getByRole('status').textContent).toBe('2 results');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(document.getElementById(input.getAttribute('aria-activedescendant')).textContent).toBe('Totes');
    fireEvent.keyDown(input, { key: 'ArrowDown' }); // wraps
    expect(document.getElementById(input.getAttribute('aria-activedescendant')).textContent).toBe('T-shirts');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('value=tshirts')).toBeTruthy();
    expect(input.value).toBe('T-shirts');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('mouse selection, no-match message, Escape closes then clears, blur restores the selected label', () => {
    render(<Picker initial="mugs" />);
    const input = screen.getByRole('combobox', { name: 'Category' });
    expect(input.value).toBe('Mugs');
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.getByText('No matches')).toBeTruthy();
    fireEvent.blur(input);
    expect(input.value).toBe('Mugs'); // never shows an unselected value
    fireEvent.change(input, { target: { value: 'to' } });
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Totes' }));
    expect(screen.getByText('value=totes')).toBeTruthy();
    fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.hasAttribute('aria-activedescendant')).toBe(false); // Alt+Down opens without moving
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.value).toBe('');
    expect(screen.getByText('value=null')).toBeTruthy();
  });

  it('async mode: the parent filters through onInputChange; loading is announced', () => {
    const onInputChange = vi.fn();
    render(<Combobox label="Customer" options={[{ value: 'c1', label: 'Customer B' }]} filter={false} onInputChange={onInputChange} loading />);
    const input = screen.getByRole('combobox', { name: 'Customer' });
    fireEvent.change(input, { target: { value: 'zz' } });
    expect(onInputChange).toHaveBeenCalledWith('zz');
    expect(screen.getByRole('status').textContent).toBe('Loading…');
  });

  it('autoFocus marks the input for a Dialog to focus first', () => {
    render(<Combobox label="Customer" options={[]} autoFocus />);
    expect(screen.getByRole('combobox', { name: 'Customer' }).hasAttribute('data-autofocus')).toBe(true);
  });
});

describe('TreeView (APG)', () => {
  const NODES = [
    { id: 'apparel', label: 'Apparel', children: [{ id: 'tshirts', label: 'T-shirts' }, { id: 'bags', label: 'Bags', children: [{ id: 'totes', label: 'Totes' }] }] },
    { id: 'home', label: 'Home', children: [{ id: 'mugs', label: 'Mugs' }] },
  ];
  function Tree() {
    const [selected, setSelected] = useState(null);
    return <><TreeView label="Categories" nodes={NODES} defaultExpanded={['apparel']} selected={selected} onSelect={setSelected} /><output>{`selected=${selected}`}</output></>;
  }
  const item = (name) => screen.getByRole('treeitem', { name: new RegExp(`^${name}`) });

  it('levels, positions, expansion state and a single tab stop; axe-clean', async () => {
    const { container } = render(<Tree />);
    expect(screen.getByRole('tree', { name: 'Categories' })).toBeTruthy();
    expect(item('Apparel').getAttribute('aria-expanded')).toBe('true');
    expect(item('T-shirts').getAttribute('aria-level')).toBe('2');
    expect(item('Bags').getAttribute('aria-posinset')).toBe('2');
    expect(item('Bags').getAttribute('aria-setsize')).toBe('2');
    expect(item('T-shirts').hasAttribute('aria-expanded')).toBe(false);
    expect(screen.queryByRole('treeitem', { name: /^Totes/ })).toBeNull(); // Bags collapsed
    expect(screen.getAllByRole('treeitem').filter((t) => t.tabIndex === 0)).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('keyboard: Down/Up, Right expands then enters, Left collapses then goes to parent, Home/End, type-ahead, Enter selects', () => {
    render(<Tree />);
    item('Apparel').focus();
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('T-shirts'));
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('Bags'));
    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
    expect(item('Bags').getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(item('Totes'));
    fireEvent.keyDown(document.activeElement, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(item('Bags'));
    fireEvent.keyDown(document.activeElement, { key: 'ArrowLeft' });
    expect(item('Bags').getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(document.activeElement).toBe(item('Home'));
    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(document.activeElement).toBe(item('Apparel'));
    fireEvent.keyDown(document.activeElement, { key: 'h' });
    expect(document.activeElement).toBe(item('Home'));
    fireEvent.keyDown(document.activeElement, { key: 'Enter' });
    expect(screen.getByText('selected=home')).toBeTruthy();
    expect(item('Home').getAttribute('aria-selected')).toBe('true');
    expect(item('Home').tabIndex).toBe(0);
  });
});

describe('FileDrop and MediaGrid', () => {
  const file = (name, type, size = 1000) => new File([new Uint8Array(size)], name, { type });

  it('matchesAccept follows the native accept rules', () => {
    expect(matchesAccept(file('a.png', 'image/png'), 'image/*')).toBe(true);
    expect(matchesAccept(file('a.pdf', 'application/pdf'), 'image/*,.pdf')).toBe(true);
    expect(matchesAccept(file('a.txt', 'text/plain'), 'image/*,.pdf')).toBe(false);
    expect(matchesAccept(file('a.txt', 'text/plain'))).toBe(true);
  });

  it('a labelled native input; accepted files go to onFiles, rejected ones are announced with reasons', async () => {
    const onFiles = vi.fn();
    const { container } = render(<FileDrop label="Choose images" accept="image/*" multiple maxSize={2048} onFiles={onFiles} />);
    const input = screen.getByLabelText('Choose images');
    expect(input.type).toBe('file');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(input, { target: { files: [file('front.png', 'image/png'), file('notes.txt', 'text/plain'), file('huge.jpg', 'image/jpeg', 5000)] } });
    expect(onFiles).toHaveBeenCalledWith([expect.objectContaining({ name: 'front.png' })]);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('notes.txt: this file type is not accepted.');
    expect(alert.textContent).toContain('huge.jpg: larger than 2 KB.');
  });

  it('drop adds files and the zone highlights while dragging', () => {
    const onFiles = vi.fn();
    const { container } = render(<FileDrop label="Choose a file" onFiles={onFiles} />);
    const zone = container.querySelector('.file-drop');
    fireEvent.dragEnter(zone, { dataTransfer: { files: [] } });
    expect(zone.className).toContain('file-drop--active');
    fireEvent.drop(zone, { dataTransfer: { files: [file('a.png', 'image/png'), file('b.png', 'image/png')] } });
    expect(zone.className).not.toContain('file-drop--active');
    expect(onFiles).toHaveBeenCalledWith([expect.objectContaining({ name: 'a.png' })]); // single mode keeps one
  });

  it('MediaGrid: images with alt text, placeholders, labelled remove buttons', async () => {
    const onRemove = vi.fn();
    const { container } = render(<MediaGrid items={[{ id: 'm1', label: 'Front image', url: 'data:image/png;base64,iVBORw0KGgo=' }, { id: 'm2', label: 'Back image' }]} onRemove={onRemove} />);
    expect(screen.getByRole('img', { name: 'Front image' })).toBeTruthy();
    expect(screen.getByText('Back image').className).toBe('media-placeholder');
    fireEvent.click(screen.getByRole('button', { name: 'Remove Back image' }));
    expect(onRemove).toHaveBeenCalledWith('m2');
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('ChipList', () => {
  it('names each chip for removal, reports the id, and shows the empty text', async () => {
    const onRemove = vi.fn();
    const { container, rerender } = render(<ChipList label="Chosen categories" items={[{ id: 'c1', label: 'Shirts' }, { id: 'c2', label: 'Mugs' }]} onRemove={onRemove} />);
    expect(screen.getByRole('list', { name: 'Chosen categories' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Mugs' }));
    expect(onRemove).toHaveBeenCalledWith('c2');
    expect(await axeViolations(container)).toEqual([]);
    rerender(<ChipList label="Chosen categories" items={[]} onRemove={onRemove} emptyText="No categories" />);
    expect(screen.getByText('No categories')).toBeTruthy();
  });
});
