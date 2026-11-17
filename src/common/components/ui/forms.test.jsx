import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, ErrorKind } from '../../api/api-error.js';
import { axeViolations } from '../../testing/a11y.js';
import { Checkbox, Field, RadioGroup, Select, Switch, TextArea, TextInput } from './Field.jsx';
import { FormActions } from './FormActions.jsx';
import { FormErrorSummary } from './FormErrorSummary.jsx';

afterEach(cleanup);

describe('TextInput / TextArea / Select', () => {
  it('label, required marker, help and error are wired to the control', async () => {
    const { container } = render(<TextInput label="Store name" required help="Shown to customers." error={['is required', 'too short']} defaultValue="" />);
    const input = screen.getByRole('textbox', { name: 'Store name (required)' });
    expect(input.className).toBe('field-control');
    expect(input.required).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const described = input.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id).textContent);
    expect(described).toEqual(['Error: is required too short', 'Shown to customers.']);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('without help or error there is no describedby or invalid state', () => {
    render(<TextInput label="Code" />);
    const input = screen.getByRole('textbox', { name: 'Code' });
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('TextArea and Select (options array or children) render native controls', async () => {
    const { container } = render(
      <>
        <TextArea label="Notes" defaultValue="hi" />
        <Select label="Currency" options={[{ value: 'VND', label: 'VND' }, { value: 'USD', label: 'USD', disabled: true }]} defaultValue="VND" />
        <Select label="Locale"><option>vi-VN</option></Select>
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Notes' }).tagName).toBe('TEXTAREA');
    const currency = screen.getByRole('combobox', { name: 'Currency' });
    expect([...currency.options].map((o) => [o.value, o.disabled])).toEqual([['VND', false], ['USD', true]]);
    expect(screen.getByRole('combobox', { name: 'Locale' }).options).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('Field render prop supports custom controls', () => {
    render(<Field label="Code" help="6 digits">{(control) => <input {...control} inputMode="numeric" />}</Field>);
    const input = screen.getByRole('textbox', { name: 'Code' });
    expect(document.getElementById(input.getAttribute('aria-describedby')).textContent).toBe('6 digits');
  });
});

describe('Checkbox / Switch / RadioGroup', () => {
  it('Checkbox and Switch: labelled, switch role, help wired', async () => {
    const { container } = render(
      <>
        <Checkbox label="Show low-stock warnings" defaultChecked />
        <Switch label="Accept orders" help="Turn off to pause checkout." />
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Show low-stock warnings' }).checked).toBe(true);
    const sw = screen.getByRole('switch', { name: 'Accept orders' });
    expect(document.getElementById(sw.getAttribute('aria-describedby')).textContent).toBe('Turn off to pause checkout.');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('RadioGroup: a named group; controlled value changes through onChange', async () => {
    function Density() {
      const [value, setValue] = useState('comfortable');
      return (
        <>
          <RadioGroup legend="Row density" value={value} onChange={setValue} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
          <p>chosen: {value}</p>
        </>
      );
    }
    const { container } = render(<Density />);
    expect(screen.getByRole('group', { name: 'Row density' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Compact' }));
    expect(screen.getByText('chosen: compact')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Compact' }).checked).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('RadioGroup uncontrolled with an error describes the group', () => {
    const onChange = vi.fn();
    render(<RadioGroup legend="Type" defaultValue="a" onChange={onChange} error="Pick one" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
    const group = screen.getByRole('group', { name: 'Type' });
    expect(document.getElementById(group.getAttribute('aria-describedby')).textContent).toBe('Error: Pick one');
    fireEvent.click(screen.getByRole('radio', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith('b', expect.anything());
  });
});

describe('FormErrorSummary', () => {
  const validation = () =>
    new ApiRequestError({
      kind: ErrorKind.VALIDATION,
      status: 400,
      errors: [
        { code: 'VALIDATION_ERROR', message: 'name: must not be blank' },
        { code: 'VALIDATION_ERROR', message: 'Store is archived' },
      ],
    });

  it('takes focus, lists form errors, and links field errors to their controls', async () => {
    const { container } = render(
      <>
        <FormErrorSummary error={validation()} fieldIds={{ name: 'store-name' }} labels={{ name: 'Store name' }} />
        <TextInput id="store-name" label="Store name" />
      </>,
    );
    const summary = screen.getByRole('region', { name: 'Fix the following, then try again' });
    expect(document.activeElement).toBe(summary);
    expect(summary.textContent).toContain('Store is archived');
    fireEvent.click(screen.getByRole('link', { name: 'Store name: must not be blank' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Store name' }));
    expect(await axeViolations(container)).toEqual([]);
  });

  it('renders nothing for no error or for infrastructure failures (ErrorState handles those)', () => {
    const { container } = render(
      <>
        <FormErrorSummary error={null} />
        <FormErrorSummary error={new ApiRequestError({ kind: ErrorKind.SERVER, status: 500, errors: [{ message: 'boom' }] })} />
      </>,
    );
    expect(container.innerHTML).toBe('');
  });

  it('accepts plain { formErrors, fieldErrors } from client-side validation; unlinked paths are text', () => {
    render(<FormErrorSummary error={{ formErrors: [], fieldErrors: { qty: ['must be positive'] } }} />);
    expect(screen.getByText('qty: must be positive')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('FormActions', () => {
  it('renders the sticky actions bar', () => {
    const { container } = render(<FormActions><button type="submit">Save</button></FormActions>);
    expect(container.firstChild.className).toBe('form-actions');
  });
});
