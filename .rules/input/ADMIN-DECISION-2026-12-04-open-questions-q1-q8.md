# ADMIN-DECISION 2026-12-04: answers to ADMIN_OPEN_QUESTIONS_2026-12-04 (Q1-Q8)

Addressed to: mnd-admin-webapp (Q6 also to mnd-store-api; Q8 also to mnd-system-webapp).
Decided by the user on 2026-12-04 (~13:40). Every answer is the run-23 recommendation.

- **Q1 A:** store "Team" screens (store roles, members, invitations) in mnd-admin-webapp, store-scoped. Start read-only
  (roles and members), then invitations; writes behind step-up and only after the IAM cutover (decision 25).
- **Q2 A:** order "Messages" tab: conversation + reply box (1000-character limit shown), `order.read` reads,
  `order.manage` sends, polling on focus only, no unread badge until the store has a count.
- **Q3 B:** seller rating card on the store settings page (public `GET /stores/{storeId}/rating-summary`). The full store
  home (A) waits for store count routes.
- **Q4 B:** roll saved views out to bookings, fulfillments and payments. No column model, no named views.
- **Q5 A:** build now. Stall payee account form on the stall payment settings over
  `GET/PUT /stores/{storeId}/payments/payee-account` (step-up on write, never cached) and a "Confirm transfer received"
  action with a confirmation dialog over `POST /stores/{storeId}/payments/{collectionId}/confirm-received`.
  Orchestrator summary of the user's untracked VietQR input (`.rules/input/VietQR_DeepLink_Integration.md` in the user's
  checkout; the admin worker cannot see it): the merchant banking metadata is `bank_id` (standard VietQR bank id/BIN,
  e.g. `vcb`, `mb`, `tcb`, `icb`, `bidv`, `acb`), `account_no` (digits or alphanumeric only) and `account_name`
  (holder name, uppercase without Vietnamese diacritics), configured during stall onboarding. Everything else in that
  input is buyer-side (QR image, `dl.vietqr.io` deep link, bank app matrix). Follow the store contract's field names.
- **Q6 C:** request ONE store route: a store-wide staff list of payment operations in `requires_reconciliation`
  (orchestrator sends it to the store directly). Admin builds the worklist screen after the store answers, reusing the
  TASK-044 "Check with the provider" action.
- **Q7 C:** defer region and tax-rate writes; update the admin spec so it no longer promises them (regions read-only).
- **Q8 A:** TASK-014 cross-domain recovery moves to mnd-system-webapp (ADR-002 B scope rule): close it in admin as
  "moved"; the system app covers it as SYS-031.
