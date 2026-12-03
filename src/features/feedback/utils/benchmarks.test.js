import { describe, expect, it } from 'vitest';
import { monthText, scoreText, standing, validateKey } from './benchmarks.js';

const month = (storeScore) => ({ storeScore, percentiles: { p25: '30.00', p50: '45.00', p75: '60.00' } });

describe('benchmarks', () => {
  it('formats scores and months', () => {
    expect(scoreText('45.5000')).toBe('45.5');
    expect(scoreText(null)).toBe('—');
    expect(monthText('2026-10-01')).toBe('2026-10');
  });
  it('places a score against the percentiles, and says nothing without a score', () => {
    expect(standing(month('10'))).toBe('below');
    expect(standing(month('40'))).toBe('middle-low');
    expect(standing(month('50'))).toBe('middle-high');
    expect(standing(month('70'))).toBe('above');
    expect(standing(month(null))).toBeNull();
  });
  it('requires a key', () => {
    expect(validateKey('  ')).toBeTruthy();
    expect(validateKey('nps.overall')).toBeNull();
  });
});
