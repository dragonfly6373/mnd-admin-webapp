import { describe, expect, it } from 'vitest';
import { axeViolations } from './a11y.js';

describe('axeViolations', () => {
  it('reports real WCAG problems (so empty results in widget tests mean something)', async () => {
    const container = document.createElement('div');
    container.innerHTML = '<input type="text"><button type="button"></button><img src="x.png">';
    document.body.append(container);
    const ids = (await axeViolations(container)).map((line) => line.split(':')[0]);
    container.remove();
    expect(new Set(ids)).toEqual(new Set(['label', 'button-name', 'image-alt']));
  });
});
