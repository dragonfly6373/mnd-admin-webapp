import { describe, expect, it } from 'vitest';
import { storeKindOf, StoreKind } from './store-kind.js';

describe('storeKindOf (TASK-026, backend E03-T15)', () => {
  it('reads the two kinds the backend sends', () => {
    expect(storeKindOf({ kind: 'market_stall' })).toBe(StoreKind.MARKET_STALL);
    expect(storeKindOf({ kind: 'standard' })).toBe(StoreKind.STANDARD);
  });

  it('renders any other value as standard (a future kind, or a summary from before E03-T15)', () => {
    expect(storeKindOf({ kind: 'kiosk' })).toBe(StoreKind.STANDARD);
    expect(storeKindOf({ kind: 'MARKET_STALL' })).toBe(StoreKind.STANDARD);
    expect(storeKindOf({})).toBe(StoreKind.STANDARD);
  });

  it('is null without a summary', () => {
    expect(storeKindOf(undefined)).toBeNull();
    expect(storeKindOf(null)).toBeNull();
  });
});
