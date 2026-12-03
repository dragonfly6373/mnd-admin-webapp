# TASK-036: Platform client provisioning screens (service, POS, Mini App, secret rotation)

- **Status:** Moved to mnd-system-webapp by user decision 2026-12-03 (ADR-002 B); not built here. Not started; no code written; no longer blocked here (kept for provenance: the contract notes below are the input for the mnd-system-webapp task).
- **Priority:** P3
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Depends on:** the answer to the open question in TASK-035; TASK-020 (completed)
- **Sources read (2026-12-03, `/mnd-iam-api`):** `MachineClientAdministrationController`, `MachineClientAdministrationContract`, `MachineClientBodies`, `MachineClientCredentials`, `StepUpController`.

## User decision 2026-12-03 (Q20)
Service, POS and Mini App client credentials are provisioned **only through a restricted platform route with step-up**; the secret is shown once.

## Backend contract (mnd-iam-api, built)
Person tokens only; permission `platform.iam.clients.manage`; header `X-Step-Up-Token`. Responses use the `ApiResponse` envelope.
- `POST /system/iam/clients/service` body `{clientId, scopes: string[]}` answers `201` `{clientId, clientSecret}`.
- `POST /system/iam/clients/pos` body `{clientId, storeId}` answers `201` `{clientId, clientSecret}`.
- `POST /system/iam/clients/mini-app` body `{clientId}` answers `201` `{clientId}` (no secret).
- `POST /system/iam/clients/{clientId}/secret` answers `200` `{clientId, clientSecret}` (rotation).
- Step-up: a `PLATFORM_ROLE_CHANGE` proof bound to target `client:<clientId>` (`403 STEP_UP_REQUIRED` without it), consumed in the same transaction as the change. Proof flow as in TASK-035 (`/auth/step-up`, `/auth/step-up/completion` or `/auth/step-up/totp`). `clientId` format `[a-z0-9][a-z0-9._-]{2,63}` (also the token audience; `E07-T04_CLIENT_ONBOARDING.md`). No list route exists, so the screen can create and rotate but not browse clients.

## Open question
How the admin app reaches mnd-iam-api: **Decided: user decision 2026-12-03 (decision 25), Option A.** After the IAM cutover (store E20-T02) the gateway routes `/api/system/iam/**` to mnd-iam-api; the app keeps one base URL (`/api`) and one token audience. B (direct client + CORS) and C (store-api proxy) are rejected. This task stays blocked until that gateway route is live; it calls `/api/system/iam/...` with the existing client (no second base URL, no new audience).

## Scope when unblocked (provisional)
One "Client credentials" page under platform: a form per kind (service with scopes, POS with store id, Mini App), a rotate form by client id, a step-up prompt, then a **secret-once panel**: the secret in a read-only field with a copy button, a warning that it cannot be shown again, and a "I stored it" confirmation that is required before the panel closes. The secret lives only in local component state of the panel, is cleared on close or unmount, and is never put in the query cache, URL, storage, logs or error text (the mutation must not cache the result: `gcTime: 0`). Duplicate-id and scope errors mapped. Gated by `platform.iam.clients.manage`. Stubbed e2e spec asserting the secret is gone after confirmation.

## Acceptance criteria
- The open question is answered; an IAM API path exists.
- Secret handling above is covered by unit tests (no secret in state after close) and a stubbed e2e spec; live checks SKIPPED: host-only.
