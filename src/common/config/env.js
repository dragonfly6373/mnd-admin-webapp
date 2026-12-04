// Runtime configuration read from Vite env (`VITE_*` only; these values are public in the bundle).
// Never put credentials here.

const DEFAULT_API_BASE_URL = '/api'; // same-origin path; vite.config.js proxies it to the backend in dev

/** @param {Record<string, string|undefined>} [env] */
export function readApiConfig(env = import.meta.env) {
  const raw = (env.VITE_API_BASE_URL ?? '').trim();
  const baseUrl = (raw || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  return { baseUrl };
}

/**
 * OIDC sign-in configuration (TASK-004 D1). The issuer and client id are public values.
 * The client id must equal the backend's IAM_OIDC_AUDIENCE, or /auth/login rejects the ID token.
 * `enabled` is false when either value is missing; the dev-only ID-token adapter is then used in dev builds.
 * @param {Record<string, string|undefined>} [env]
 * @param {string} [origin]
 */
export function readOidcConfig(env = import.meta.env, origin = globalThis.location?.origin ?? '') {
  const issuer = (env.VITE_OIDC_ISSUER ?? '').trim().replace(/\/+$/, '');
  const clientId = (env.VITE_OIDC_CLIENT_ID ?? '').trim();
  const scope = (env.VITE_OIDC_SCOPE ?? '').trim() || 'openid email profile';
  return {
    enabled: Boolean(issuer && clientId),
    issuer,
    clientId,
    scope,
    redirectUri: `${origin}/auth/callback`,
    devMode: Boolean(env.DEV),
    // TASK-059: IAM access-token sign-in. The same build switch as the IAM routes (VITE_IAM_ROUTES_LIVE, checklist 10.1)
    // plus a configured issuer. Off: the ID token goes to store-api POST /auth/login as before.
    iamAccessToken: iamRoutesLive(env) && Boolean(issuer && clientId),
  };
}

/**
 * Whether the mnd-iam-api only routes are reachable (TASK-032 slice c: permission catalog, add/remove a permission on a
 * platform role, role audit). They exist only after the IAM cutover (user decision 25), before it store-api answers 404.
 * `VITE_IAM_ROUTES_LIVE=true` turns the controls on; anything else (default) hides them. Read at call time.
 * @param {Record<string, string|undefined>} [env]
 */
export function iamRoutesLive(env = import.meta.env) {
  return String(env.VITE_IAM_ROUTES_LIVE ?? '').trim().toLowerCase() === 'true';
}
