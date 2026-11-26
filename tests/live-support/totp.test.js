// @vitest-environment node
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { base32Decode, hotp, nextTotp, totp, totpCounter } from '../../e2e/live/support/totp.js';

// RFC 6238 appendix B, SHA-1 rows: the key is the ASCII string "12345678901234567890", 8-digit codes.
const KEY = Buffer.from('12345678901234567890', 'ascii');
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // the same key in base32
const VECTORS = [
  [59, '94287082'],
  [1111111109, '07081804'],
  [1111111111, '14050471'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
  [20000000000, '65353130'],
];

describe('totp', () => {
  it('decodes the base32 form of the RFC key', () => {
    expect(base32Decode(SECRET).equals(KEY)).toBe(true);
    expect(base32Decode('gezd gnbv gy3t qojq gezd gnbv gy3t qojq').equals(KEY)).toBe(true);
    expect(() => base32Decode('NOT-BASE32!')).toThrow('not base32');
  });

  it.each(VECTORS)('matches the RFC 6238 SHA-1 vector at T=%i', (seconds, code) => {
    expect(hotp(KEY, totpCounter(seconds * 1000), 8)).toBe(code);
    expect(totp(SECRET, { nowMs: seconds * 1000, digits: 8 })).toBe(code);
  });

  it('gives 6 digits by default, the last 6 of the 8-digit vector', () => {
    expect(totp(SECRET, { nowMs: 59_000 })).toBe('287082');
  });

  it('never reuses a step: it waits for the next one and records the counter', async () => {
    const counterFile = join(mkdtempSync(join(tmpdir(), 'live-totp-')), 'counter');
    let clock = 59_000; // step 1
    const waits = [];
    const wait = async (ms) => {
      waits.push(ms);
      clock += ms;
    };
    const now = () => clock;
    await expect(nextTotp(SECRET, { counterFile, now, wait })).resolves.toBe('287082');
    expect(waits).toEqual([]);
    expect(readFileSync(counterFile, 'utf8')).toBe('1');

    const second = await nextTotp(SECRET, { counterFile, now, wait });
    expect(waits).toEqual([1_250]); // to 60 s, the start of step 2, plus a margin
    expect(second).toBe(hotp(KEY, 2));
    expect(readFileSync(counterFile, 'utf8')).toBe('2');
  });
});
