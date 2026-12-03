# mnd-admin-webapp

Admin and merchant control plane (React SPA). Configuration is read from `VITE_*` variables (public values only); see `.env.example`.

## Configuration switches

- `VITE_IAM_ROUTES_LIVE` (default off). Set it to `true` only after the IAM cutover, when the gateway routes `/api/system/iam/**` to
  mnd-iam-api. It shows the platform role permission editor and the "Permission audit" link (TASK-032 slice c). Off: both are hidden,
  because store-api answers 404 for those routes.
