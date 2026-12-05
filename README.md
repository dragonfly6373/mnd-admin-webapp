# mnd-admin-webapp

Admin and merchant control plane (React SPA). Configuration is read from `VITE_*` variables (public values only); see `.env.example`.

## Configuration switches

- `VITE_IAM_ROUTES_LIVE` (default off). Set it to `true` only after the IAM cutover, when the gateway routes `/api/system/iam/**` to
  mnd-iam-api. It shows the platform role permission editor and the "Permission audit" link (TASK-032 slice c). Off: both are hidden,
  because store-api answers 404 for those routes. With an issuer configured it also switches sign-in to the IAM access token (TASK-059, below).

## IAM cutover: settings the operator sets (rehearsal checklist step 10.1)

Source: mnd-iam-api `.rules/docs/E07-CUTOVER_REHEARSAL_CHECKLIST.md` §10.1. All are Vite build-time values (public, compiled into the bundle), so rebuild and redeploy the image after changing them; with the Dockerfile pass each as `--build-arg`. Never put a secret in them.

| Setting | Value at the cutover |
| --- | --- |
| `VITE_OIDC_ISSUER` | the IAM issuer, https, no trailing slash (checklist `<ISSUER>`) |
| `VITE_OIDC_CLIENT_ID` | `admin-web` |
| `VITE_OIDC_SCOPE` | `openid email profile` |
| `VITE_IAM_ROUTES_LIVE` | `true`, only after the gateway rules `/api/system/iam/**`, `/api/auth/step-up/**`, `/api/auth/mfa/**` are live (checklist 5.1 to 5.3) |

Also needed outside this repository: the redirect URI `<admin origin>/auth/callback` registered on the IAM client `admin-web` (invitation/provisioning only, no self-registration), and the admin origin in IAM CORS if the browser calls IAM directly. No `/api/iam/me` gateway rule (5.4): `/iam/me` stays on store-api.

With the switch ON and an issuer, the app signs in with authorization code + PKCE at the IAM issuer and sends the IAM **access** token to store-api and the IAM routes; it no longer calls `POST /auth/login`. The expected result in 10.1 is a sign-in that opens Platform roles (answered by IAM) and a role grant that needs a step-up proof (`403 STEP_UP_REQUIRED` from IAM without one). Rollback: restore the previous values and rebuild. With the switch OFF nothing changes. The access token lives in memory only, so a reload signs in again. There is no silent renewal: when the access token ends the person signs in again (confirmed by user decision 2026-12-05, revisit after the rehearsal).

**Sign-out with the switch ON** revokes the access token at IAM (`POST <ISSUER>/oauth2/revoke`, public client `admin-web`, `token_type_hint=access_token`, no secret), then sends the browser to the end-session endpoint (`<ISSUER>/connect/logout`, from discovery) with `id_token_hint` and `post_logout_redirect_uri` = the admin origin + `/`. Register that exact URI (for example `https://admin.example.com/`) as a post-logout redirect URI of the `admin-web` client in IAM, or the end-session step is refused. A failed revoke never blocks the sign-out. With the switch OFF, sign-out stays local. In a dev build, switch ON with no issuer keeps the dev paste form.
