import { describe, expect, it } from 'vitest';
import { createdRange } from './date-range.js';

describe('createdRange', () => {
  it('sends local days as an inclusive start and an exclusive end', () => {
    expect(createdRange('2026-11-01', '2026-11-30')).toEqual({
      createdFrom: new Date(2026, 10, 1).toISOString(),
      createdTo: new Date(2026, 11, 1).toISOString(),
    });
  });

  it('allows an open end on either side and rolls over month and year ends', () => {
    expect(createdRange('2026-11-05', '')).toEqual({ createdFrom: new Date(2026, 10, 5).toISOString() });
    expect(createdRange('', '2026-12-31')).toEqual({ createdTo: new Date(2027, 0, 1).toISOString() });
  });

  it('sends nothing for a range out of order and ignores malformed days', () => {
    expect(createdRange('2026-11-10', '2026-11-01')).toEqual({});
    expect(createdRange('11/01/2026', undefined)).toEqual({});
  });
});
