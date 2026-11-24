# TASK-021: Production container image

- **Status:** Completed (2026-11-24).
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Depends on:** none. Packages the existing Vite build; no feature or backend change.
- **Origin:** container files written before this task existed (untracked `Dockerfile`, `.dockerignore`, `nginx/default.conf`). The user chose to formalize them as a task (2026-11-24, option B).

## Scope

A production image for the admin app: `npm run build` in a Node 22 stage, the `dist/` output served by `nginxinc/nginx-unprivileged` on port 8080.

- **In:** `Dockerfile`, `.dockerignore`, `nginx/default.conf`; verification of the built image; a short RULES.md note on the conventions the image sets.
- **Out:** the gateway that terminates TLS and routes `/api` to `mnd-store-api` (backend ADR-040 D5 makes it deployment configuration); CI, registries, image signing; a Content-Security-Policy (see "Follow-ups"); runtime (post-build) configuration of `VITE_*` values.

## Design

- `/api` is **same-origin** and routed by the gateway in front of this container, not by nginx here (backend ADR-040 D5). The image serves static files only and has no backend address.
- `VITE_*` values are compiled into the bundle, so they are **build arguments** (`VITE_API_BASE_URL`, default `/api`; `VITE_OIDC_ISSUER`; `VITE_OIDC_CLIENT_ID`; `VITE_OIDC_SCOPE`). All are public. Build arguments stay in the image history, so a secret must never be one. One image is built per environment (issuer and client ID differ).
- nginx: any path that is not a file gets `index.html` (React Router, including `/auth/callback`) with `Cache-Control: no-cache`; `/assets/*` (hashed files) is `public, max-age=31536000, immutable` and a missing file is a 404, never `index.html`; `/healthz` returns `200 ok`; `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and `X-Frame-Options: DENY` on the app and asset responses; `server_tokens off`.
- The build context excludes `.rules` (records plus a symlink into the backend repo), `node_modules`, `dist`, test output, `e2e`, `.git` and every `.env`/`*.local` file.

## Acceptance criteria

1. `docker build` succeeds.
2. The container serves `/` and a deep link such as `/orders/x` with `index.html` (200).
3. `/assets/missing.js` is 404.
4. `Cache-Control` is `no-cache` on `index.html` responses and `public, max-age=31536000, immutable` on assets; the security headers above are present.
5. `/healthz` is 200, and the image's `HEALTHCHECK` reports healthy.
6. The container runs as a non-root user.
7. No secrets in build arguments or the image history; only public `VITE_*` values are compiled in.
8. `.dockerignore` keeps `.rules` and `node_modules` (and the other listed paths) out of the build context.

## Review notes (2026-11-24)

- Backend ADR-040 D5 still holds for the admin app at `mnd-store-api` `4f53720`. ADR-048 D3 supersedes it only in part: the Zalo Mini App origin is listed in production. The admin app and `buyer-web` stay same-origin (ADR-048 §Consequences). ADR-053 D5 changes only ADR-040 D2's CORS header list.

- **File review.** No changes needed. Checked: the deep-link fallback is `try_files $uri /index.html` with no `$uri/` (no directory redirects); `absolute_redirect off` keeps any redirect relative behind the gateway; asset `Cache-Control` is added without `always`, so a 404 under `/assets/` is never cached as immutable; build args exist only in the discarded build stage; the `HEALTHCHECK` uses busybox `wget`, which the Alpine image has.
- **Build context** also carries harmless non-build files (`README.md`, `CONTEXT.md`, `tests/`, `playwright.config.js`). Left in: they are small and `.dockerignore` stays a short list.

## Verification (2026-11-24, Docker 29.10.0 with BuildKit, buildx 0.39.0)

Build: `docker build -t mnd/admin-webapp:task-021 --build-arg VITE_OIDC_ISSUER=https://idp.example.test/realms/mnd --build-arg VITE_OIDC_CLIENT_ID=mnd-admin .` Run: `docker run -p 127.0.0.1:18080:8080 mnd/admin-webapp:task-021`, then `curl`.

| # | Criterion | Result |
| --- | --- | --- |
| 1 | `docker build` succeeds | Pass. `npm ci` added 261 packages; Vite built 251 modules with no warnings. Image 84.8 MB (`node:22-bookworm-slim` build stage, `nginxinc/nginx-unprivileged:1.28-alpine` runtime) |
| 2 | `/` and deep links serve `index.html` | Pass. `/`, `/orders/x`, `/auth/callback?code=a&state=b` and `/index.html` are `200 text/html`; the `/orders/x` body is byte-identical to the image's `index.html` (`cmp`) |
| 3 | `/assets/missing.js` is 404 | Pass. `404`, nginx error page, no `Cache-Control`. `/assets/` (directory) is also `404` |
| 4 | Cache and security headers | Pass. HTML: `Cache-Control: no-cache`. `/assets/index-*.js`: `public, max-age=31536000, immutable`, `application/javascript`, gzip with `Vary: Accept-Encoding`. `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` on HTML, asset and 404 responses. `Server: nginx` without a version |
| 5 | `/healthz` and `HEALTHCHECK` | Pass. `200 text/plain` `ok`; `docker inspect` health `healthy` |
| 6 | Non-root | Pass. Image `User` `101`; `id` in the container is `uid=101(nginx)`; every nginx process (master included) runs as `nginx` |
| 7 | No secrets in build args or history | Pass. `docker history --no-trunc` of the final image has no `VITE_*`, secret, token or key entries (the args live only in the build stage). The bundle contains the public issuer value and no `sk_live` or private-key text |
| 8 | `.dockerignore` | Pass. Context transferred: 40.9 kB. A throwaway `COPY . /ctx` build of the same context lists no `.rules`, `node_modules`, `dist`, `e2e`, `test-results`, `.git`, `.env*`, `Dockerfile` or `.dockerignore` |

Extra checks:

- **Read-only root filesystem:** `docker run --read-only --tmpfs /tmp …` serves `/orders/x` with `200`. The image's entrypoint then logs `10-listen-on-ipv6-by-default.sh: info: can not modify /etc/nginx/conf.d/default.conf`, which is harmless: our config listens on IPv4 `8080` only, and with a writable filesystem that script leaves a non-default config alone anyway.
- `npm run lint` passes with the new files present.
- Not run with Podman (Docker was available). Podman's default OCI image format ignores `HEALTHCHECK`; build with `--format docker` there if the health check matters.

## Outcome

Completed 2026-11-24: all eight criteria pass. The image needs no change for new client routes, because every non-file path falls back to `index.html`.

## Follow-ups

- **Content-Security-Policy:** not set. It needs the OIDC issuer origin in `connect-src` (and the gateway decides whether it adds one), so it is a deployment decision; raise it with the gateway work.
- HSTS belongs in the TLS-terminating gateway, not this container.
- No favicon exists, so `/favicon.ico` gets `index.html` (`200 text/html`). Harmless; add an icon under `public/` if wanted.
