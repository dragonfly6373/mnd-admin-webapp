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

// The four test users (store owner, store manager, platform admin, invitee) get their usernames, `sub`s and
// phones from the realm file (E01-T16) and the seed (E01-T17). Neither exists yet, so there are no users here.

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
 * Resolves when everything needed so far is up; rejects with an Error otherwise.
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

  // Next (TASK-015 build order step 1): a direct-grant ID token for the owner, then POST /auth/login.
  // `401 unknownIdentity` means `./run.sh dev-seed` has not run (E01-T17); `503` means no issuer is configured.
}
