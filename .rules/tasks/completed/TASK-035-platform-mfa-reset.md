# TASK-035: Platform MFA reset action (administrative fallback)

- **Status:** Moved to mnd-system-webapp by user decision 2026-12-03 (ADR-002 B); not built here. Not started; no code written; no longer blocked here (kept for provenance: the contract notes below are the input for the mnd-system-webapp task).
- **Priority:** P3
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Depends on:** the live gateway route (decision 25); TASK-020 (completed)
- **Sources read (2026-12-03, mnd-iam-api `/mnd-iam-api`, read-only):** `MfaResetController`, `MfaResetContract`, `MfaResetStepController`, `StepUpController`, `StepUpBodies`, `StepUpAction`, `.rules/tasks/completed/E04-T06-mfa-reset.md`.

## User decision 2026-12-03 (Q18)
MFA reset is **self-service by verified phone OTP** (IAM's own sign-in pages, `/mfa/reset`; no admin UI and no API route) plus an **administrative fallback** for platform support staff holding the audited permission `platform.iam.mfa.reset`. A reset revokes all tokens, ends every session and revokes trusted devices of the identity. This task covers only the administrative fallback.

## Backend contract (mnd-iam-api, built)
- `POST /system/iam/identities/{identityId}/mfa-reset`, answers `204`. Person token only. Header `X-Step-Up-Token: <proof>` (optional in the signature, required in effect).
- Rules (`MfaResetContract.adminReset`): actor must hold `platform.iam.mfa.reset` effectively (`403`); actor must differ from the target (`409`, "use self-service"); the proof must be a `PLATFORM_ROLE_CHANGE` proof bound to target `mfa-reset:<targetIdentityId>` (`403 STEP_UP_REQUIRED`); the proof is consumed only when the target has an enabled factor (`409` otherwise). The reset never enables or replaces a factor: the person enrolls again.
- Step-up proof (`StepUpController`, person token): `POST /auth/step-up` body `{action:"PLATFORM_ROLE_CHANGE", targetRef:"mfa-reset:<id>"}` answers `{challengeId, maskedPhone, expiresAt}` (code sent to the actor's verified phone); `POST /auth/step-up/completion` body `{challengeId, code}` answers `{stepUpToken, action, targetRef, method, expiresAt}`; or `POST /auth/step-up/totp` body `{action, targetRef, code}`. Responses are wrapped in the standard `ApiResponse` envelope.

## How the admin app reaches mnd-iam-api: DECIDED (decision 25)
**Decided: user decision 2026-12-03 (decision 25), Option A.** After the IAM cutover (store E20-T02) the gateway routes `/api/system/iam/**` to mnd-iam-api; the app keeps one base URL (`/api`) and one token audience. B (direct client + CORS) and C (store-api proxy) are rejected. This task stays blocked until that gateway route is live; it calls `/api/system/iam/...` with the existing client (no second base URL, no new audience).

History (the options as first written):
Source check (2026-12-03): the app has exactly one API base, `VITE_API_BASE_URL` (default same-origin `/api`, the store-api gateway; `src/common/config/env.js`), and an OIDC issuer plus client id used only to sign in (`readOidcConfig`). No IAM API base URL, no second token audience and no BFF path exist. mnd-iam-api serves `/system/**` and `/auth/**` on its bearer chain and sets CORS only for token, revoke, JWKS, UserInfo and discovery (`IAM_CORS_ALLOWED_ORIGINS`, `E07-T04_CLIENT_ONBOARDING.md`). Store-api's cutover (ADR-076, Epic 20, IAM E07-T01/T04) switches the issuer and token validation, not the API the admin app calls. So there is no path today and none is invented here.
Options: (A) direct: a new `VITE_IAM_API_BASE_URL`, CORS for `/system/iam/**` and `/auth/step-up/**` in IAM, and the admin app's client id accepted as audience on those routes; (B) through store-api: a thin store-api proxy that forwards the person token (store-api owns the audience and the gateway); (C) after the cutover only: the gateway routes `/api/system/iam/**` to mnd-iam-api, the app code stays same-origin. **Recommendation: C** (same origin, no CORS, no second base URL; the screens wait for the cutover E07-T03 / store E20-T02), with A as the fallback if the gateway cannot route by path. Both A and C need a user decision on the route prefix.

## Scope when unblocked (provisional)
A "Reset MFA" action on a platform user row (needs the user lookup; see TASK-032 open question): confirm dialog naming the target, step-up prompt (phone code or TOTP; code field never stored beyond the submit), `POST` with the proof, success message that the person is signed out everywhere and enrolls again, mapped errors (`403 STEP_UP_REQUIRED` re-opens the prompt; `409` shows the matching reason). The action is shown only with permission `platform.iam.mfa.reset` (empty without MFA, RULES §8). Stubbed e2e spec with exact role names.

## Acceptance criteria
- The gateway route is live (decision 25); the action calls `/api/system/iam/...`.
- The action works against a stubbed IAM contract and passes the gates; live checks SKIPPED: host-only.
