# Data and API

## Separation of state

- Server-owned data belongs in a query/cache layer with stable, domain-owned query keys.
- Client-only UI state includes active sales channel/currency/locale, navigation state, and local grid preferences.
- Mutations invalidate only affected query families through documented feature APIs. Do not directly mutate another feature's local state.
- Polling/staleness policies should reflect operational freshness and backend capacity; the source's 10-second and 30-minute values are starting proposals, not fixed defaults.

## Transport contract

The proposed response envelope is `data`, optional pagination `meta`, and optional `errors` containing `code` and `message`. Confirm this against the backend before generating shared types or response parsing.

The shared client may attach the authenticated user token and channel-scoped publishable key as confirmed by backend contracts. Keep high-privilege secret credentials out of the browser unless a reviewed architecture explicitly requires otherwise.

## Error behavior

- `401`: handle expired/invalid sessions without redirect loops and retain safe return navigation.
- `403`: display an access-denied state/message.
- `422`: preserve field/domain validation details for the relevant form or workflow.
- `5xx` and network failures: show an actionable, non-success-shaped failure state.
- Domain-specific conflicts/timeouts (including reservation expiry) should be handled where the relevant workflow can offer a safe recovery.

The Axios example in `CONTEXT.md` calls a React hook from an interceptor, which is outside React's component/hook lifecycle. If using Axios, route notifications through a provider-safe service/event boundary or handle errors in UI/query layers instead.

## Needs confirmation

- Actual gateway base URL configuration, auth refresh endpoint/cookie behavior, key headers, CORS, and envelope semantics.
- Pagination/filter conventions and authoritative OpenAPI source.
- Query library and UI-state library choices; none are currently installed.
- Error ownership: global transport failures versus domain/page-specific recovery.

## Acceptance criteria

- Shared API types match authoritative contracts; no guessed endpoint or payload is treated as production truth.
- Query-key and invalidation conventions are tested for representative query/mutation pairs.
- Error handling surfaces failures and form errors without invoking React hooks outside React.

## Source mapping

`CONTEXT.md` sections 5 and 7.
