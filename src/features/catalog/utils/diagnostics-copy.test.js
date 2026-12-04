import { describe, expect, it } from 'vitest';
import { checkLabel, headline, reasonLabel, skippedNote, statusOf } from './diagnostics-copy.js';

describe('diagnostics copy', () => {
  it('words known codes and falls back to the raw code', () => {
    expect(checkLabel('stock')).toMatch(/stock/);
    expect(checkLabel('x')).toBe('x');
    expect(reasonLabel('noPriceSet')).toMatch(/price/);
    expect(reasonLabel('zzz')).toBe('zzz');
    expect(reasonLabel(null)).toBeNull();
  });
  it('never calls an unavailable check a failure', () => {
    expect(statusOf('UNAVAILABLE').label).toBe('Could not be checked');
    expect(statusOf('FAILED').label).toBe('Failed');
    expect(headline({ sellable: false, checks: [{ status: 'UNAVAILABLE' }] })).toMatchObject({ tone: 'warning', body: '1 could not be checked.' });
    expect(headline({ sellable: false, checks: [{ status: 'FAILED' }, { status: 'FAILED' }] })).toMatchObject({ tone: 'danger', body: '2 checks failed.' });
    expect(headline({ sellable: true, checks: [] }).title).toBe('Sellable');
  });
  it('says what was not run', () => {
    expect(skippedNote({ channelId: 'c', regionId: 'r' })).toBeNull();
    expect(skippedNote({ channelId: null, regionId: 'r' })).toMatch(/sales channel/);
    expect(skippedNote({ channelId: 'c', regionId: null })).toMatch(/region/);
  });
});
