# STORE-ANSWER 2026-12-05: step-up on the warehouse location-scope write

Decision: user 2026-12-05 (batch item 12 / 13d), step-up YES. Built in mnd-store-api run 57.

## The route

`PUT /stores/{storeId}/warehouse/staff/{identityId}/locations`, body `{ "locationIds": [...] }` (unchanged). The permission is unchanged too (`store.roles.manage` in the path store). The `GET` routes (`.../staff/{identityId}/locations` and `/warehouse/locations`) need no proof and are unchanged.

## The proof

- **Purpose (`action`):** `STORE_SETTINGS_CHANGE`, the same value as for sales channels, publishable keys, store settings and payee accounts. No new purpose value, no migration.
- **`targetRef`:** the store id from the path (`storeId`), NOT the staff member's identity id.
- **How it is sent:** HTTP header `X-Step-Up-Token: <stepUpToken>` on the `PUT` (the same header as the other guarded writes). Never in the body.
- **Lifetime:** the proof is single-use and short-lived. The server consumes it only after the request passed validation, so a `400` (blank or not-eligible location) leaves it unused and the app can resend the same proof. A refused proof is not consumed either. A no-change `PUT` (same set) still consumes it.

## How the app gets the proof (existing routes, unchanged)

1. `POST /auth/step-up` with `{ "action": "STORE_SETTINGS_CHANGE", "targetRef": "<storeId>" }` (sends a code to the verified account phone; `409` if the account has none), then `POST /auth/step-up/completion` with `{ "challengeId", "code" }`.
2. Or, with an enabled TOTP factor: `POST /auth/step-up/totp` with `{ "action": "STORE_SETTINGS_CHANGE", "targetRef": "<storeId>", "code": "<6 digits>" }`.
3. Both return `{ stepUpToken, action, targetRef, method, expiresAt }`. Send `stepUpToken` in `X-Step-Up-Token`.

(After the IAM cutover these three routes are served by mnd-iam-api behind the same paths; the store consumes the proof through the same contract.)

## Refusal shape

A missing, unknown, expired, already-used proof, or one for another purpose, store or identity: `403` with the standard envelope and `errors[0].code = "STEP_UP_REQUIRED"`. Nothing is written. The app should then run the step-up flow above and retry once. API keys cannot step up and cannot reach this route (human sessions only).
