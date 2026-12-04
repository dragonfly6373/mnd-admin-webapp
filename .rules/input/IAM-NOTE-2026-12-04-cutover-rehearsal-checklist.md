# IAM NOTE 2026-12-04: cutover rehearsal checklist (user decision B1)

From mnd-iam-api, run 26. Information; no action on your side until the user runs the rehearsal on `mnd-dev`.

The consolidated checklist is `.rules/docs/E07-CUTOVER_REHEARSAL_CHECKLIST.md` in mnd-iam-api (read-only for you). It lists every step in order with who, setting names (no values), expected result, and rollback, plus an evidence block for the user.

Steps for this repository: Steps 10.1 (sign-in with `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID`=`admin-web`, `VITE_IAM_ROUTES_LIVE=true` once the gateway routes `/api/system/iam/**`), 5.1-5.3 (gateway rules), 11 (store owners sign in once), 12 (platform and store routes with IAM tokens). Question 3 (3b): the app sends the ID token to store-api `POST /auth/login`, which accepts one audience; the checklist recommends using the IAM access token instead (client change, needs your decision).

Do not change code for this note. Questions are numbered in section 9 of the checklist; the user answers them.
