# syntax=docker/dockerfile:1
# mnd-admin-webapp production image: the Vite build served by unprivileged nginx on :8080.
# The image serves static files only. /api is same-origin and routed to mnd-store-api by the
# gateway in front of it (backend ADR-040 D5), not by this container.
#
# Build:
#   docker build -t mnd/admin-webapp \
#     --build-arg VITE_OIDC_ISSUER=https://idp.example.vn/realms/mnd \
#     --build-arg VITE_OIDC_CLIENT_ID=mnd-admin .
#
# VITE_* values are compiled into the public bundle, so they are build arguments and every one
# is public. Never pass a secret as a build argument: build arguments stay readable in the image
# history. Without VITE_OIDC_ISSUER and VITE_OIDC_CLIENT_ID the sign-in page reports that sign-in
# is not configured.

ARG NODE_IMAGE=node:22-bookworm-slim
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.28-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV CI=1 \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# Dependencies first, so this layer is reused until the manifest or the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG VITE_API_BASE_URL=/api
ARG VITE_OIDC_ISSUER=
ARG VITE_OIDC_CLIENT_ID=
ARG VITE_OIDC_SCOPE=
ARG VITE_IAM_ROUTES_LIVE=
RUN npm run build

FROM ${NGINX_IMAGE}
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
