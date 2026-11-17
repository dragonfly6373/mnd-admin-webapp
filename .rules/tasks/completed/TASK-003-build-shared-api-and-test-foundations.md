# TASK-003: Build shared API and test foundations

- **Status:** Completed (2026-11-17). All acceptance criteria met; verification below.
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** [Data and API](../../specs/data-and-api.md)
- **Depends on:** [TASK-002](../completed/TASK-002-establish-app-architecture-boundaries.md)

## Scope

Implement the verified shared response types, transport configuration, query-client/provider setup, error boundaries, and focused test harness selected during discovery. Keep feature endpoints out of this shared layer.

## Acceptance criteria

- Shared types match authoritative API contracts.
- Authentication/header and error behavior are configurable, testable, and avoid exposing secret credentials in browser code.
- `401`, `403`, `422`, server, and network failures have focused tests and no React hooks are called outside React.
- A representative query and mutation demonstrate cache-key/invalidation conventions.

## Carried over from TASK-002

- Add a permanent boundary regression test covering the 14 cases recorded in [TASK-002 verification](../completed/TASK-002-establish-app-architecture-boundaries.md#verification-2026-11-17), using the selected test runner.

## Confirmed decisions (2026-11-17, user)

- **Test runner:** Vitest + Testing Library (jsdom).
- **Server state:** TanStack Query v5.
- **Transport:** native `fetch` wrapper (no Axios).
- **Backend gaps:** file requests in `.rules/backend-api/input/`. Two files were filed, because RULES §7 asks for one file per request and lets the backend decide each separately.

## Contract findings (verified against backend source, read-only)

Recorded in [Data and API](../../specs/data-and-api.md#task-003-contract-verification-2026-11-17). These change the original criteria:

- **Field validation is `400` `VALIDATION_ERROR`, not `422`.** The criterion's "422" case is covered as a domain-state rule (`UnprocessableEntityException`), and 400 is covered as field validation.
- **`401`/`403` use the standard envelope.** Step-up (`STEP_UP_REQUIRED`) is distinguishable.
- **Secret API keys are Bearer tokens prefixed `sk_`.** The client refuses to send them.
- **No CORS configuration and no path prefix; backend port 8081.** Dev uses the Vite proxy.
- **"Shared types match authoritative API contracts".** The project is on JavaScript (TASK-002 decision), so the types are the JSDoc-documented error model and envelope handling in `src/common/api/`, mirroring `ApiResponse`/`ApiError`/`ApiErrorCode`/`PaginationMetadata`. No endpoint types are guessed.

## Implementation (2026-11-17)

- **`src/common/api/`:**
  - `http-client.js`: fetch wrapper with envelope unwrap, Bearer from `getAccessToken`, `X-Request-Id`, a plain `onUnauthorized` callback, and refusal of secret credentials.
  - `api-error.js`: `ApiRequestError` with `kind`, `status`, `errors`, `fieldErrors`, `formErrors`, `requestId`, and `isStepUpRequired`.
  - `ApiClientProvider.jsx`: the provider and `useApiClient()`.
- **`src/common/query/`:** `createQueryClient()` (retries network/5xx only, max 2; mutations never retry; 30s stale time as a starting value) and `createQueryKeys(feature)`.
- **`src/common/components/feedback/`:** `ErrorState` (copy per kind, request reference, retry only for transient failures) and `ErrorBoundary`.
- **`src/common/config/env.js`:** `VITE_API_BASE_URL` (default `/api`).
- **`src/app/providers/AppProviders.jsx`:** one HTTP client and one query client per app, wrapped by `ErrorBoundary`. Wired in `src/main.jsx`.
- **`vite.config.js`:**
  - Dev proxy uses the anchored key `^/api(/|$)`, mapping to `API_PROXY_TARGET` (default `http://localhost:8081`).
  - Vitest config.
  - `.env.example` documents both variables.
- **`eslint.config.js`:** plain transport/query modules may not import React or `use*` hooks from TanStack Query. The fixture folder is ignored.
- **Dependencies (exact pins):** `@tanstack/react-query` 5.107.1; dev: `vitest` 5.1.0, `jsdom` 31.0.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2. Scripts: `test` (`vitest run`), `test:watch`.
- **Boundary regression test:** `tests/architecture/boundaries.test.js` with `tests/architecture/fixture/`. It lints the fixture with the real `eslint.config.js`, overriding only the boundaries root path and the resolver project. This makes the TASK-002 one-off check permanent and adds the no-React-in-plain-modules case.
- **Backend requests filed:** `.rules/backend-api/input/ADMIN-REQ-2026-11-17-structured-field-errors.md` and `.rules/backend-api/input/ADMIN-REQ-2026-11-17-admin-origin-cors.md`.
- **Documentation:** `.rules/RULES.md` §9 (new) and the §8 checklist (adds `npm test`); the Data and API and Platform Architecture specs.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems.
- **`npm test`:** 6 files, 69 tests passed.
  - **`http-client.test.js`:**
    - URL and query building; headers; Bearer on and off; refusal of secrets.
    - Envelope unwrap with `meta`; 204; a 2xx without an envelope becomes a server error.
    - **401** (calls `onUnauthorized` once). **403** (no session callback) and 403 step-up.
    - **400** field parsing, including nested paths, plus structured `field` precedence. **422** stays form-level.
    - 404/409/410/429/418/500/503 mapping; **502 HTML** treated as server; **network** failure (keeps `cause`); abort rethrown unchanged.
  - **`query-client.test.js`:** the retry policy for every kind, mutation defaults, and the key hierarchy.
  - **`query-conventions.test.jsx`:** a representative list/detail query and create mutation. The mutation refetches the list but not the detail. `useApiClient` throws outside the provider.
  - **`feedback.test.jsx`:** `ErrorState` copy, retry, and request reference; `ErrorBoundary` fallback and recovery.
  - **`env.test.js`:** base-URL handling.
  - **`boundaries.test.js`:** 17 cases (15 fixture files, alias parity, message text). **Mutation check:** with the dependency default flipped to `allow`, 3 cases fail as expected. The config was restored and verified byte-identical.
- **Bugs found and fixed during verification:**
  - A bad API path was reported as a network error, which would have been retried. The URL is now built before the network `try`.
  - The dev proxy key `/api` was a prefix match and also proxied `/apiary`, and would have proxied future SPA routes such as `/api-keys`. The key is now anchored. Re-verified: only `/api/health` reached the stub backend.
- **`npm run build`:** passes.
- **Runtime:** headless Chrome on `vite preview`. The app renders with the providers in place, and the only console error is the browser's automatic favicon 404.
- **Dev proxy:** checked against a local stub backend: `/api/health` → `/health`; `/api-keys` and `/apiary` are served by the SPA.

## Limitations and follow-ups

- **No real backend call was made.** The real backend was not running, so all HTTP behavior is tested against envelopes copied from backend source. TASK-004 should run against a live backend.
- **Field parsing is a fallback.** It applies only to 400 `VALIDATION_ERROR` messages, and a non-field 400 message shaped like `"Word: text"` would be misread as a field error. The structured-field request removes this ambiguity.
- **Retry and stale-time values are starting points** (spec), not tuned to backend capacity.
- **Cancellation is untested end-to-end.** Query cancellation relies on passing `signal`; the abort path is unit-tested in the client only.
