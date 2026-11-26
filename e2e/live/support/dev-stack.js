import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Public values of the backend's local dev stack (mnd-store-api ADR-055, started with `./run.sh dev-stack`).
// They are values, not copied docs: each names the backend file or decision it comes from. The only secret is
// the shared test-user password, which is read from the environment and never logged (TASK-015).

/** Keycloak, Compose service `keycloak`, profile `dev-idp`, host port 8180 (ADR-055 D1). */
export const KEYCLOAK_URL = 'http://localhost:8180';
/** Realm `mnd-store` from `docker/keycloak/realm-mnd-store.json` (ADR-055 D2). The backend's IAM_OIDC_ISSUER_URI. */
export const OIDC_ISSUER = `${KEYCLOAK_URL}/realms/mnd-store`;
/** Public client, also the backend's IAM_OIDC_AUDIENCE (ADR-055 D2). */
export const OIDC_CLIENT_ID = 'mnd-admin-webapp';
/** Standard Keycloak token endpoint for the direct grant (ADR-055 D2). E01-T16 confirms the path. */
export const TOKEN_ENDPOINT = `${OIDC_ISSUER}/protocol/openid-connect/token`;
/** Backend on the host (`./run.sh dev-stack`, `server.port` 8081), never the Compose Tomcat (ADR-055 D5). */
export const BACKEND_URL = 'http://localhost:8081';
/** Mailpit HTTP API and UI, Compose service `mailpit`, profile `dev-idp` (ADR-055 D6). */
export const MAILPIT_URL = 'http://localhost:8025';
/** The live dev server's port. A registered redirect URI of the client: http://localhost:5199/auth/callback. */
export const APP_PORT = 5199;
/** Shared password of the four realm test users (ADR-055 D3). Set in the shell or in `.rules/local.env`. */
export const PASSWORD_ENV = 'DEV_IDP_TEST_USER_PASSWORD';

/**
 * The four Keycloak test users of `docker/keycloak/realm-mnd-store.json` (E01-T16, fixed IDs recorded for
 * E01-T17). `sub` is the Keycloak user ID, which the backend stores as the OIDC subject. Phones and the seeded
 * store come from E01-T17's seed and are added when it lands. The invitee never has an IAM identity until an
 * invite is accepted, so it is the user for the rejected-identity case.
 */
export const USERS = Object.freeze({
  owner: Object.freeze({ username: 'dev-owner', sub: 'd0000000-0000-4000-8000-000000000001' }),
  manager: Object.freeze({ username: 'dev-manager', sub: 'd0000000-0000-4000-8000-000000000002' }),
  platformAdmin: Object.freeze({ username: 'dev-platform-admin', sub: 'd0000000-0000-4000-8000-000000000003' }),
  invitee: Object.freeze({ username: 'dev-invitee', sub: 'd0000000-0000-4000-8000-000000000004' }),
});

/** Set by the preflight for the specs (workers inherit it): '1' when the owner's IAM identity exists (E01-T17). */
export const SEEDED_ENV = 'LIVE_OWNER_SEEDED';

const LOCAL_ENV = fileURLToPath(new URL('../../../.rules/local.env', import.meta.url));

/** Loads the gitignored `.rules/local.env` when it exists. Variables already set in the shell win. */
export function loadLocalEnv(path = LOCAL_ENV) {
  if (existsSync(path)) process.loadEnvFile(path);
}

const START_STACK = 'Start it in mnd-store-api with `./run.sh dev-stack` (backend E01-T16).';

async function probe(fetchImpl, url) {
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
    return { status: response.status, response };
  } catch {
    return { status: null, response: null };
  }
}

function seen(status) {
  return status === null ? 'no answer' : `HTTP ${status}`;
}

/**
 * Checks the dev stack in order and stops at the first missing piece, with a message that names it and how to
 * start it. Messages hold only the public URLs above, never a token, password or response body.
 * Resolves with `{ seeded }` (whether the owner has an IAM identity yet) when the stack is up; rejects with an
 * Error otherwise.
 */
export async function checkDevStack({ fetchImpl = fetch, env = process.env } = {}) {
  const discovery = `${OIDC_ISSUER}/.well-known/openid-configuration`;
  const idp = await probe(fetchImpl, discovery);
  if (idp.status !== 200) {
    throw new Error(`Live tests need the local Keycloak realm, but ${discovery} gave ${seen(idp.status)}. ${START_STACK}`);
  }
  const issuer = await idp.response.json().then((body) => body?.issuer, () => undefined);
  if (issuer !== OIDC_ISSUER) {
    throw new Error(`The Keycloak realm at ${KEYCLOAK_URL} does not name ${OIDC_ISSUER} as its issuer. ${START_STACK}`);
  }

  const readiness = `${BACKEND_URL}/health/readiness`;
  const backend = await probe(fetchImpl, readiness);
  if (backend.status !== 200) {
    throw new Error(`Live tests need the backend on the host, but ${readiness} gave ${seen(backend.status)}. ${START_STACK}`);
  }

  const inbox = `${MAILPIT_URL}/api/v1/messages`;
  const mail = await probe(fetchImpl, inbox);
  if (mail.status !== 200) {
    throw new Error(`Live tests read one-time codes from Mailpit, but ${inbox} gave ${seen(mail.status)}. ${START_STACK}`);
  }

  if (!env[PASSWORD_ENV]) {
    throw new Error(`${PASSWORD_ENV} is not set. Set it in the shell or in .rules/local.env (gitignored).`);
  }

  // Step 5: a real realm token for the owner, through the backend's decoder. The realm issued the token a moment
  // ago, so a 401 means the identity is unknown: `./run.sh dev-seed` (E01-T17) has not run. The backend hides
  // the reason in the body (E01-T16 checked `unknownIdentity` in its audit log), so only the status is read.
  const idToken = await idTokenFor(USERS.owner, { fetchImpl, env });
  const login = `${BACKEND_URL}/auth/login`;
  let status = null;
  try {
    const response = await fetchImpl(login, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(10000),
    });
    status = response.status;
  } catch {
    // Reported below as "no answer".
  }
  if (status === 200) return { seeded: true };
  if (status === 401) return { seeded: false };
  if (status === 503) {
    throw new Error(`POST ${login} gave HTTP 503: the backend has no OIDC issuer configured. Start it with \`./run.sh dev-stack\`, not \`./run.sh dev\`.`);
  }
  throw new Error(`POST ${login} with the owner's realm token gave ${seen(status)}; expected 200, or 401 before the seed.`);
}

/**
 * A realm ID token for a test user, by Keycloak's direct grant on the public client (realm
 * `directAccessGrantsEnabled`). For preflight and API-side setup only: the browser signs in through the real
 * redirect. Errors name the user and the status, never the password, the token or the response body.
 */
export async function idTokenFor(user, { fetchImpl = fetch, env = process.env } = {}) {
  const password = env[PASSWORD_ENV];
  if (!password) throw new Error(`${PASSWORD_ENV} is not set. Set it in the shell or in .rules/local.env (gitignored).`);
  let response;
  try {
    response = await fetchImpl(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: OIDC_CLIENT_ID,
        username: user.username,
        password,
        scope: 'openid',
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error(`Keycloak's token endpoint gave no answer for ${user.username}. ${START_STACK}`);
  }
  if (response.status === 401) {
    throw new Error(`Keycloak refused the password for ${user.username}: ${PASSWORD_ENV} differs from the one the realm was started with.`);
  }
  const body = response.ok ? await response.json().catch(() => null) : null;
  if (typeof body?.id_token !== 'string') {
    throw new Error(`Keycloak's token endpoint gave HTTP ${response.status} without an ID token for ${user.username}.`);
  }
  return body.id_token;
}
