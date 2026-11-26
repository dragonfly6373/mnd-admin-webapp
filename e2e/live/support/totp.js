import { createHmac } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

// RFC 6238 TOTP for the live suite's platform admin (TASK-015): HMAC-SHA-1, 30-second steps, 6 digits, the
// parameters of the backend's MfaService (`algorithm=SHA1&digits=6&period=30`). No dependency beyond node:crypto.

const STEP_SECONDS = 30;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** RFC 4648 base32 (the authenticator-app form of the secret) to bytes. Padding and spaces are ignored. */
export function base32Decode(text) {
  const clean = text.replace(/[\s=]/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error('The TOTP secret is not base32.');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

/** The step counter for a time in milliseconds. */
export const totpCounter = (nowMs = Date.now()) => Math.floor(nowMs / 1000 / STEP_SECONDS);

/**
 * The code for one counter. `key` is the raw secret (bytes); `digits` defaults to 6. RFC 4226 §5.3 dynamic
 * truncation. The RFC 6238 appendix B vectors use 8 digits, which the unit test checks.
 */
export function hotp(key, counter, digits = 6) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** digits).padStart(digits, '0');
}

/** The current code for a base32 secret. */
export function totp(secret, { nowMs = Date.now(), digits = 6 } = {}) {
  return hotp(base32Decode(secret), totpCounter(nowMs), digits);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A code for a step the backend has not seen from this suite. MfaService refuses a counter that is not above the
 * last one it accepted (replay counter), so two sign-ins inside one 30-second step would fail. The last counter
 * used is kept in `counterFile` (a number, not a secret), because the setup project and the specs may run in
 * different worker processes. Waits for the next step when needed (at most 30 s).
 */
export async function nextTotp(secret, { counterFile, now = Date.now, wait = sleep } = {}) {
  const last = counterFile && existsSync(counterFile) ? Number(readFileSync(counterFile, 'utf8')) || 0 : 0;
  let counter = totpCounter(now());
  if (counter <= last) {
    await wait((last + 1) * STEP_SECONDS * 1000 - now() + 250);
    counter = totpCounter(now());
  }
  if (counterFile) writeFileSync(counterFile, String(counter));
  return hotp(base32Decode(secret), counter);
}
