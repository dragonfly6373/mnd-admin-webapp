import { describe, expect, it } from 'vitest';
import { normalizeWorklistKind, worklistQuery } from './worklist-kind.js';

describe('worklist kind', () => {
  it('keeps only the two lowercase kinds; everything else is All', () => {
    expect(normalizeWorklistKind('capture')).toBe('capture');
    expect(normalizeWorklistKind('refund')).toBe('refund');
    for (const bad of ['Capture', 'REFUND', '', 'foo', undefined, null, ' refund']) expect(normalizeWorklistKind(bad)).toBe('');
  });

  it('adds operationKind to the query only for a valid kind', () => {
    expect(worklistQuery({ page: 2, limit: 50, operationKind: 'refund' })).toEqual({ page: 2, limit: 50, operationKind: 'refund' });
    expect(worklistQuery({ page: 0, limit: 30, operationKind: 'Capture' })).toEqual({ page: 0, limit: 30 });
    expect(worklistQuery()).toEqual({ page: 0, limit: 30 });
  });
});
