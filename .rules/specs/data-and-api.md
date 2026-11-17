# Data and API

## Separation of state

- Server-owned data belongs in a query/cache layer with stable, domain-owned query keys.
- Client-only UI state includes active sales channel/currency/locale, navigation state, and local grid preferences.
- Mutations invalidate only affected query families through documented feature APIs. Do not directly mutate another feature's local state.
- Polling/staleness policies should reflect operational freshness and backend capacity; the source's 10-second and 30-minute values are starting proposals, not fixed defaults.

## Transport contract

The current backend implementation defines `ApiResponse<T>` with `data`, `meta`, and `errors`; `ApiError` contains `code` and `message`, and `PaginationMetadata` contains `total`, `page`, `limit`, and `cursor`. Success and failure factories populate these fields differently. Preserve the backend DTO semantics when generating types; serialization details and endpoint-specific pagination behavior still need review.

The shared client may attach the authenticated user token and channel-scoped publishable key as confirmed by backend contracts. Keep high-privilege secret credentials out of the browser unless a reviewed architecture explicitly requires otherwise.

### TASK-001 contract source inventory (2026-10-24)

- **Backend design sources:** [`../mnd-store-api/.rules/docs/02_System Architecture Design Document (Final).md`](../../../mnd-store-api/.rules/docs/02_System%20Architecture%20Design%20Document%20%28Final%29.md) provides the gateway proposal, endpoint matrix, method-level authorization summary, and response wrapper design. [`../mnd-store-api/.rules/docs/02-1_SAD_IAM_Management.md`](../../../mnd-store-api/.rules/docs/02-1_SAD_IAM_Management.md) provides detailed IAM and API-key contracts. Domain SADs document ownership and workflows but are not complete HTTP schemas.
- **Current backend implementation:** IAM controllers exist for login/verification, invites, and API keys, alongside health endpoints. No other domain controller mappings were found in `mnd-store-api/src/main/java`; no OpenAPI/Swagger schema was found in that repository. Treat the SAD endpoint matrix as a design proposal unless a controller or explicit DTO contract verifies it.
- **Implemented IAM routes:** `POST /auth/login`, `POST /auth/verification`, `POST /auth/verification/completion`, `POST /invites`, `POST /invites/accept`, `POST /keys`, `GET /keys`, and `DELETE /keys/{keyId}`. Health routes are `GET /health`, `/health/liveness`, and `/health/readiness`.
- **Documented response shape:** the backend `ApiResponse<T>` contains `data`, `meta`, and `errors`; `ApiError` contains `code` and `message`; `PaginationMetadata` contains `total`, `page`, `limit`, and `cursor`. The success/error factories and DTOs are available in backend source. This is evidence for the wrapper shape, not a complete error/pagination policy for every endpoint.
- **Unimplemented or conflicting proposal routes:** `POST /auth/mfa` appears in the architecture SAD but has no controller; `GET /invites` appears in that endpoint table and the frontend proposal but conflicts with the documented/implemented `POST /invites` and `POST /invites/accept`; many catalog, cart, pricing, order, payment, store, and system routes in `CONTEXT.md` have no current controller implementation.
  - *Update (TASK-004, 2026-11-17):* `POST /auth/mfa` is now implemented (`AuthController`), together with `/auth/device-verification`, `/auth/step-up` and `/auth/devices`.
- The frontend route and integration matrices remain incomplete/inconsistent: cart lacks UI/API coverage; several settings, campaign, and operational routes have no corresponding integration row; inventory and fulfillment grouping differs between the frontend matrices and backend module ownership.
- Login/invite/key operations have detailed request/response contracts in the IAM SAD and backend DTOs. Other proposed endpoint payloads, pagination/filter conventions, CORS, gateway base URL, and workflow-recovery requests are not fully specified. The backend login contract uses an OIDC ID token and returns identity plus `AUTHENTICATED`/`MFA_PENDING` state, not a newly issued JWT. Current IAM controller auth uses `Authorization: Bearer`; do not assume the frontend proposal's JWT refresh cookie or `X-Secret-Key`/`X-Publishable-Key` headers.
- Frontend transport, query/UI state, generation, and other stack choices remain product/engineering decisions; see [Platform Architecture](./platform-architecture.md).

**Status:** backend sources are identified and current documented/implemented contracts have been compared. Unimplemented feature APIs and incomplete policies remain explicitly unresolved; do not generate types or implement endpoint callers from proposal-only rows. Product/domain owners are needed to finalize frontend route coverage and the API backlog.

### TASK-003 contract verification (2026-11-17)

Verified against mnd-store-api source (read-only): `common/api/ApiResponse`, `ApiError`, `ApiErrorCode`, `PaginationMetadata`; `common/exception/ApiExceptionHandler`, `UnprocessableEntityException`; ADR-032; `iam/security/IamSecurityConfiguration`; `common/config/logging/RequestLogContextFilter`; `iam/model/ApiKeyType`, `iam/service/ApiKeyService`.

- **Envelope.** `{ data, meta, errors }`. `meta` (`total`, `page`, `limit`, optional `cursor`) appears only on paginated responses. `errors` is `[{ code, message }]`.
- **Error codes.** `ApiErrorCode` is one of `VALIDATION_ERROR`, `DOMAIN_CONFLICT`, `STEP_UP_REQUIRED`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`. Codes do not map one-to-one to statuses (ADR-032), so the client classifies failures by HTTP status.
- **Field validation is `400`, not `422`.** Field errors are encoded as `"<path>: <reason>"` in `message`. `422` (`UnprocessableEntityException`) means a well-formed request that the current domain state does not allow.
  - Requested from the backend: `.rules/backend-api/input/ADMIN-REQ-2026-11-17-structured-field-errors.md`.
- **`401`/`403` use the same envelope**, through custom entry-point and access-denied handlers. `403` with `STEP_UP_REQUIRED` means a step-up proof is needed (`X-Step-Up-Token`, ADR-029).
- **Auth.** Stateless `Authorization: Bearer`, CSRF disabled. Secret API keys use the same header with the format `sk_<id>_<secret>`. The client refuses to send them.
- **`X-Request-Id`.** Accepted inbound (`^[A-Za-z0-9._:-]{1,64}$`) and echoed in the response.
- **No CORS configuration and no path prefix** (backend port 8081). Dev uses a same-origin Vite proxy (`/api` → backend root).
  - Requested from the backend: `.rules/backend-api/input/ADMIN-REQ-2026-11-17-admin-origin-cors.md`.

**Decisions:**
- Native `fetch` client.
- TanStack Query 5.
- Vitest.

The conventions are in `.rules/RULES.md` §9.

## Error behavior

- `401`: handle expired/invalid sessions without redirect loops and retain safe return navigation.
- `403`: display an access-denied state/message.
- `400`: preserve field validation details for the relevant form (`fieldErrors`/`formErrors`).
- `422`: show the domain-rule message at form/workflow level (verified 2026-11-17: the backend uses 422 for state preconditions, not field validation).
- `5xx` and network failures: show an actionable, non-success-shaped failure state.
- Domain-specific conflicts/timeouts (including reservation expiry) should be handled where the relevant workflow can offer a safe recovery.

The Axios example in `CONTEXT.md` calls a React hook from an interceptor, which is outside React's component/hook lifecycle. If using Axios, route notifications through a provider-safe service/event boundary or handle errors in UI/query layers instead.

## Needs confirmation

- Actual gateway base URL configuration, key headers, CORS, and envelope semantics. (Auth refresh: none exists; see TASK-004.)
- Endpoint-specific pagination/filter conventions and whether an authoritative OpenAPI source will be maintained.
- UI-state library choice (the query library is TanStack Query, TASK-003).
- Error ownership: global transport failures versus domain/page-specific recovery.

## Acceptance criteria

- Shared API types match authoritative contracts; no guessed endpoint or payload is treated as production truth.
- Query-key and invalidation conventions are tested for representative query/mutation pairs.
- Error handling surfaces failures and form errors without invoking React hooks outside React.

## Source mapping

`CONTEXT.md` sections 5 and 7.

## Observed contract variations (TASK-019, 2026-11-17)

- **Nested pagination.** The feedback list endpoints (`GET /stores/{id}/reviews`, `GET /stores/{id}/review-reports`) return pagination **inside** `data` (`{ data: [...], total, page, limit }`) instead of the envelope `meta` used by catalog lists. Normalize these in the feature's API module, as `features/feedback/api/moderation-api.js` does, rather than in the shared client.
- **Version-guarded writes.** Store review replies use an integer `version`: omitted on create, required on replace, 409 when stale. Re-send the version from the latest fetched data, never one cached from when the form opened.

