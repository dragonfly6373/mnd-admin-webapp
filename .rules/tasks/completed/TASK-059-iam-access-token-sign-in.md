# TASK-059: Admin sign-in on the IAM access token (cutover Q3b)

- **Status:** Completed (autopilot run 30, 2026-12-04; brief approved under autopilot). Playwright run and the real cutover are host-only.
- **Priority:** P1
- **Depends on:** TASK-004 (session), TASK-032 (the `VITE_IAM_ROUTES_LIVE` switch); `.rules/input/ADMIN-DECISION-2026-12-04-cutover-signin-warehouse.md` (Q2, Q3b); IAM checklist `E07-CUTOVER_REHEARSAL_CHECKLIST.md` §10.1, §5.4, §12.1.

## Brief (approved under autopilot)
After the IAM switch the admin app signs in with Authorization Code + PKCE (client `admin-web`) at the IAM issuer and uses the IAM ACCESS token as the bearer for store-api and the IAM routes. `POST /auth/login` (ID token, one audience) is not on the IAM path. Behind the existing cutover switch; switch OFF is unchanged. Tokens in memory only. The admin client does not self-register (Q2): nothing to build for that.

## Which switch, and why
`VITE_IAM_ROUTES_LIVE` is reused (no new variable). Checklist 10.1 names exactly `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID=admin-web`, `VITE_OIDC_SCOPE` and `VITE_IAM_ROUTES_LIVE=true` for the admin app, so a second switch would be a step the operator is not told about. The flag already means "the IAM cutover is done for this build" (gateway routes to IAM, TASK-032), and the access-token sign-in is the same cutover. Rule: `readOidcConfig().iamAccessToken = iamRoutesLive() && issuer && clientId`. Switch ON without an issuer (dev build only) keeps the dev "paste an ID token" form, which still posts `/auth/login`; a production build without an issuer says sign-in is not configured, as before.

## Built
- `env.js`: `iamAccessToken` in the OIDC config.
- `id-token-sources.js`: `createIamAccessTokenSource` (same `UserManager`: code + PKCE, user store in memory, state in sessionStorage only for the round trip). `completeSignIn` returns `{ accessToken, expiresAt, state }` and removes the user from the library. `createIdTokenSource` picks it when `iamAccessToken` is on.
- `session-store.js`: a callback that yields an access token establishes the session directly (`authIdentityId` = the token's `sub`, expiry from the library or the `exp` claim, timer as before). No `POST /auth/login`, no MFA or device steps (IAM runs them in its own flow). `jwtClaim` added; the token is never in the snapshot, URL, storage or logs.
- `/iam/me`: unchanged. Checklist 5.4: `/api/iam/me` stays on store-api and accepts the IAM access token (Q3b: `aud` includes `store-api`). Platform routes under `/api/system/iam/**` use the same client and bearer. A 403 `STEP_UP_REQUIRED` from IAM still opens the step-up dialog (TASK-032).
- `Dockerfile`: `ARG VITE_IAM_ROUTES_LIVE` was missing, so the operator could not set the switch in the image build that checklist 10.1 asks for; added.
- Playwright: `playwright.config.js` starts a second dev server (port 5198) with the issuer, `admin-web` and the switch ON; projects `iam-desktop` / `iam-mobile` run only `e2e/iam-signin.spec.js` (issuer stubbed in the browser), the other projects ignore it.

## ASSUMPTIONS (need user confirmation)
- confirmed by user decision 2026-12-05 (batch), revisit after the rehearsal: no refresh token and no silent renewal: when the IAM access token ends the session expires and the person signs in again (the system app's rotating refresh token, checklist 10.2 D1, is not asked for the admin app in 10.1). `id-token-sources.js` `createIamAccessTokenSource`.
- Sign-out was local only; built behind the switch in run 31 (user decision 2026-12-05 batch, item 12). Original note: local only (clears memory); it does not revoke at IAM or call `<ISSUER>/connect/logout` (checklist D6 lists that for the system app). `session-store.js` `logout`.
- confirmed by user decision 2026-12-05 (batch): the scope is the existing `VITE_OIDC_SCOPE` (default `openid email profile`), as checklist 10.1 says; no extra audience parameter is sent.

- Switch ON with no issuer in a dev build stays allowed (dev paste form): confirmed by user decision 2026-12-05 (batch).

## Host gate (run 30, orchestrator)
Merged at `77b1e67`. The host gate failed once on the `iam-signin` SPEC: the stubbed issuer returned no `id_token`, and oidc-client-ts refuses a token response without one when the `openid` scope is requested ("Sign-in could not be completed"). Orchestrator fix `77b1e67` adds an `id_token` to the stub. Then GREEN: lint, vitest 653/653, build, Playwright 6/6, `auth.spec.js` 10/10 (`logs/host-gate-admin-scoped-77b1e67.log`).

## Verified (run 30)
`npm run lint` clean; `npm run build` passes. vitest (`src/common/config`, `src/features/iam`, 7 files, 66 tests) pass: session store IAM path (no `/auth/login` call, bearer is the access token, expiry timer, logout), source selection and exchange, config flag. Switch OFF: the existing session-store and source tests pass unchanged, and `e2e/auth.spec.js` (dev form, `POST /auth/login`) is untouched. `npx playwright test --list e2e/iam-signin.spec.js`: 2 tests (iam-desktop, iam-mobile); Playwright run: SKIPPED: host-only (browsers). Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## README (task C)
The README now lists the operator's settings for checklist 10.1 (`VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID=admin-web`, `VITE_OIDC_SCOPE`, `VITE_IAM_ROUTES_LIVE`), the gateway prerequisites, the redirect URI, the expected result and the rollback.

## Run 31: sign-out on the IAM path (user decision 2026-12-05 batch item 12)
Built behind the same switch (`VITE_IAM_ROUTES_LIVE` + issuer). `createIamAccessTokenSource.signOut({ accessToken, idTokenHint })`: removes the library user, revokes the access token (`/oauth2/revoke` from discovery, fallback `<issuer>/oauth2/revoke`; form body `client_id`, `token`, `token_type_hint=access_token`; 5 s timeout; any failure swallowed), then navigates to the end-session endpoint (`/connect/logout`) with `id_token_hint` and `post_logout_redirect_uri` = origin + `/`. `completeSignIn` now also returns `idTokenHint`; the session store keeps it in memory only (cleared with the session, never in the snapshot) and `logout()` signs out locally FIRST, then calls the source with `{ accessToken, idTokenHint }` (only when `flow === 'iam-access-token'`; otherwise `signOut(undefined)`, local as before). The session is also ended locally if the source throws.
Verified: eslint clean; vitest `src/features/iam`, `src/common/config`, `tests/architecture`, `App.auth` 101/101 (new: revoke then end-session with the right parameters, revoke failure (network and 500) still redirects, discovery fallback, no revoke without a token, switch OFF local only, store passes tokens after local sign-out, source failure still signs out). `e2e/iam-signin.spec.js`: stub answers `/oauth2/revoke` and `/connect/logout`; sign-out checks for revoke 200 and 500 (`--list` 6 tests across iam-desktop/iam-mobile); Playwright run: SKIPPED: host-only. Full suite: not run (scoped per testing plan). README checklist 10.1 section updated.
Operator note: the post-logout URI (admin origin + `/`) must be registered for `admin-web` in IAM.

## Host gate (run 31, orchestrator) and rehearsal evidence (run 32)
Run 31 MERGED (orchestrator spec fix `4dfdd5e`: the sign-out spec waited for end-session too early). Gate GREEN: lint, vitest 655/655, build, Playwright 10/10 (one axe color-contrast flake passed on retry).

**Checklist 10.1 sign-in evidence (user, IAM cutover rehearsal on mnd-dev, 2026-12-05, section 8 applied):** the user signed in to the admin app through IAM (Google + TOTP, client `admin-web`) and opened Platform roles; `GET /api/system/iam/platform-roles` and `GET /api/system/iam/platform-permissions` answered 200. STILL TO DO by the user: the step-up role-grant check (grant or remove a permission on a role through IAM).

## Envelope codes (run 32)
Store E20-T10 is ON on mnd-dev: 401 and 403 envelopes carry `UNAUTHORIZED` / `FORBIDDEN` instead of `VALIDATION_ERROR`. Checked: the app maps by HTTP status (`kindForStatus`); `ApiErrorCode` already lists both codes; the only code read in the app is `VALIDATION_ERROR` for field parsing, which applies to kind `validation` (400) only; `STEP_UP_REQUIRED` is unchanged. Test added in `src/common/api/http-client.test.js` (401 and 403 with the new codes give the same kinds and callbacks). No code change was needed. The old `VALIDATION_ERROR` for 401/403 may be dropped after the cutover (nothing in the app depends on it).
