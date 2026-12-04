// One Idempotency-Key per deliberate action, reused only to retry the same request (RULES §9, backend ADR-102 §3).
// Plain module: no React imports. A hook or component keeps one tracker for its lifetime (`useRef(createIntentKeys())`).
import { isUnknownOutcome } from '../api/api-error.js';

const randomKey = () => globalThis.crypto.randomUUID();

/**
 * @param {() => string} [makeKey] key factory (tests pass a counter)
 * @returns {{ keyFor: (request: unknown) => string, settle: (error?: unknown) => void, hasPendingRetry: () => boolean }}
 *   `keyFor(request)` gives the key to send `request` with. The previous key is handed out again only when the
 *   previous attempt had an unknown outcome (no answer, 5xx) AND `request` is the same request (same JSON). Anything
 *   else, including a definite refusal (400, 409) or a changed body, starts a new intent with a new key: a key
 *   replayed with a different body would answer with the first request's result. `settle(error)` records how the
 *   attempt ended: no argument (success) forgets the key.
 */
export function createIntentKeys(makeKey = randomKey) {
  let current = null; // { key, fingerprint, unknown }
  return {
    keyFor(request) {
      const fingerprint = JSON.stringify(request);
      if (current && current.unknown && current.fingerprint === fingerprint) return current.key;
      current = { key: makeKey(), fingerprint, unknown: false };
      return current.key;
    },
    settle(error) {
      if (!current) return;
      if (error === undefined || error === null) current = null;
      else current.unknown = isUnknownOutcome(error);
    },
    hasPendingRetry: () => Boolean(current?.unknown),
  };
}
