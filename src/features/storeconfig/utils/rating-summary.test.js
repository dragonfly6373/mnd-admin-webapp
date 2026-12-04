import { describe, expect, it } from 'vitest';
import { ratingView } from './rating-summary.js';

describe('ratingView', () => {
  it('lists scores 5 to 1, fills missing ones with zero and keeps two decimals', () => {
    expect(ratingView({ ratingCount: 3, averageRating: 4.5, ratingCounts: { 5: 2, 4: 1 } })).toEqual({
      count: 3,
      average: '4.50',
      rows: [{ score: '5', count: 2 }, { score: '4', count: 1 }, { score: '3', count: 0 }, { score: '2', count: 0 }, { score: '1', count: 0 }],
    });
    expect(ratingView({ ratingCount: 0, averageRating: '0.00', ratingCounts: {} }).average).toBe('0.00');
  });
  it('rejects an answer without a usable count', () => {
    expect(ratingView(null)).toBeNull();
    expect(ratingView({ ratingCount: 'x' })).toBeNull();
    expect(ratingView({ ratingCount: -1 })).toBeNull();
  });
});
