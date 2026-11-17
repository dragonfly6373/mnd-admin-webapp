import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Icon } from './Icon.jsx';

afterEach(cleanup);

describe('Icon', () => {
  it('is decorative by default: hidden from assistive technology', () => {
    const { container } = render(<Icon name="magnify" className="extra" />);
    const icon = container.firstChild;
    expect(icon.className).toBe('mdi mdi-magnify extra');
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.getAttribute('role')).toBeNull();
  });

  it('with a label it is an image with that accessible name', () => {
    render(<Icon name="alert-outline" label="Warning" />);
    const icon = screen.getByRole('img', { name: 'Warning' });
    expect(icon.getAttribute('aria-hidden')).toBeNull();
  });
});
