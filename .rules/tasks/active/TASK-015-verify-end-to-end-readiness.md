# TASK-015: Verify end-to-end readiness

- **Status:** Active (partial slice, started 2026-11-23). Non-live slice done 2026-11-24 (see "Stubbed verification"). Stubbed browser evidence covers every delivered journey (2026-11-24). Backend ADR-055 is answered (2026-11-24) and now **built**: E01-T16 (`6c348b9`, approved `a57276a`), E02-T29 (`df58c87`, approved `0fcb379`) and E01-T17 (`eb58751`, approved `d03e7fa`), all on 2026-11-26. **Build step 1 is done (2026-11-26, see "Build step 1")**: the realm's test users, `idTokenFor`, the preflight's owner-login step and the first live spec, `auth.live.spec.js` (real Keycloak redirect → `/auth/callback` → rejected identity), which passed against `./run.sh dev-stack`. **Build steps 2–3 are done (2026-11-26, see "Build steps 2–3")**: `mailpitCode`, `totp`, `signInLive`, a `setup` project that stores each role's browser state, and live specs for auth, identity, store settings, catalog, customers and orders. The full live run passed (17 tests). **Sales-channel writes ran live 2026-11-27** (see "Sales-channel writes (2026-11-27)"). **Its rerun passed 2026-12-01** (backend `17732ca`, see "Rerun (2026-12-01)"). **The full suite passed on the regenerated secrets 2026-12-01** (23 tests; the platform admin's TOTP was re-enrolled; sales-channel writes left out for the owner's code budget; see "Full rerun (2026-12-01)"). Next action: orders, payments and moderation wait on an order in the seed (backend E01-T17 deferred criterion: E07-T04/E07-T22) and, for reviews, a delivered order (E09-T06, E09-T08 now approved).
- **Run 23 status (2026-12-04, store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`):** built; remaining: live suite host-only. The stubbed Playwright suite covers every delivered screen (host full run 160/160 at `50920f7`); new screens since (returns shipments, contact phones, stall self-delivery fee) add stubbed specs. The live specs need the host dev stack and secrets (SKIPPED: host-only (live suite)); orders, payments and moderation live checks still wait for a seeded order (store E01-T17 deferred criterion).
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** All specifications under [`../../specs/`](../../specs/)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md), [TASK-008](../completed/TASK-008-implement-pricing-and-promotions.md), [TASK-009](../completed/TASK-009-implement-store-configuration.md), [TASK-010](../completed/TASK-010-implement-customer-management.md), [TASK-011](./TASK-011-implement-order-and-fulfillment.md), [TASK-012](../completed/TASK-012-implement-payment-operations.md), [TASK-013](./TASK-013-implement-system-operations.md), [TASK-014](../completed/TASK-014-integrate-cross-domain-recovery.md)

## Partial slice (2026-11-23)

Started early as a partial slice, at the user's request. **Dependencies are incomplete:** TASK-008 (staff pricing routes, now backend E04-T13 and E05-T11 per ADR-052; E04-T13 approved 2026-11-26, so slice 1 can start; E05-T11 not built), TASK-011 (writes and fulfillment wait for backend E08-T04 and E09-T06), TASK-013 (waits for E13) and TASK-014 are not done. Rechecked against `mnd-store-api` 543adcf (commit 2483da5). This slice covers only completed work: live-backend checks of the delivered scope (authentication and `GET /iam/me`, store configuration, catalog, customers, read-only orders, payments, moderation). The full task stays open until the dependencies are done.

### Live-run readiness (checked 2026-11-23, backend 543adcf)

**Result: no live run is possible yet.** Blocked on the backend and the IdP. No checks below have been run live.

- **How the backend starts.** `./run.sh dev` runs `mvn spring-boot:run` with the `dev` profile on port 8081 (the admin dev server proxies `/api` there, so CORS is not needed in dev). `STORE_CORS_ALLOWED_ORIGINS` (`store.http.cors.allowed-origins`) is empty by default, which means no cross-origin access; it is needed only when the app is served from another origin. Nothing was listening on 8081.
- **Docker stack is stale.** The running Compose stack (`java-store-postgres` on 5433, `java-store-redis`, `java-store-tomcat`, `java-store-httpd` on 443/8088) uses a Tomcat image built 2026-10-20, before the IAM work. It has no `IAM_*` or `STORE_CORS_*` variables. `https://localhost/health/readiness` and `POST https://localhost/auth/login` both return 500 `INTERNAL_ERROR`; the Tomcat log shows `NoResourceFoundException: No static resource auth/login`, so the route does not exist in that build.
- **No IdP is configured.** `IAM_OIDC_ISSUER_URI` and `IAM_OIDC_AUDIENCE` are empty by default, and no local IdP (for example Keycloak) exists in either Compose file. The backend spec allows "a single generic OIDC issuer configured per deployment", but none has been chosen. The only issuer used so far is `https://accounts.google.com` with a dummy audience, in the backend's E01-T12 Cloud Run logging check. With no issuer, current code answers `/auth/login` with 503 `INTERNAL_ERROR` "OIDC login is not configured" (`IamAuthenticationService.verifiedJwt`).
- **Also needed for a live run:** a staff identity granted `STORE_OWNER` through `IAM_RBAC_BOOTSTRAP_STORE_OWNERS` (and a second account for a manager) once it has signed in, a migrated database (the Tomcat stack runs with `SPRING_FLYWAY_ENABLED=false`), and phone/TOTP delivery for step-up (`IAM_ZALO_ZNS_DEVELOPMENT_MODE` or SMTP).
- ~~**`.rules/local.env` is not gitignored**~~ Fixed 2026-11-24: `.gitignore` now has a `.rules/local.env` rule (`git check-ignore -v` matches it).
- **Decision (user, 2026-11-23):** do not set up an IdP on the admin side. Filed `.rules/backend-api/input/ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md`, which asks for a local OIDC issuer with test users, a non-browser way to get ID tokens, backend wiring, a current stack with migrations and seed data, and documented CORS values. **Answered 2026-11-24 by backend ADR-055** (see "ADR-055 answer").
- ~~**Not started:** the live-backend Playwright project. Its design depends on how the IdP is provided (real redirect, or a pasted ID token in a dev build).~~ Designed 2026-11-24 against ADR-055 (see "Live-backend Playwright project (design)"). Not built or run.

### ADR-055 answer (recorded 2026-11-24, backend `4f53720`)

Source: [`.rules/backend-api/adr/055-local-oidc-idp-dev-stack.md`](../../backend-api/adr/055-local-oidc-idp-dev-stack.md) (APPROVED 2026-11-24, not implemented), plus the [plan](../../backend-api/plans/local-dev-stack-plan.md) and the briefs [E01-T16](../../backend-api/tasks/backlog/E01-T16-local-oidc-idp-dev-stack.md), [E02-T29](../../backend-api/tasks/backlog/E02-T29-local-otp-mail-sink.md) and [E01-T17](../../backend-api/tasks/backlog/E01-T17-dev-seed-data.md). The request file is gone from `input/`; it can be read with `git show 6ebe104:.rules/input/ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md` in `mnd-store-api`. The production provider policy and every API contract are unchanged.

| Topic | Decision | ADR-055 |
| --- | --- | --- |
| IdP | Keycloak, pinned image, Compose service `keycloak` under the profile `dev-idp`, `start-dev`, host port **8180**. Imports the realm `mnd-store` from `docker/keycloak/realm-mnd-store.json` at startup and keeps no state that matters. Local and test use only. | D1 |
| Issuer and audience | Issuer `http://localhost:8180/realms/mnd-store`, audience and client ID `mnd-admin-webapp`. The backend reads them as `IAM_OIDC_ISSUER_URI` and `IAM_OIDC_AUDIENCE`, and the admin app as `VITE_OIDC_ISSUER` and `VITE_OIDC_CLIENT_ID`. The backend must run **on the host** (`./run.sh dev-stack`), so that the browser and the backend both see `iss` with host `localhost:8180`. | D2, D4, §4 |
| Admin client | One public client `mnd-admin-webapp`: authorization code flow, PKCE `S256` required. Redirect URIs `http://localhost:5173/auth/callback` and `http://localhost:5199/auth/callback`, with those two web origins. This matches `readOidcConfig` (`<origin>/auth/callback`) and the Playwright port 5199. | D2 |
| ID tokens without a browser | **Direct access grants on the same client** (resource-owner password grant), in the local realm only. The backend accepts one audience and checks `azp`, so a second "test" client would be refused. Tokens come from the realm's standard token endpoint, `http://localhost:8180/realms/mnd-store/protocol/openid-connect/token`, with `grant_type=password`, `client_id=mnd-admin-webapp`, `scope=openid`, a username and a password. The response's `id_token` has `aud = azp = mnd-admin-webapp`. The endpoint path is standard Keycloak; E01-T16 confirms it. | D2 |
| Test users | Four users with fixed Keycloak IDs (stable `sub`) and `example.test` emails: **store owner**, **store manager**, **platform admin**, and **invitee**. The seed gives the first three IAM identities, each with a verified account phone in a reserved test range. The invitee has **no IAM identity**, so it follows the ADR-039 invite flow (its token gets `401 unknownIdentity` until the invite is accepted). No password is in either repository: all four users share `DEV_IDP_TEST_USER_PASSWORD`, set in the environment. The usernames, emails, IDs and phones are not published yet (E01-T16 and E01-T17 fix them). | D3, D8 |
| Roles | The owner's role comes from `IAM_RBAC_BOOTSTRAP_STORE_OWNERS` (which also creates the store's default roles) and the admin's from `IAM_RBAC_BOOTSTRAP_PLATFORM_ADMINS`. Both are set by `dev-stack` from the seeded IDs. The admin's platform role takes effect only after the admin enrolls TOTP through the API (`POST /auth/mfa/enrollment` and `/confirmation`). TOTP cannot be seeded. The manager's role is assigned through the IAM role API or a second seed step; E01-T17 records which. | D8 |
| Phone OTP codes | A dev-only `PhoneOtpDelivery` (E02-T29) emails each code to `<E.164 digits>@otp.localhost` through Mailpit (Compose `mailpit`, profile `dev-idp`, SMTP 1025, UI and HTTP API on **8025**). The code is in the body only. Automated checks read it through Mailpit's HTTP API. Requires `IAM_OTP_LOCAL_SINK_ENABLED=true` and the `dev` profile. Codes are never logged. A "magic" code was rejected. Email verification codes go to Mailpit as well. | D6, D10 |
| Database and seed | `./run.sh dev-stack` creates and migrates `mnd_store_dev` (never `medusa-store` or `mnd-store`). `./run.sh dev-seed` applies an idempotent SQL seed. It refuses databases not named `*_dev` and a different Flyway version. The seed holds one store, a sales channel, a VND region (zero tax), a stock location, products with variants and prices, inventory levels, a publishable key and customers. A script creates **orders through the real API** (cart, checkout, `cod`, completion). **Reviews are not seeded:** no route delivers an order yet (E09-T06, E09-T08). | D4, D7–D9 |
| CORS | None with the admin Vite proxy (`/api` → `http://localhost:8081`, ADR-040 D5). Without the proxy: `STORE_CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5199`, which `dev-stack` sets. | D9 |
| Compose Tomcat | Not meant to track `main`. It is a deployment-shaped smoke stack and stays stale on the old `medusa-store` database. Live checks do not use it. | D5 |
| Self-registration | `IAM_SELF_REGISTRATION_ENABLED` stays `false`, so an unknown `sub` is refused instead of registered as a buyer. | D4 |

**What is still unbuilt (backend, 2026-11-24 at `64e0458`).** Nothing in ADR-055 exists yet: no `keycloak` or `mailpit` services, no realm file, no `./run.sh dev-stack` or `dev-seed`, no OTP sink, and no seed or order script. All three tasks are in `backlog/` and none is activated. The order is E01-T16 first. E02-T29 can be built beside it. E01-T17 comes after E01-T16. Until E01-T17, the test users' usernames, `sub` values, store ID and phones are not known, and the owner's token gets `401 unknownIdentity` (E01-T16's own exit check). ADR-055 keeps reviews out of the seed, so the live moderation check can show only an empty list.

### Live-backend Playwright project (design, 2026-11-24; skeleton built 2026-11-25; build step 1 done 2026-11-26)

Built against ADR-055. Only the skeleton below exists in the repository (see "Skeleton built"). Each other item is built only when the backend piece it needs is done (see "Build order").

#### Skeleton built (2026-11-25, user choice: option A)

E01-T16 is not built, so only the parts that need no Keycloak were built:
- `playwright.live.config.js`: as designed (`testDir: './e2e/live'`, one `live-desktop` project, `workers: 1`, `fullyParallel: false`, `retries: 0`, Vite on 5199 with the ADR-055 issuer and client ID, `reuseExistingServer: false`). `globalSetup` is `e2e/live/support/preflight.js`.
- `playwright.config.js` (stubbed) has `testIgnore: 'live/**'`. `package.json` has `test:e2e:live`.
- `e2e/live/support/dev-stack.js`: the public constants (issuer, client ID, token endpoint, backend, Mailpit, port, password variable name), `loadLocalEnv()` for the gitignored `.rules/local.env` (shell values win), and `checkDevStack()`. It runs preflight steps 1–4 in order and stops at the first failure: Keycloak discovery and its `issuer`, backend `/health/readiness`, the Mailpit inbox, and whether `DEV_IDP_TEST_USER_PASSWORD` is set. Each message names the missing piece and `./run.sh dev-stack` (E01-T16), and none holds a secret. Step 5 (owner token and `POST /auth/login`) and the test users are left for build step 1, because they need the realm file.
- `tests/live-support/dev-stack.test.js` (Vitest, node environment, stubbed `fetch`): the stop order, the issuer mismatch, the password message, and that no message holds the password.
- Not built: `live.js`, `idTokenFor`, `apiSessionFor`, `signInLive`, `mailpitCode`, `totp` and every `*.live.spec.js`. `.env.example` is unchanged until the realm exists. (`live.js`, `idTokenFor`, the first spec and `.env.example` were built on 2026-11-26; see "Build step 1".)

Evidence (admin on top of `2aee26e`, backend `8970ce5`, nothing listening on 8180, 8081, 8025 or 5199):

| Command | Result |
| --- | --- |
| `npm run test:e2e:live` | Exit 1 before any spec: `Live tests need the local Keycloak realm, but http://localhost:8180/realms/mnd-store/.well-known/openid-configuration gave no answer. Start it in mnd-store-api with ./run.sh dev-stack (backend E01-T16).` The global setup runs even with no spec files |
| Temporary probe files `e2e/live/probe.live.spec.js` and `e2e/live/probe.test.js` (deleted afterwards) | `npx playwright test --list`: 72 tests in 10 files, none under `live/`. `-c playwright.live.config.js --list`: both probes. `npx vitest list`: nothing under `e2e/` |
| `npm run lint` | Pass |
| `npm run build` | Pass: 259 modules |
| `npm test` | Pass: 62 files, 466 tests (5 new in `tests/live-support/`) |
| `npm run test:e2e` | Pass: 72 tests |

#### Build step 1 (2026-11-26, backend E01-T16 approved)

Built:
- `e2e/live/support/dev-stack.js`: `USERS` with the four realm users (`dev-owner`, `dev-manager`, `dev-platform-admin`, `dev-invitee`) and their fixed Keycloak IDs `d0000000-0000-4000-8000-00000000000{1..4}` from `docker/keycloak/realm-mnd-store.json`. `idTokenFor(user, { fetchImpl, env })`: the direct grant on the public client. Its errors name the user and the status, never the password, token or body. Preflight **step 5**: the owner's realm token → `POST /auth/login`. `200` resolves `{ seeded: true }`, `401` resolves `{ seeded: false }` (the seed has not run), `503` stops with "no OIDC issuer configured", and anything else stops.
- `e2e/live/support/preflight.js` puts the result in `LIVE_OWNER_SEEDED` (`SEEDED_ENV`) for the specs. Workers inherit it.
- `e2e/live/support/live.js`: the plain Playwright `test` and `expect`, `checkScreen` (built from `noSidewaysScroll` and `axeViolations` imported from `e2e/support/backend.js`), and `keycloakSignIn(page, user)`. It goes from the app's "Continue to sign in" through Keycloak's form (`Username or email`, `Password`, `Sign In`) to the redirect back.
- `e2e/live/auth.live.spec.js`, first case: the invitee signs in through the real redirect, the browser navigates to `/auth/callback?…code=`, `POST /api/auth/login` answers `401`, and the app shows "This account could not be signed in. It may not be registered for admin access." on the Sign in screen, with no sideways scroll, a screenshot and no axe violations.
- `playwright.live.config.js`: **`trace: 'off'`** (it was `retain-on-failure`). A trace records the values typed into fields, and the Keycloak form gets the test-user password. Screenshots on failure stay on, because the password field renders as dots.
- `.env.example`: the ADR-055 local values (`VITE_OIDC_ISSUER=http://localhost:8180/realms/mnd-store`, `VITE_OIDC_CLIENT_ID=mnd-admin-webapp`), commented out.
- `tests/live-support/dev-stack.test.js`: 5 new cases (10 in all). Step 5's call order and body, seeded and not seeded, `503`, no answer, the direct-grant form fields, a refused password and a missing token without leaking the password, and the four users.

Deviations from the design:
- `idTokenFor` takes `{ fetchImpl, env }` instead of Playwright's `request`, so that the preflight (no Playwright context) and the Vitest tests use the same function. `apiSessionFor` can wrap it later.
- The design expected `401 unknownIdentity` in the response. The backend hides the reason (`Invalid credentials`, E01-T16's own note), so the preflight and the spec read the status only. The reason was confirmed in the backend's audit log (below).

Evidence (admin on top of `1e452bc`; backend `d04875d` at the run, `java-store-keycloak` `keycloak/keycloak:26.8.1`, `java-store-mailpit` `axllent/mailpit:v1.33.1`, the backend on the host from `./run.sh dev-stack`):

| Command | Result |
| --- | --- |
| `npm run test:e2e:live` (user choice: `DEV_IDP_TEST_USER_PASSWORD` passed for this run only, from the running Keycloak container's environment; never printed or written) | Pass: 1 test (2.4 s). Preflight printed "dev stack up, owner identity seeded": the E01-T17 seed had already run in `mnd_store_dev`, so the owner's login was `200` |
| Backend `logs/` for the run's request reference `c101c41c-…` | `auth.login.failed provider=oidc reason=unknownIdentity`: the token passed the decoder, and the identity is unknown |
| Screenshot `live-rejected-identity.png` | Sign in panel with the danger alert and its reference, and the "Continue to sign in" button |
| `grep -F` for the password over the run's output and `test-results/` | 0 files |
| `npm run lint` | Pass |
| `npm test` | Pass: 62 files, 471 tests |
| `npm run build` | Pass: 259 modules |
| `npm run test:e2e` (stubbed) | Pass: 72 tests |

Confirmed open points: Keycloak 26.8.1's login labels are `Username or email`, `Password` and `Sign In`. The browser's code exchange at Keycloak works from `http://localhost:5199` (web origin registered). `.env.example` is done.

#### Build steps 2–3 (2026-11-26, backend E02-T29 and E01-T17 approved, `d03e7fa`)

Read first: the completed briefs [E02-T29](../../backend-api/tasks/completed/E02-T29-local-otp-mail-sink.md) and [E01-T17](../../backend-api/tasks/completed/E01-T17-dev-seed-data.md), `docker/dev-seed/seed.sql`, `bootstrap.env`, `lib.sh` and `api-seed.sh`, and `LocalMailOtpDelivery` (subject `[dev OTP] <purpose> challenge <challengeId>`, body `Your <purpose> code is <6 digits>.`).

**Decisions (user, 2026-11-26):**
- The password is passed for each run only, from the running Keycloak container's environment (`DEV_IDP_TEST_USER_PASSWORD="$(docker exec java-store-keycloak printenv DEV_IDP_TEST_USER_PASSWORD)" npm run test:e2e:live`), never printed or written.
- The platform admin's TOTP secret is read at run time from the file E01-T17 left outside both repositories (`~/.local/state/mnd-store-dev-seed/dev-platform-admin.totp`, mode 600; `LIVE_ADMIN_TOTP_FILE` overrides the path). It is never copied, logged or committed. This settles the "TOTP secret across runs" open point without a fresh database.
- The phone step-up save runs as the **manager**, because the owner's phone had one code left for the day (see "Phone code budget").

Built:
- `e2e/live/support/dev-stack.js`: `USERS` gains `role`, `authIdentityId` and `phone` (E.164 digits `849000000NN`); `STORE` (`dev_store_main`, "MND Dev Store", channel, region, location), `SEED_CATALOG`, `SEED_CUSTOMERS`; `otpAddress(user)`; `mailpitCode(user, challengeId)`: Mailpit `GET /api/v1/search?query=to:<digits>@otp.localhost subject:"challenge <id>"`, then `GET /api/v1/message/{ID}`, polling up to 15 s. `adminTotpFile`, `adminTotpSecret`. Preflight **step 6** (only once the seed has run): the admin's TOTP secret is readable and base32; the message names the file only.
- `e2e/live/support/totp.js`: `base32Decode`, `hotp`, `totp` (SHA-1, 30 s, 6 digits, as backend `MfaService`) with `node:crypto`. `nextTotp` never reuses a step: the backend's replay counter refuses a step at or below the last one accepted, so the last step used is kept in `e2e/live/.state/platformAdmin.totp-counter` (a number) and the helper waits for the next step when needed.
- `e2e/live/support/live.js`: `startSignIn` (fills Keycloak's form only when it is shown; a stored SSO session redirects straight back), `signInLive` (device step through Mailpit, MFA through `nextTotp`, up to the Dashboard; `onScreen` hook for evidence), `stepUpByPhone`, `adminTotp`, `useRole`, `statePath`, `dataOf`; `openNav` is re-exported from the stubbed module.
- `e2e/live/roles.setup.js` and a `setup` project (`live-desktop` depends on it): signs the manager, the admin and the owner in, in that order and in serial mode, and stores each state in `e2e/live/.state/<role>.json` (gitignored, mode 600, folder 700).
- Specs: `auth.live.spec.js` (+3: owner on its trusted device signs in and out, the 15-minute client timer, admin MFA wrong code then a fresh code), `identity.live.spec.js` (3), `store-settings.live.spec.js` (2), `catalog.live.spec.js` (2), `customers.live.spec.js` (2), `orders.live.spec.js` (1).
- `playwright.live.config.js`: `timeout: 120_000`, the two projects. `.gitignore`: `e2e/live/.state/`.
- Unit tests (`tests/live-support/`): RFC 6238 appendix B SHA-1 vectors, base32, the 6-digit form, `nextTotp` waiting and recording; `mailpitCode` query and parsing and its timeout message; step 6.

Deviations from the design:
- **State files are not under `test-results/`**: Playwright empties that folder at the start of every run, so each run would verify a new device and spend a phone code. They live in `e2e/live/.state/` instead.
- **`mailpitCode` takes the challenge ID** the backend returned instead of `{ after }`, and never clears the inbox: the subject names the challenge, so an older code can never be picked.
- **Device verification is checked by the setup project**, not by an auth case starting from an empty state: every new device costs a code. Its screens (`live-<role>-device*.png`) are the evidence. A role with a valid stored state signs in with no code (`AUTHENTICATED`, `check=trustedDevice`).
- **`apiSessionFor` is not built**: no spec needed API-side setup beyond what the browser does.
- **Not built yet:** `invite.live.spec.js` (runs once per database), a recovery-code case (no recovery code is stored), `payments.live.spec.js` (no order exists), `moderation.live.spec.js` (no reviews), and the sales-channel writes (below).

**Phone code budget (ADR-029, backend `OtpChallengeService`).** Per phone and per identity: 2 codes per 5 minutes, 5 per 24 hours, and a 60-second cooldown per purpose. Step-up codes count too. Before this session, E01-T17 had used 4 of the owner's 5 codes (3 device, 1 step-up, 05:49–05:57 UTC). This session used: manager device 12:52, owner device 12:53 (the owner's 5th), manager step-up 12:58 and 13:01. Every **sales-channel write** consumes a step-up proof (`SalesChannelStaffService`: create, update, and the `409` path), and the admin has no store in `/iam/me`, so it cannot use its authenticator there. Creating and editing a channel and the `409` for disabling the default channel therefore wait for the owner's codes (one frees at 2026-11-27 05:49 UTC) or a manager budget of three codes spread over more than 5 minutes.

Evidence (admin on top of `91c64e2`; backend `d03e7fa`, the backend on the host from `./run.sh dev-stack`, `java-store-keycloak` `keycloak/keycloak:26.8.1`, `java-store-mailpit` `axllent/mailpit:v1.33.1`; Node 22.22.2, Playwright 1.65.1):

| Command | Result |
| --- | --- |
| `npx playwright test -c playwright.live.config.js --project setup --grep manager` (first run) | Pass. Manager: `DEVICE_VERIFICATION_PENDING` → Send code → code read from Mailpit → Dashboard. One `NEW_DEVICE_LOGIN` challenge for `+84900000002` |
| `--project setup` | Pass: 3. Manager reused its device (no code); admin `MFA_PENDING` → TOTP; owner device step (one code) |
| First run of the specs (all but the step-up save) | 15 passed, 1 failed: the add-customer dialog's button is "Add to group" (fixed). It left one empty group behind |
| `--grep "reservation expiry"` | Pass. `PATCH /stores/dev_store_main/settings` → `403 STEP_UP_REQUIRED` → "Text me a code" → `STEP_UP` code from Mailpit → `200`, "Store settings saved" |
| **`npm run test:e2e:live` (full)** | **Pass: 17 tests (3 setup + 14 specs), 53.9 s** |
| `grep -F` for the password and for the TOTP secret over the run output, `test-results/` and `e2e/live/` | 0 files each |
| `npm run lint` | Pass |
| `npm test` | Pass: 63 files, 483 tests (12 new in `tests/live-support/`) |
| `npm run build` | Pass: 259 modules |
| `npm run test:e2e` (stubbed) | Pass: 72 tests; `--list` shows nothing under `live/` |

What the live run showed:
- **Identity.** Owner: `/iam/me` lists `dev_store_main` with `catalog.manage`, `store.settings.manage`, `order.read`; header "Store: MND Dev Store"; "New product" offered. Manager: `catalog.read`, `store.settings.manage`, `customer.groups.manage`, no `catalog.manage`; the product page has no "New product" or "Delete product". Admin after TOTP: `platform.localmarket.manage` and no stores; header "No store access"; "Market stalls" shows `MODULE_OFF`, because `dev-stack` leaves `store.localmarket.enabled` false.
- **Catalog.** The three seeded products and the two coffee variants. An adjustment of +1 then −1 on `DEV-COFFEE-250` at "Dev main warehouse": both sent `expectedStockedQuantity` as a string, and the second carried the first one's result. The level ends where it started.
- **Customers.** The store's list is empty until a customer has an order or a group in the store (backend `CustomerStaffSpecifications`). The spec makes a group `Live check <run id>`, adds `dev_cus_lan` by ID, and then "Lan Nguyen" shows in the list. The detail was read once and not again after `focus`/`visibilitychange` (the audited-read rule). The field policy shows contact fields off and is read-only for the owner. Each run leaves one group.
- **Store settings.** Default region, channel and location as seeded; "Vietnam" and "Dev web storefront" marked "Store default". The manager's save leaves `reservation_expiry_minutes` at 17 or 18 (not restored: a restore costs another code).
- **Orders.** `GET /stores/dev_store_main/orders` → `200`, `total=0`, "No orders yet". The spec opens the first row instead once orders exist.
- **Sessions.** The owner's stored device and Keycloak session survive between runs, so later runs spend no code. The backend did not ask a known device to verify again within this session (one of the design's open questions; recheck after a day).

**Files and commands.**
- `playwright.live.config.js`: a separate config, so `npm run test:e2e` (stubbed) never needs a backend. `testDir: './e2e/live'`. The stubbed `playwright.config.js` adds `testIgnore: 'live/**'`. Keeping the files under `e2e/` reuses the existing ESLint block (`e2e/**/*.js`) and `.dockerignore` (`e2e`).
- `npm run test:e2e:live` → `playwright test -c playwright.live.config.js`.
- `e2e/live/support/live.js`: `test` fixtures and the helpers below. It reuses `noSidewaysScroll`, `axeViolations` and `openNav` from `e2e/support/backend.js` and does not copy them. It does not import the `/api` stub fixture.
- `e2e/live/support/dev-stack.js`: the stack's public constants. These are the issuer, client ID, ports, the four test users' usernames and `sub`s, the seeded store ID and the users' phone digits. Each constant has a comment naming the backend file it comes from (the realm file, `seed.sql`). They are values, not copied docs. The only secret is the password. It is read from `process.env.DEV_IDP_TEST_USER_PASSWORD` (shell or the gitignored `.rules/local.env`). It is never logged, put in a test title or attached to a report.

**Dev server.** The config's `webServer` runs `npx vite --port 5199 --strictPort` with `VITE_OIDC_ISSUER=http://localhost:8180/realms/mnd-store`, `VITE_OIDC_CLIENT_ID=mnd-admin-webapp`, `VITE_API_BASE_URL=/api` and `API_PROXY_TARGET=http://localhost:8081`. It sets `reuseExistingServer: false`, because a reused server could be the stubbed suite's server in "paste a token" mode. Port 5199 is one of the two registered redirect URIs. The Vite proxy keeps the API same-origin, so the live run does not test CORS (ADR-055 D9). A separate cross-origin check against `STORE_CORS_ALLOWED_ORIGINS` is optional and not in scope.

**Projects and run mode.** One project, `live-desktop` (Desktop Chrome). Phone-width layout and axe evidence already come from the stubbed suite at the same screens. The live run checks the contract and the real data. Each live screen still gets `noSidewaysScroll`, a full-page screenshot and `axeViolations(page)` → `[]`, because real data can be longer than the stubs. The run uses `workers: 1` and `fullyParallel: false`, because the specs share one database, one Mailpit inbox and ADR-029's OTP rate limits. `retries: 0`, because a retry would hide state leaks.

**Global setup (preflight).** It checks the stack before any spec and stops with a message that names the missing piece and how to start it. It never prints a value:
1. `GET http://localhost:8180/realms/mnd-store/.well-known/openid-configuration` → 200, and `issuer` equals the configured issuer. Otherwise: run `./run.sh dev-stack` (E01-T16).
2. `GET http://localhost:8081/health/readiness` → 200.
3. Mailpit `GET http://localhost:8025/api/v1/messages` → 200. Otherwise: no OTP-dependent spec can run (E02-T29 or E01-T16).
4. `DEV_IDP_TEST_USER_PASSWORD` is set (the check reports only whether it is set).
5. A direct-grant ID token for the owner, then `POST /auth/login` → `AUTHENTICATED` or `DEVICE_VERIFICATION_PENDING`. `401 unknownIdentity` means `./run.sh dev-seed` has not run (E01-T17), and `503` means the issuer is not configured.

**Helpers (`e2e/live/support/live.js`).**
- `idTokenFor(request, user)`: the direct grant from the "ADR-055 answer" table, returning `id_token`. For API-side setup only (invites, TOTP enrollment, role checks). The browser never receives a pasted token, because with OIDC configured the app uses the redirect source (`createIdTokenSource`).
- `apiSessionFor(request, user)`: `POST http://localhost:8081/auth/login` with that token, and device verification through Mailpit when asked. Returns the session bearer for API-side setup.
- `signInLive(page, user)`: the real browser path. `page.goto('/')`, start sign-in, fill Keycloak's username and password form on `localhost:8180`, then follow the redirect back to `/auth/callback`. Then complete what the backend asks for:
  - `DEVICE_VERIFICATION_PENDING`: request the code and read it from Mailpit.
  - `MFA_PENDING` (platform admin): enter `totp(secret)`.
  - Wait for the Dashboard heading.
  - A fresh browser context has no device token. The app keeps it in `localStorage` (`src/features/iam/utils/device-token-store.js`), and Playwright's `storageState` captures that. A setup project therefore signs each role in once, with one device step each, and saves `test-results/live-state/<role>.json` (gitignored). Specs start from that state, so later sign-ins skip the device step and use no OTP (ADR-029 limits). Keycloak's own SSO cookie is in the same state, so the redirect may come straight back without the form. The auth spec starts from an empty state, because it tests the form and the device step. These state files hold a device token and an IdP session cookie for a local test user. They stay under the gitignored `test-results/` and are never attached to reports.
- `mailpitCode(request, phoneDigits, { after })`: polls the Mailpit search API for the newest message to `<digits>@otp.localhost` received after `after`, reads the body and extracts the 6-digit code. It times out with a message that names the address. It never prints the body. A spec clears the inbox (`DELETE /api/v1/messages`) before an OTP step, so it cannot read an older code. The endpoint paths are Mailpit's documented v1 API and are confirmed against the pinned image when E01-T16 lands.
- `totp(secret)`: RFC 6238 (SHA-1, 30 s, 6 digits) with `node:crypto`, about 20 lines with no new dependency, plus a unit test against the RFC's test vectors.

**Specs (`e2e/live/*.spec.js`), mapped to the "Live-run readiness" checks.**

| Spec | Covers | Needs |
| --- | --- | --- |
| `auth.live.spec.js` | Owner sign-in through the real Keycloak redirect and `/auth/callback`, closing the gap noted under "Gaps". Device verification with a Mailpit code. Rejected identity: a Keycloak user with no IAM identity (the invitee before acceptance) gets the app's rejected-identity screen. Sign-out. The 15-minute client timer with `page.clock` (the server-side 401 path stays covered by the stubbed suite, because waiting 15 minutes live is not worth it). | E01-T16, E02-T29, E01-T17 |
| `invite.live.spec.js` | The owner issues an invite through the API (`POST /invites` returns the raw token). The invitee signs in at `/accept-invite?…` through Keycloak, gets `AUTHENTICATED` with `phoneVerificationRequired=true` (ADR-039, E02-T18), and sees the store. **Runs once per fresh database:** after acceptance the invitee has an identity. | E01-T16, E01-T17 (Keycloak's invitee email must be verified, because acceptance needs a verified email claim) |
| `mfa.live.spec.js` | Platform admin: TOTP enrollment through the API on first use, then `MFA_PENDING`, a TOTP code, a wrong code, and a recovery code. `GET /iam/me` with `platformPermissions` filled in after enrollment. | E01-T16, E01-T17 |
| `identity.live.spec.js` | `GET /iam/me` with real grants for the owner and the manager. The store list and names in the switcher, and navigation that matches each role's codes (for example, the manager has no `catalog.manage`, so the catalog is read-only). A forced 403, with the refetch. | E01-T17 (and the manager's role step) |
| `store-settings.live.spec.js` | As owner: read and save settings with a real step-up by phone code (Mailpit) and, for the admin, by authenticator. The default channel and location pair. Clearing the reservation expiry. Create and edit a sales channel, and the `409` for disabling the default channel. The regions list. As manager: the read and write rules. | E01-T17, E02-T29 |
| `catalog.live.spec.js` | Seeded products, variants and prices. Inventory levels and an adjust with `expectedStockedQuantity`. | E01-T17 |
| `prices.live.spec.js` | TASK-008 slice 1: the owner adds a VND tier to the seeded 250 g variant and restores the seeded price. The manager (no `pricing.manage`) gets the explanation and no price read. No phone code. | E01-T17, E04-T13 |
| `customers.live.spec.js` | Seeded customers and the field policy as returned. Groups. The audited detail view, checking that no refetch happens on window focus. | E01-T17 |
| `orders.live.spec.js` | Orders created by E01-T17's order script: the list and its filters, the detail, the change history, and masked contact as received. | E01-T17 (the order script) |
| `payments.live.spec.js` | The payments tab on a `cod` order, read-only. A capture only if the backend allows it on a seeded `cod` payment; otherwise record what it answers. | E01-T17 |
| `moderation.live.spec.js` | The list, filters and the reports queue, **empty only**. Reviews cannot be seeded until an order can be delivered (ADR-055 D9). Hide, reply and delete stay unverified live, and this is recorded as a gap, not a pass. | E01-T17; full check waits on backend E09-T06/E09-T08 |

**State and isolation.** The database persists between runs and the seed adds rows without removing any. Specs therefore make their own data with unique names (for example a run-ID suffix on a sales channel). They never assume a count, and they undo what they change where the API allows it (for example, restoring the settings they edited). Two flows can run only once per database: invite acceptance and the admin's first TOTP enrollment. For these, the suite needs either a fresh `mnd_store_dev` per full run or a stored TOTP secret (see "Open points").

**Evidence.** Screenshots and traces go to `test-results/` (gitignored), as in the stubbed suite. This file records each run's admin commit, backend commit, Keycloak and Mailpit image tags, the command and its result. Each "Live-run readiness" row changes from Blocked to Pass or Fail with the spec name.

**Build order.**
1. After **E01-T16**: the config, `dev-stack.js` (issuer and users from the realm file), the preflight, `idTokenFor`, and a first `auth.live.spec.js` case. It checks that a real redirect reaches `/auth/callback` and that the backend answers `401 unknownIdentity` (E01-T16's own exit check), which the app shows as a rejected identity. This proves the OIDC wiring before any seed exists.
2. After **E02-T29**: `mailpitCode` and the device verification and step-up cases.
3. After **E01-T17**: the remaining specs and the full live run.

**Open points (to settle when building, not now).**
- **TOTP secret across runs.** Option A (recommended): run against a fresh database each time (drop `mnd_store_dev`, then `dev-stack` and `dev-seed`). This also makes the invite spec repeatable. It depends on how cheap E01-T16 makes a reset. Option B: keep the enrolled secret in the gitignored `.rules/local.env`. This is a local secret for a test user, but it is still a secret, so it must never be committed or printed.
- ~~**Device token reuse.**~~ Settled 2026-11-24: the device token is in `localStorage`, so the setup project's `storageState` per role reuses it (see `signInLive`). One open question stays: does the backend ask a known device to verify again after some time? Check the first live run.
- **Keycloak login form selectors.** Use the labels Keycloak renders (`Username or email`, `Password`, `Sign In`) from the pinned version's theme. Confirm them against the pinned tag.
- **`.env.example`.** When the project is built, add the ADR-055 local values (`VITE_OIDC_ISSUER=http://localhost:8180/realms/mnd-store`, `VITE_OIDC_CLIENT_ID=mnd-admin-webapp`) as the documented local example, and record the live-suite convention in RULES.md §9 "Tests".

### Remaining blocker (2026-11-24; cleared 2026-11-26)

**Cleared 2026-11-26:** E01-T16, E02-T29 and E01-T17 are built and approved (backend `d03e7fa`). Only the moderation row still waits on E09-T06/E09-T08. The history below is kept.

~~**Live checks blocked: backend E01-T16, E02-T29 and E01-T17 are not built.**~~ ADR-055 is approved, and all three tasks are authorized but sit in the backend `backlog/` without being activated (`mnd-store-api` `64e0458`; rechecked 2026-11-24 at `9ec88be`: all three still in `backlog/` with Owner and Branch "not assigned", nothing in `tasks/active/`, no `docker/keycloak/`, no `keycloak` or `mailpit` service in `docker-compose.yml`, no `dev-stack` in `run.sh`; rechecked again 2026-11-24 at `c9797dd`: unchanged, the backend's only active task is E07-T21 cart read; rechecked 2026-11-25 at `8970ce5`: unchanged, E07-T21 is archived and the only active task is E03-T13 region country, uncommitted and awaiting implementation approval; rechecked 2026-11-25 at `05e1327`: unchanged, E03-T13 is archived and the only active task is E04-T12 store-owned products, uncommitted and awaiting implementation approval). No new `ADMIN-REQ` is needed, because the request was answered in full. What unblocks each step:
- **E01-T16** (Keycloak, Mailpit, `./run.sh dev-stack`, `mnd_store_dev`): build order step 1 can start.
- **E02-T29** (OTP sink to Mailpit): device verification and step-up can run live.
- **E01-T17** (seed, roles, orders): every authenticated check can run.
- **Backend E09-T06/E09-T08** (an order can be delivered): reviews, and with them a full live moderation check. Outside ADR-055.
Activating these backend tasks is the user's decision in `mnd-store-api`. This task does not change the backend.

| Check | Status |
| --- | --- |
| Authentication: login, MFA, device verification, 15-minute expiry, invite, step-up (TASK-004) | **Pass 2026-11-26 except invite and recovery code:** real redirect and rejected identity, owner sign-in and sign-out on a trusted device, 15-minute client timer, admin MFA with a wrong code then TOTP (`auth.live.spec.js`); device verification with Mailpit codes (`roles.setup.js`); phone step-up (`store-settings.live.spec.js`). Not run: invite (once per database), recovery code, step-up by authenticator in a store |
| `GET /iam/me`, real grants, store list, 403 refetch (TASK-005/TASK-020) | **Pass 2026-11-26** (`identity.live.spec.js`): owner, manager and admin grants, header store, read-only catalog for the manager. The 403 refetch stays stubbed-only |
| Store configuration: settings, step-up, channels, 409, regions (TASK-009) | **Pass 2026-11-26/27** (`store-settings.live.spec.js`): settings, regions and channels as seeded; the manager's save with a real phone step-up; the owner's channel create, edit + disable and the `409` on the default channel, each with a phone step-up (2026-11-27, one spec-side check to rerun, see "Sales-channel writes"). Not run: step-up by authenticator in a store |
| Catalog and inventory (TASK-007) | **Pass 2026-11-26** (`catalog.live.spec.js`): seeded products and variants, a level, adjust +1/−1 with `expectedStockedQuantity` |
| Variant prices (TASK-008 slice 1) | **Pass 2026-11-26** (`prices.live.spec.js`, backend `d03e7fa`): the owner's tier save and restore, and the manager's explanation. The `403` stall, `404` foreign owner and `409` stay stubbed-only (no seed data) |
| Customers (TASK-010) | **Pass 2026-11-26** (`customers.live.spec.js`): group create and add by ID, the list, the audited detail with no refetch on focus, the field policy read-only |
| Orders, read-only (TASK-011 delivered part) | **Partial 2026-11-26** (`orders.live.spec.js`): the real empty list. Detail and change history wait for an order (backend E07-T04/E07-T22, E01-T17 deferred criterion) |
| Payments (TASK-012) | Blocked: no order exists (backend E07-T04/E07-T22) |
| Review moderation (TASK-019) | Not built: no reviews can exist (backend E09-T06/E09-T08); only an empty list would be checked |
| Local market: stall review, stall profile (TASK-022) | **Partial 2026-11-26:** the admin reaches "Market stalls" and sees `MODULE_OFF` (`identity.live.spec.js`). The rest needs `store.localmarket.enabled=true` and a stall application (the seed has none) |

### Sales-channel writes (2026-11-27)

Admin on top of `26c2bc8`; backend source at `754b300`, but the running backend on the host (`./run.sh dev-stack`) was started 2026-11-26 12:49 UTC, after `d03e7fa`. Its sales-channel code (`970a85b`, 2026-11-23) and OTP sink (`df58c87`) are unchanged since. Node 22.22.2, Playwright 1.65.1.

- **Phone code pacing.** `phoneCodeWait(user, purpose)` (`e2e/live/support/dev-stack.js`) reads the phone's sends from Mailpit and returns how long the backend's limits (`OtpChallengeService`: 60 s cooldown per purpose, 2 per 5 minutes, 5 per 24 hours, per phone and per identity) still block a new code. It rejects at once when the 24-hour budget is spent. `stepUpByPhone` waits for it and adds a `phone-code-wait` annotation. Unit tests: `tests/live-support/dev-stack.test.js` (+5, 27 in the folder).
- **Spec.** `owner, sales-channel writes (TASK-009)` in `store-settings.live.spec.js`, test timeout 10 minutes. Only the owner has `store.sales_channels.manage` (backend V049), so all three writes spend the owner's codes. The owner creates `Live channel <run id>` with a description and no location. One `PATCH` renames it `… (retired)`, clears the description and disables it, which is its cleanup, because channels have no delete route. Then trying to disable `Dev web storefront` gets the `409`.
- **Budget.** Mailpit showed no owner code in the 24 hours before the run. The run spent 3 `STEP_UP` codes: 16:11:12, 16:12:15 (cooldown plus 2 s) and 16:16:15 UTC (the 5-minute window plus 2 s), so pacing worked without a `429`. The owner has 2 codes left until 2026-11-28 16:11 UTC.
- **Result (`npx playwright test -c playwright.live.config.js --project live-desktop --no-deps -g "sales-channel writes"`, 5.1 min): every step passed against the real backend**: each save opened "Confirm it's you"; "Sales channel created" and "Sales channel saved" were shown; the list showed the new row Enabled with its description, then the retired row Disabled without it; the default channel's drawer showed "Sales channel is the default sales channel of 1 active store(s)" in its error summary with Enabled still unticked; after Cancel the default stayed Enabled; `checkScreen` (no sideways scroll, axe `[]`) passed on the create drawer, the step-up code dialog, the list after the edit and the `409` drawer (screenshot reviewed). **The last assertion failed because of a spec bug**: the write-status recorder read `r.request().method` without calling it, so it recorded nothing (`[]` instead of `POST 403, POST 200, PATCH 403, PATCH 200, PATCH 403, PATCH 409`). Fixed (`method()`, the same call the manager test makes). It is **not rerun**: a rerun needs 3 owner codes, and only 2 are left today.
- **Database check (read-only `psql` on `mnd_store_dev`):** channel `6258915c-…` `Live channel mwz6htob (retired)`, description `NULL`, `is_disabled = t`, updated 16:12:15 UTC; `dev_sc_web` unchanged (`is_disabled = f`, `updated_at` still the seed's 2026-11-26 05:45), so the `409` changed nothing.
- **Rerun (2026-12-01): passed** (`… -g "sales-channel writes"`, 1 passed, 5.3 min). Admin at `ece7192`; backend source and running process at `17732ca` (`./run.sh dev-stack`, started 2026-12-01 02:08 UTC, which applied migrations 063–070 to `mnd_store_dev`). The write-status check passed, with every UI step and `checkScreen` as before (screenshots `live-channel-default-409.png` and `live-channels-after-edit.png` reviewed). Owner `STEP_UP` codes: 02:09:08, 02:10:10 and 02:14:10 UTC, paced without a `429`. Database (read-only): `28ce71d9-…` `Live channel mx42689e (retired)`, description `NULL`, `is_disabled = t`; `dev_sc_web` still enabled at its seed `updated_at`.
- **Environment change behind the rerun.** The stack running on the host was the workspace-level `mnd-dev` Compose stack (`e-commerce/docker-compose.yml`). It does not publish Keycloak on 8180, so the live preflight stopped. `mnd-store-api/.env` no longer held the six variables `./run.sh dev-stack` needs (three `IAM_*` secrets, `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `DEV_IDP_TEST_USER_PASSWORD`). With the user's approval, fresh random values were appended to it, and the same test-user password went into the new gitignored `.rules/local.env`. Keycloak was recreated with that password. Because `IAM_MFA_ENCRYPTION_SECRET` changed, TOTP secrets stored before 2026-12-01 (the platform admin's, step 6) may no longer decrypt, and the role states in `e2e/live/.state/` predate the new session secret. Neither was exercised by this rerun.
- **Not covered live:** step-up by authenticator in a store (the admin has no store, and the owner has no TOTP), a `400` from the channel routes, and the stall rule (the seed has no stall).

### Full rerun (2026-12-01, regenerated dev-stack secrets)

Admin at `c3037b4`; backend source and running process at `31fd436` (`./run.sh dev-stack` started 04:55 UTC; schema already at 070, no migration). Keycloak and Mailpit were the containers recreated at the earlier 2026-12-01 rerun. Node 22.22.2, Playwright 1.65.1.

- **Budget before the run** (Mailpit and the backend's `auth_otp_challenge` agreed): the owner had 3 `STEP_UP` codes in 24 hours (02:09, 02:10, 02:14 UTC, the sales-channel rerun), so 2 left until 2026-12-02 02:09 UTC; the manager and admin had none. The full suite spends 4 phone codes (3 owner for the sales-channel writes, 1 manager for the reservation-expiry save), plus 1 device code per role whose stored trust fails. The owner's third step-up would have failed, so **the user chose to leave out the sales-channel writes test** (`--grep-invert "sales-channel writes"`), which had passed on the new secrets that morning.
- **First run: setup failed on the platform admin.** `POST /auth/mfa` → `500`, backend `IllegalStateException: Unable to decrypt MFA factor secret` (`MfaService.decrypt`): the factor enrolled 2026-11-26 was encrypted with the old `IAM_MFA_ENCRYPTION_SECRET`. The manager's stored device trust survived (no code). The 21 specs did not run.
- **Re-enrollment (user-approved).** No API route resets an enabled factor (`POST /auth/mfa/enrollment` → `409` while one is enabled), so: (1) soft-delete in `mnd_store_dev` (`deleted_at = now()`) of factor `c8cab72d-…` and the admin's 10 recovery codes; (2) `POST /auth/login` with the admin's direct-grant ID token and the stored device token from `~/.local/state/mnd-store-dev-seed/dev-platform-admin.device` → `AUTHENTICATED` (no phone code, because no factor was left); (3) `POST /auth/mfa/enrollment`, then `/confirmation` with a code from `e2e/live/support/totp.js` → `200`, new factor `6cb4b529-…`, recovery codes not stored; (4) the new secret written to `dev-platform-admin.totp` (mode 600), with the old file kept as `.totp.bak`; (5) `e2e/live/.state/platformAdmin.json` and its `totp-counter` deleted. Nothing secret was printed.
- **Second run: the admin's MFA was refused** (`401`, `auth.mfa.failed … failures=1`) because setup signed in 14 s after the confirmation, inside the same 30-second step, and the backend refuses a step it has already accepted (`lastCounter`, `MfaService.complete`). Not a defect: after re-enrolling, wait for the next step, or record the confirmation's step in the counter file.
- **Third run: `npm run test:e2e:live -- --grep-invert "sales-channel writes"` passed, 23 tests (3 setup + 20 specs), 1.2 min.** Spent exactly 1 phone code: the manager's `STEP_UP` at 05:17:51 UTC. The owner still has 2 codes until 2026-12-02 02:09 UTC. `grep -F` for the password and for the new TOTP secret over the run logs, `test-results/` and `e2e/live/` (outside `.state/`): 0 files each. No admin code changed.

### Stubbed verification (2026-11-24, admin `e3c813c` + `.gitignore` change; extended at `559a11c`)

**Backend request check.** `ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md` has no answer. It is still in `input/`, and the only new backend commits since 543adcf (`336f93d`, `4c0343b`, E19-T03 local market) do not touch IAM or the dev stack.
Rechecked later on 2026-11-24 at backend `709b58d`: still unanswered. None of the 22 commits since `4c0343b` touch the compose files, `run.sh`, application config or an IdP. The IAM ones (E02-T23 local market permissions, E02-T24 buyer self-registration at first OIDC login) add no local issuer.

**Commands** (Node 22.22.2, Playwright 1.65.1 Chromium). All pass:

| Command | Result |
| --- | --- |
| `npm run build` | Pass: 251 modules, no warnings |
| `npm run lint` | Pass: no findings |
| `npm test` (Vitest, jsdom) | Pass: 58 files, 440 tests. The jsdom "HTMLCanvasElement getContext() not implemented" notice is expected (axe-core probes canvas) and is not a failure |
| `npm run test:e2e` (stubbed `/api`) | Pass: 68 tests (34 specs × `desktop` Desktop Chrome and `mobile` Pixel 7), 53 s. Was 32 tests before the auth, access and moderation specs were added |

**Evidence per journey.** "Browser" means Playwright with a stubbed `/api`: `axeViolations(page)` is real-browser axe (colour contrast included) and must return `[]`, and "fits" means no sideways page scroll (`scrollWidth - clientWidth <= 0`) at both desktop and Pixel 7 widths, with a full-page screenshot saved to `test-results/` (gitignored). "jsdom" means Vitest with `@common/testing/a11y.js` axe, which cannot check contrast or layout.

| Journey | Accessibility (axe) | Responsive (desktop/phone) | Where |
| --- | --- | --- | --- |
| Store switcher, `GET /iam/me` store list (TASK-020) | Browser: open switcher, contrast included | Browser: one / none / several stores, stale stored store dropped, focus return | `e2e/store-switcher.spec.js` |
| Store settings, step-up save, sales channels drawer, regions (TASK-009) | Browser: settings (contrast included), channel edit drawer | Browser: settings form and drawer fit | `e2e/store-settings.spec.js`; jsdom `App.storeconfig.test.jsx` |
| Catalog: product list and editor, inventory item and adjust dialog (TASK-007) | Browser: list, editor, inventory, dialog | Browser: all fit | `e2e/catalog.spec.js`; jsdom `App.catalog.test.jsx` |
| Customers: list, detail, groups and add dialog, field policy with step-up (TASK-010) | Browser: all screens | Browser: all fit | `e2e/customers.spec.js`; jsdom `App.customers*.test.jsx`, `App.customer-*.test.jsx` |
| Orders, read-only: list, detail, change history (TASK-011 delivered part) | Browser: all three screens | Browser: all fit | `e2e/orders.spec.js`; jsdom `App.orders.test.jsx` |
| Payments: payments tab, capture dialog (TASK-012) | Browser: tab and dialog | Browser: both fit | `e2e/payments.spec.js`; jsdom `App.payments.test.jsx` |
| Review moderation: list, status filter, hide dialog, reply drawer, delete-reply confirmation, reports queue and its empty state, 403 with `/iam/me` refetch (TASK-019) | Browser: all eight screens, contrast included | Browser: all fit; focus checked on the delete confirmation | `e2e/moderation.spec.js` (4 specs); jsdom `App.feedback.test.jsx` (15 tests) |
| Sign-in, rejected ID token, MFA (code, wrong code, recovery code), device verification (send, enter code), invite accept, step-up dialog (method choice, phone code sent, wrong code) (TASK-004) | Browser: all eleven screens, contrast included | Browser: all fit; initial focus on each code field checked | `e2e/auth.spec.js` (5 specs); jsdom `App.auth.test.jsx` (8 tests) |
| Route access and session states: deep link returns after sign-in, denied in place (no nav entry, dashboard link), standalone `/unauthorized`, backend 403 keeps the session, 401 expiry with return to the page, the 15-minute timer expiry (`page.clock`), signed-out notice, 5xx error state with retry, not found in the shell (TASK-004/TASK-005) | Browser: denied, `/unauthorized`, 403, expired, signed out, server error, not found | Browser: all fit | `e2e/access.spec.js` (9 specs); jsdom `App.routes.test.jsx` (13 tests) |
| Application shell: nav disclosure, Escape/focus, breadcrumbs, focus on navigation (TASK-006) | No shell-only axe check. The shell is part of every browser axe scan above (axe runs on the whole page) | Browser: the phone "Menu" toggle is used by every spec on `mobile` | `App.shell.test.jsx` (9 tests) |
| Shared widgets (TASK-016..018) | jsdom: 9 widget test files and the `/__ui` review page | Exercised through the journeys above | `src/common/components/ui/*.test.jsx`, `App.ui.test.jsx` |

**Gaps (not release-ready):**
- ~~No real-browser axe or phone-width evidence for sign-in and MFA screens, access-denied and session-expired states, or review moderation.~~ Closed 2026-11-24: `e2e/auth.spec.js`, `e2e/access.spec.js`, `e2e/moderation.spec.js`.
- ~~The denied, expired and error paths pass only in jsdom.~~ Closed 2026-11-24: they now pass in Chromium too. The one path still jsdom-only is a page that throws during render (route error boundary); a browser test would need a deliberately broken page in the app.
- The browser specs sign in through the dev "paste an ID token" form, never through a real OIDC redirect (`/auth/callback`). That path stays unverified until there is an IdP.
- Nothing has run against a live backend (see "Live-run readiness").
- On phone width, wide tables (e.g. reviews) scroll inside their keyboard-focusable `table-scroll` region and the page itself does not scroll sideways. This is the agreed pattern, not a defect, but row actions sit off-screen until the table is scrolled.

## Scope

Run the agreed focused/unit, route/access, contract, accessibility, responsive, and end-to-end checks against the delivered scope; capture remaining gaps and release blockers.

## Acceptance criteria

- Critical user journeys and denied/expired/error paths pass automated checks.
- Build, lint, and test commands pass for the agreed supported configuration.
- Accessibility and responsive checks have recorded evidence.
- Any unmet requirement or unavailable backend contract remains documented as a blocker, not marked complete.

## Tooling

- Browser tests run with Playwright (`npm run test:e2e`, added in TASK-020): `e2e/*.spec.js`, a stubbed `/api` in `e2e/support/backend.js`, and `axeViolations(page)` for real-browser axe checks. Extend it for the critical journeys here. A live-backend project (no `/api` stub, real Keycloak per backend ADR-055) is designed under "Live-backend Playwright project (design)". Its skeleton is built (`playwright.live.config.js`, `npm run test:e2e:live`, `e2e/live/support/dev-stack.js` and the preflight), build step 1 added `live.js` and the first spec, `auth.live.spec.js`, and build steps 2–3 added the `setup` project, `mailpitCode`, `totp`, `signInLive` and six live spec files (2026-11-26).

## Carried over from TASK-004

- **Live authentication check.** Run sign-in end to end against the real OIDC provider and a backend with IAM configured: MFA, device verification, the 15-minute expiry, the invite flow and step-up. In TASK-004 these were exercised only against stubs. Two things blocked a live run: the IdP is unnamed, and the local backend returned 500 `INTERNAL_ERROR` for `/auth/login` and `/auth/mfa`.
- ~~**Pending backend requests:** `ADMIN-REQ-2026-11-17-admin-origin-cors.md` and `ADMIN-REQ-2026-11-17-invitee-identity-provisioning.md` (invitees without an identity cannot sign in).~~ Delivered 2026-11-19: CORS allow-list (backend E10-T04-A, `STORE_CORS_ALLOWED_ORIGINS`) and invitee provisioning at acceptance (E02-T18; first login is `AUTHENTICATED` with `phoneVerificationRequired=true`, no MFA for store roles). Include both in the live check.

## Carried over from TASK-005

- **Permission source.** When `GET /iam/me` is accepted (`ADMIN-REQ-2026-11-17-current-identity-permissions.md`), replace the provisional `loadGrants` in `src/features/iam/api/permissions-source.js`. Then check navigation and access-denied behaviour against real store and platform permissions.
- **Unavailable areas.** When `ADMIN-REQ-2026-11-17-human-session-admin-endpoints.md` is answered, make those routes available or remove them as decided.

## Carried over from TASK-019

- **Live moderation check.** Verify review moderation against a backend with IAM and feedback working: list, hide/restore, reply versioning, reports. It was built against the source contract (`ab920a5`) and stub backends only.
- **Replace the store picker.** Once `GET /iam/me` exists, replace the provisional manual store ID (`features/storeconfig`) with the caller's store list. `GET /iam/me` is approved (backend E02-T17); this is now [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md).

## Carried over from TASK-020

- **Live identity check.** Against a running backend, check `GET /iam/me` with real grants: store list and names, a deleted store shown unavailable, a `403` refetch, and the empty `platformPermissions` when MFA is off. It was verified only against stubs (Vitest and Playwright).

## Carried over from TASK-009

- **Live store-configuration check.** Against a running backend, as an owner and as a manager: read and save store settings with a real step-up (phone code and authenticator), including the default channel/location pair and clearing the reservation expiry. Create and edit a sales channel, including the `409` when disabling a store's default channel. Check the regions list. Verified only against stubs (Vitest and Playwright).

## Recheck 2026-12-02 (autopilot run 1)
- Live specs are host-only here: **SKIPPED: host-only (live suite)**. Non-live parts: nothing new is open. Orders, payments and moderation live cases still wait on an order in the dev seed (backend E01-T17 deferred criterion). TASK-008 slice 2 will need a stubbed e2e case only; a live pricing case is a later host step.

## Run 8 note (2026-12-03)
Nothing new is runnable without the host (live suite: SKIPPED: host-only). The stubbed suites grew (vitest 813, Playwright list 106); the new screens (idea box, stall photos, intent rules) have app-level tests but no stubbed Playwright spec yet. Proposed for a host run: add e2e specs for `/feedback/ideas`, `/settings/stall/photos` and `/system/local-market/intent-rules`.

## Host recheck evidence for run 8 (2026-12-03, orchestrator)
At `b50f495` (`main` = `sandbox/main`): `npm run lint` clean, `npx vitest run --maxWorkers=1` 813/813, `npm run build` clean, stubbed `npx playwright test --workers=1` 106/106. Live: SKIPPED: host-only (live suite). The ASSUMPTIONs of runs 6-8 stay open (not yet confirmed by the user). The run 8 rechecks stand: nothing new is buildable.
