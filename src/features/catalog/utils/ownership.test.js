import { describe, expect, it } from 'vitest';
import { Ownership, ownershipOf } from './ownership.js';

describe('product ownership (TASK-023, backend E04-T12)', () => {
  it('null is shared; the current store or another store owns the rest', () => {
    expect(ownershipOf(null, 's1')).toBe(Ownership.SHARED);
    expect(ownershipOf(undefined, 's1')).toBe(Ownership.SHARED); // a detail from before V060
    expect(ownershipOf('s1', 's1')).toBe(Ownership.THIS_STORE);
    expect(ownershipOf('s2', 's1')).toBe(Ownership.OTHER_STORE);
  });
});
