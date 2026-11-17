# TASK-004: Implement authentication lifecycle

- **Status:** Active (started 2026-11-17). Contract discovery done; D1–D2 decided; implementation in progress.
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
