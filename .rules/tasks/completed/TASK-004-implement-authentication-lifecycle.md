# TASK-004: Implement authentication lifecycle

- **Status:** Completed 2026-11-17. All acceptance criteria are met and tested. The live IdP/backend check is blocked externally and carried over to [TASK-015](../backlog/TASK-015-verify-end-to-end-readiness.md) (user-approved).
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** [Identity and routing](../../specs/identity-and-routing.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md)

## Scope

Implement login, MFA, refresh/session expiry, logout, and invite-completion state using the verified backend contracts. Keep access tokens in memory if confirmed; use only the backend-supported secure refresh mechanism.

## Acceptance criteria

- Anonymous, MFA-pending, authenticated, expired, logged-out, and invite-pending transitions are covered by focused tests.
- Refresh and logout failures are surfaced safely without redirect loops or stale authenticated UI.
- No credentials or access tokens are persisted to browser storage unless an approved security decision explicitly requires it.

## Carried over from TASK-003

- **Token hook-up:** in `src/app/providers/AppProviders.jsx`, replace the placeholder `getAccessToken: () => null` with the in-memory token source. Wire `onUnauthorized` (a plain callback, not a hook) to the session-expiry flow, without redirect loops.
- **Step-up:** handle `ApiRequestError.isStepUpRequired` (403 `STEP_UP_REQUIRED`, ADR-029) with the verification flow and the `X-Step-Up-Token` header.
- **Backend dependency:** whether a refresh mechanism exists, and the CORS/credentials setup, are pending in `.rules/backend-api/input/ADMIN-REQ-2026-11-17-admin-origin-cors.md`.

## Contract discovery (2026-11-17)

Read from backend source at `mnd-store-api` `8b3ece5` (`modules/iam/api`, `dto`, `service`, `security`). This replaces the TASK-001 finding that `/auth/mfa` was unimplemented and that the backend issues no token of its own.

**Prerequisite.** `POST /auth/login` takes an **OIDC ID token from an external IdP**. The backend verifies it against `IAM_OIDC_ISSUER_URI` and `IAM_OIDC_AUDIENCE` (env-configured, IdP not named anywhere). The admin app must obtain that ID token itself.

**Login** `POST /auth/login` `{ idToken, deviceToken?, deviceLabel? }` → `LoginResponse.state`:

| State | Returned | Next step |
| --- | --- | --- |
| `MFA_PENDING` | `challengeToken` | `POST /auth/mfa` with `Authorization: Bearer <challengeToken>`, body `{ code }` (6 digits) or `{ recoveryCode }` → `{ accessToken, expiresAt }`. TOTP also satisfies the device check. |
| `DEVICE_VERIFICATION_PENDING` | `challengeToken` | `POST /auth/device-verification` (Bearer challenge) → `{ challengeId, maskedPhone, expiresAt }`; then `/completion` `{ challengeId, code, deviceLabel? }` → `{ accessToken, expiresAt, deviceId, deviceToken }` |
| `AUTHENTICATED` (trusted device, verified phone) | `sessionToken`, `sessionExpiresAt` | Use `sessionToken` as Bearer |
| `AUTHENTICATED` + `phoneVerificationRequired: true` | `deviceToken` (new devices only), no session token | The raw OIDC ID token is the Bearer until the phone is verified |

**Session.** IAM session token TTL defaults to **15 min** (`IAM_SESSION_TTL=PT15M`). There is **no refresh endpoint and no logout/revocation endpoint**. Sessions are stateless, so logout is client-side discard. After expiry, the only way back is a new `/auth/login` with a fresh ID token. Once an identity has MFA or a verified phone, the raw OIDC token is rejected with 403.

**Device token.** Returned once. Without it, every login on a phone-verified account triggers a new-device OTP. Keeping it across reloads means persisting it in the browser (see D2).

**Invite.** `POST /invites/accept` `{ token }` with a Bearer that carries a verified-email claim. Responds `{ userId, activeRoleIds }`.

**Step-up.** `POST /auth/step-up` `{ action, targetRef }` → `{ challengeId, maskedPhone, expiresAt }`; `/auth/step-up/completion` `{ challengeId, code }` or `/auth/step-up/totp` `{ action, targetRef, code }` → `{ stepUpToken, … }`, sent as `X-Step-Up-Token`. Single-use, 5 min. Actions: `ACCOUNT_PHONE_CHANGE`, `STORE_SETTINGS_CHANGE`, `PAYMENT_METHOD_CHANGE`, `PLATFORM_ROLE_CHANGE`.

**CORS.** No CORS configuration exists in backend source, so the admin app must be served same-origin (Vite proxy in dev, reverse proxy in prod). `ADMIN-REQ-2026-11-17-admin-origin-cors.md` is still open.

## Decisions (2026-11-17, user-approved)

- **D1: ID token source.** Generic OIDC Authorization Code + PKCE through `oidc-client-ts`, configured by `VITE_OIDC_ISSUER` and `VITE_OIDC_CLIENT_ID` (public values; the client ID must equal the backend `IAM_OIDC_AUDIENCE`). A clearly marked dev-only ID-token adapter lets the app run without a real IdP. The specific IdP is still unnamed.
- **D2: Device-token persistence (approved security decision).** Only `deviceToken` is persisted, in `localStorage`. Session, challenge, OIDC and step-up tokens stay in memory. Accepted risk: an XSS on the admin origin could read it. Mitigation: it only skips the new-device OTP (MFA still applies) and can be revoked via `DELETE /auth/devices/{deviceId}`. All storage access is wrapped in try/catch, and a storage failure falls back to OTP.

## Approach

- Session state machine in `features/iam`: `anonymous → (mfa-pending | device-pending) → authenticated → expired | logged-out`, plus `invite-pending` and the `phoneVerificationRequired` flag.
- Session token in memory only. `AppProviders` `getAccessToken` reads it; `onUnauthorized` moves to `expired` once (no loop).
- Expiry and reload: re-run IdP sign-in (silent where the IdP allows) → `/auth/login` again. This is the only "refresh" the backend supports.
- Step-up: a shared verification dialog triggered by `ApiRequestError.isStepUpRequired`.
- Out of scope here: the account phone-verification screen (surface the flag only) and routing (TASK-005). Until the router lands, auth screens render from session state.

## Implementation (2026-11-17)

- **`features/iam`**
  - `api/auth-api.js`: endpoint functions for login, MFA, device verification, invite acceptance and step-up.
  - `api/id-token-sources.js`: three ID-token sources.
    - OIDC: the user is held in `InMemoryWebStorage`; the PKCE state sits in `sessionStorage` only during the redirect.
    - Dev-only paste form.
    - "Unavailable", for production builds without OIDC config.
  - `utils/session-store.js`: a plain-JS state machine (`anonymous`, `signing-in`, `mfa-pending`, `device-pending`, `invite-pending`, `authenticated`, `expired`, `logged-out`). It schedules expiry at `expiresAt`. It only expires on a 401 that carried the *current* token, so a late 401 cannot end a newer session.
  - `utils/device-token-store.js`: the D2 storage, with every access guarded.
  - `utils/auth-errors.js`: copy for each sign-in step. In sign-in steps a 401 means a rejected code or identity, not an expired session.
  - Screens: `pages/` (sign-in, MFA with recovery code, device verification, invite) and `components/AuthGate.jsx` (renders by session status until TASK-005 adds routes), plus `SessionMenu` (sign out, plus a "Phone not verified" badge).
  - Step-up: `StepUpProvider` and a native `<dialog>` with phone or TOTP, plus `useStepUp().withStepUp(run, scope)`.
- **`common`**
  - The HTTP client lets an explicit `Authorization` header win (for challenge tokens), still guarded against `sk_`.
  - `onUnauthorized(error, { accessToken })`.
  - `readOidcConfig()`, plus `.env.example` entries.
- **`app`**: `createAppServices()` wires the session, HTTP client and query client together. The query cache is cleared whenever a session ends. The callback (`/auth/callback`) and the invite link are handled on load.
- **Styles**: a `.dialog` component and a `--color-backdrop` token, added to both `src/styles/` and `.rules/design/output/scss/` (kept identical).
- **Dependency**: `oidc-client-ts` 3.5.0, pinned exactly.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems.
- **`npm test`:** 10 files, 110 tests passed.
  - `session-store.test.js` (24): every transition in the acceptance criteria, plus device-pending, StrictMode idempotency, a failed IdP callback, unknown identity, the unverified-phone raw-token path, and a 401 for the current vs. an old token.
  - `App.auth.test.jsx` (8): real providers and screens with a stubbed backend. Covers MFA (wrong code, then right code) → app → sign out; device verification; a 401 that expires once and leaves no stale data (the cache was cleared and 4xx is not retried); the invite flow; the unverified-phone badge; step-up via TOTP (retried once with `X-Step-Up-Token`), a wrong phone code, and cancel.
  - Device-token storage failure modes; the OIDC source's storage settings; ID-token source selection; the client's explicit-auth precedence.
- **Mutation checks:** I broke three safeguards one at a time (the current-token check on 401, the cache clear when a session ends, explicit-auth precedence). Each made exactly its intended test fail, and each file was restored.
- **`npm run build`:** passes, with no Sass warnings. `npm run design:build` also passes.
- **Browser:** headless Chrome at 390 px width, Vite dev server, stub backend behind the real `/api` proxy.
  - Unknown identity shows the not-registered message.
  - MFA: the wrong code is rejected, the right one signs in, and storage stays empty.
  - Sign out works.
  - Device flow: only `mnd-admin.iam.device-token` is left in `localStorage`.
  - A reload returns to sign-in.
  - Console: only the favicon 404 and the two 401s triggered on purpose.

## Limitations and follow-ups

- **No live verification yet.**
  - The IdP is unnamed, so the real OIDC redirect has never run.
  - The local backend at `https://localhost` (Docker `java-store-*`) answers `/health` but returns **500 `INTERNAL_ERROR`** for `POST /auth/login` with an invalid token and for `POST /auth/mfa` with a bogus bearer. Source says both should be 401, so IAM/OIDC is probably not configured there.
  - The contract was read from backend source at `8b3ece5` and exercised only against stubs.
- **A reload signs the user out** (D2: session tokens stay in memory, and there is no refresh). With a live IdP session, "Continue to sign in" usually completes without a password prompt. Silent iframe renew was not added.
- **Logout is local.** It does not end the IdP session (no `end_session` redirect), so the next sign-in may go through without a prompt. Add an IdP sign-out once the IdP is known, if required.
- **Invites need an existing identity.** `POST /auth/login` returns 401 for an identity the backend doesn't know, and IAM has no self-provisioning, so a brand-new invitee cannot sign in to accept. **Blocker filed:** `.rules/backend-api/input/ADMIN-REQ-2026-11-17-invitee-identity-provisioning.md` (pending).
- **Phone verification** is only flagged (a badge). The account phone-verification screen (`/auth/verification`, `PhoneVerificationController`) is not built.
- **No step-up consumer exists yet.** ADR-029 says storeconfig writes need step-up once a human-session write path exists; the hook is ready for it.
- **CORS:** same-origin only. `ADMIN-REQ-2026-11-17-admin-origin-cors.md` is still open.

