// Route access rules (TASK-005). UI guards decide what to render and where to navigate. They are NOT
// authorization: the backend authorizes every request, and a 403 there is always possible.
import { SessionStatus } from './session-store.js';

export { safeReturnPath } from './return-path.js';

/**
 * An access rule, as used in the app's route table:
 *   { kind: 'public' }                         anyone, signed in or not
 *   { kind: 'session' }                        any signed-in person
 *   { kind: 'store', anyOf: ['code', …] }      signed in, and holds one of these permissions in some store (ADR-028)
 *   { kind: 'platform', anyOf: ['code', …] }   signed in, and holds one of these platform permissions (ADR-036)
 *   { kind: 'any', rules: [rule, …] }          any one of the rules passes, e.g. a shared resource that accepts a
 *                                              store code or its platform equivalent (backend ADR-038 D6, TASK-007)
 */
export const Access = Object.freeze({
  PUBLIC: Object.freeze({ kind: 'public' }),
  SESSION: Object.freeze({ kind: 'session' }),
  store: (...anyOf) => Object.freeze({ kind: 'store', anyOf }),
  platform: (...anyOf) => Object.freeze({ kind: 'platform', anyOf }),
  any: (...rules) => Object.freeze({ kind: 'any', rules: Object.freeze(rules) }),
});

/** Grants while GET /iam/me is loading or has failed (TASK-020). */
export const UNKNOWN_GRANTS = Object.freeze({ known: false, platform: new Set(), stores: new Map() });

/**
 * @param {{ kind: string, anyOf?: string[] }} rule
 * @param {{ known: boolean, platform: Set<string>, stores: Map<string, Set<string>> }} grants
 * @returns {'allowed' | 'unverified' | 'denied'}
 *   'unverified': the rule needs permissions we cannot see (yet). The UI lets the person through and relies on
 *   the backend's 403 (TASK-005 D1, kept by TASK-020 for a failed /iam/me).
 */
export function evaluateAccess(rule, grants = UNKNOWN_GRANTS) {
  if (!rule || rule.kind === 'public' || rule.kind === 'session') return 'allowed';
  if (rule.kind === 'any') {
    const results = rule.rules.map((inner) => evaluateAccess(inner, grants));
    if (results.includes('allowed')) return 'allowed';
    return results.includes('unverified') ? 'unverified' : 'denied';
  }
  if (!grants.known) return 'unverified';
  if (rule.kind === 'platform') return rule.anyOf.some((code) => grants.platform.has(code)) ? 'allowed' : 'denied';
  if (rule.kind === 'store') {
    for (const permissions of grants.stores.values()) {
      if (rule.anyOf.some((code) => permissions.has(code))) return 'allowed';
    }
    return 'denied';
  }
  return 'denied'; // unknown rule kinds fail closed
}

/**
 * Where a session status belongs: null means "anywhere protected" (a live session).
 * Guards handle `signing-in` themselves (a loading state), so it is not mapped here.
 */
export function pathForStatus(status) {
  switch (status) {
    case SessionStatus.AUTHENTICATED:
      return null;
    case SessionStatus.MFA_PENDING:
      return '/login/mfa';
    case SessionStatus.DEVICE_PENDING:
      return '/login/device';
    case SessionStatus.INVITE_PENDING:
      return '/accept-invite';
    default:
      return '/login';
  }
}
