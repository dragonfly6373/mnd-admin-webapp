# Client release notice: error envelope codes `UNAUTHORIZED` and `FORBIDDEN` (store-api run 30)

For: mnd-market-application, mnd-admin-webapp (and any other client). Source: user decision 2026-12-03 (26a), ADR-032 §5, task E20-T10.

- **When:** at the E20-T02 IAM cutover, not before. store-api ships the change behind `store.api.errors.auth-codes.enabled` (env `STORE_API_ERRORS_AUTH_CODES_ENABLED`, default OFF). The operator turns it on together with `STORE_IAM_RESOURCE_SERVER_ENABLED`. This note is the advance notice; you will be told the date.
- **What changes (switch ON):** `errors[].code` is `UNAUTHORIZED` for a `401` and `FORBIDDEN` for a `403` whose code today is `VALIDATION_ERROR`. This matches mnd-iam-api.
- **What does not change:** the HTTP status, the message, `reason`, and every explicit code (`STEP_UP_REQUIRED`, `DOMAIN_CONFLICT`, and so on). Other statuses (400, 404, 409, 422) keep `VALIDATION_ERROR` or their codes.
- **Client action:** branch on the HTTP status first (as you do today). Accept both `VALIDATION_ERROR` and the new code for 401/403 until the cutover is done, then you may drop the old one. The `ApiErrorCode` union gains `UNAUTHORIZED` and `FORBIDDEN`.
