import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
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
 * E01-T17). `sub` is the Keycloak user ID, which the backend stores as the OIDC subject. `authIdentityId` and
 * `phone` (the verified account phone's E.164 digits, a dev-only range) come from E01-T17's
 * `docker/dev-seed/seed.sql`. The invitee never has an IAM identity until an invite is accepted, so it is the user
 * for the rejected-identity case. `role` names its stored browser state (`statePath`).
 * The owner gets every store permission (RBAC bootstrap, `docker/dev-seed/bootstrap.env`). The manager gets the
 * store's default `manager` role through the IAM role API (`./run.sh dev-seed-api manager`): settings and payment
 * writes, but only reads for catalog and inventory (backend `DefaultStoreRoles`). The platform admin has every
 * platform permission once TOTP is enrolled, and no store.
 */
export const USERS = Object.freeze({
  owner: Object.freeze({ role: 'owner', username: 'dev-owner', sub: 'd0000000-0000-4000-8000-000000000001', authIdentityId: 'dev_ai_owner', phone: '84900000001' }),
  manager: Object.freeze({ role: 'manager', username: 'dev-manager', sub: 'd0000000-0000-4000-8000-000000000002', authIdentityId: 'dev_ai_manager', phone: '84900000002' }),
  platformAdmin: Object.freeze({ role: 'platformAdmin', username: 'dev-platform-admin', sub: 'd0000000-0000-4000-8000-000000000003', authIdentityId: 'dev_ai_admin', phone: '84900000003' }),
  invitee: Object.freeze({ role: 'invitee', username: 'dev-invitee', sub: 'd0000000-0000-4000-8000-000000000004' }),
});

/**
 * The seeded store and its reference rows (`docker/dev-seed/seed.sql`, E01-T17, written for Flyway V062). The seed
 * only adds rows, so specs may rely on these and must not rely on counts.
 */
export const STORE = Object.freeze({
  id: 'dev_store_main',
  name: 'MND Dev Store',
  channel: Object.freeze({ id: 'dev_sc_web', name: 'Dev web storefront' }),
  region: Object.freeze({ id: 'dev_reg_vn', name: 'Vietnam', currency: 'VND' }),
  location: Object.freeze({ id: 'dev_sl_main', name: 'Dev main warehouse' }),
});

/** Seeded catalog rows (`seed.sql`): a product with two variants, and the inventory item of the first variant. */
export const SEED_CATALOG = Object.freeze({
  product: Object.freeze({ id: 'dev_prod_coffee', title: 'Robusta coffee beans', variants: Object.freeze(['250 g', '500 g']) }),
  otherProducts: Object.freeze(['Thai Nguyen green tea', 'ST25 jasmine rice']),
  inventoryItem: Object.freeze({ id: 'dev_inv_coffee_250', sku: 'DEV-COFFEE-250' }),
  // The 250 g variant's one base price (`seed.sql` `dev_price_coffee_250`, no quantity bounds). The store supports
  // only VND (`dev_stc_main_vnd`). Owner has `pricing.manage` (bootstrap: every store code); the manager does not
  // (backend V061, owner-only default).
  price: Object.freeze({ variant: '250 g', currencyCode: 'VND', amount: '95000' }),
});

/** Seeded customers (`seed.sql`), as `first last`. */
export const SEED_CUSTOMERS = Object.freeze(['Lan Nguyen', 'Minh Tran', 'Dev Manager']);

/**
 * Where the backend's dev-only OTP sink mails a phone's codes (E02-T29 `LocalMailOtpDelivery`, ADR-055 D6):
 * `<E.164 digits>@otp.localhost`, subject `[dev OTP] <purpose> challenge <challengeId>`, the code only in the body
 * (`Your <purpose> code is <6 digits>.`).
 */
export const otpAddress = (user) => `${user.phone}@otp.localhost`;

/**
 * The 6-digit code of one OTP challenge, read from Mailpit's v1 API (search, then the message). `challengeId` is
 * the one the backend returned for the request (`POST /auth/device-verification` or `/auth/step-up`), so an
 * older code in the inbox can never be picked and the inbox is never cleared. Polls until `timeoutMs`. The code
 * and the body are never logged; errors name the address and the challenge only.
 */
export async function mailpitCode(user, challengeId, { fetchImpl = fetch, timeoutMs = 15000, intervalMs = 500 } = {}) {
  const query = `to:${otpAddress(user)} subject:"challenge ${challengeId}"`;
  const search = `${MAILPIT_URL}/api/v1/search?${new URLSearchParams({ query })}`;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = await fetchImpl(search).then((r) => (r.ok ? r.json() : null), () => null);
    const id = found?.messages?.[0]?.ID;
    if (id) {
      const message = await fetchImpl(`${MAILPIT_URL}/api/v1/message/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null), () => null);
      const code = /code is (\d{6})\./.exec(message?.Text ?? '')?.[1];
      if (code) return code;
      throw new Error(`The Mailpit message to ${otpAddress(user)} for challenge ${challengeId} holds no 6-digit code.`);
    }
    if (Date.now() >= deadline) {
      throw new Error(`No Mailpit message to ${otpAddress(user)} for challenge ${challengeId} within ${timeoutMs} ms. Is IAM_OTP_LOCAL_SINK_ENABLED on (backend E02-T29)?`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

/**
 * The backend's phone code limits (ADR-029 §3, backend `OtpChallengeService`): per phone and per identity, a 60 s
 * cooldown per purpose, 2 codes per 5 minutes and 5 per 24 hours. Step-up codes count too.
 */
export const PHONE_CODE_LIMITS = Object.freeze({ cooldownMs: 60_000, burstMs: 5 * 60_000, burst: 2, dayMs: 24 * 3_600_000, day: 5 });
const PHONE_CODE_MARGIN_MS = 2_000;

/**
 * How long to wait before the backend will issue `user` another `purpose` code (`STEP_UP`, `NEW_DEVICE_LOGIN`):
 * 0 when it can be sent now. Reads the sends from Mailpit (one message per challenge, newest first), so earlier
 * runs and other specs count. Rejects, without waiting, when the 24-hour budget is spent, because a wait of hours
 * is never useful in a run. Reads subjects and dates only, never a body.
 */
export async function phoneCodeWait(user, purpose, { fetchImpl = fetch, now = Date.now() } = {}) {
  const query = `to:${otpAddress(user)}`;
  const url = `${MAILPIT_URL}/api/v1/search?${new URLSearchParams({ query, limit: String(PHONE_CODE_LIMITS.day * 4) })}`;
  const found = await fetchImpl(url).then((r) => (r.ok ? r.json() : null), () => null);
  if (!found) throw new Error(`Mailpit did not list the codes sent to ${otpAddress(user)}, so the phone code budget is unknown.`);
  const sends = (found.messages ?? [])
    .map((m) => ({ at: Date.parse(m.Created), purpose: /\[dev OTP\] (\S+) challenge/.exec(m.Subject ?? '')?.[1] }))
    .filter((s) => Number.isFinite(s.at) && s.at > now - PHONE_CODE_LIMITS.dayMs)
    .sort((a, b) => a.at - b.at);

  if (sends.length >= PHONE_CODE_LIMITS.day) {
    const frees = new Date(sends[sends.length - PHONE_CODE_LIMITS.day].at + PHONE_CODE_LIMITS.dayMs).toISOString();
    throw new Error(`${otpAddress(user)} has had ${sends.length} codes in 24 hours (limit ${PHONE_CODE_LIMITS.day}); the next one frees at ${frees}.`);
  }
  const last = sends.filter((s) => s.purpose === purpose).at(-1);
  const recent = sends.filter((s) => s.at > now - PHONE_CODE_LIMITS.burstMs);
  const ready = Math.max(
    last ? last.at + PHONE_CODE_LIMITS.cooldownMs : 0,
    // All but the newest (burst - 1) of the recent sends must leave the 5-minute window.
    recent.length >= PHONE_CODE_LIMITS.burst ? recent[recent.length - PHONE_CODE_LIMITS.burst].at + PHONE_CODE_LIMITS.burstMs : 0,
  );
  return ready > now ? ready - now + PHONE_CODE_MARGIN_MS : 0;
}

/**
 * The platform admin's TOTP secret file. E01-T17 enrolled TOTP through the API and its helper keeps the secret
 * outside both repositories (`docker/dev-seed/lib.sh`, mode 600). User decision 2026-11-26: the live suite reads it
 * from there at run time and never copies, logs or commits it. Override the path with LIVE_ADMIN_TOTP_FILE.
 */
export const ADMIN_TOTP_FILE_ENV = 'LIVE_ADMIN_TOTP_FILE';
export const adminTotpFile = (env = process.env) =>
  env[ADMIN_TOTP_FILE_ENV] || join(env.XDG_STATE_HOME || join(homedir(), '.local/state'), 'mnd-store-dev-seed/dev-platform-admin.totp');

/** Reads the admin's base32 TOTP secret. Errors name the file, never its contents. */
export function adminTotpSecret(env = process.env) {
  const file = adminTotpFile(env);
  let secret;
  try {
    secret = readFileSync(file, 'utf8').trim();
  } catch {
    throw new Error(`The platform admin's TOTP secret is not readable at ${file}. Enroll it with backend E01-T17's flow, or set ${ADMIN_TOTP_FILE_ENV}.`);
  }
  if (!/^[A-Z2-7]+=*$/.test(secret)) throw new Error(`${file} does not hold a base32 TOTP secret.`);
  return secret;
}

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
  if (status === 200) {
    // Step 6: the setup project signs the platform admin in with TOTP. Throws with the file's path only.
    adminTotpSecret(env);
    return { seeded: true };
  }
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
