# Admin open questions (autopilot run 23, 2026-12-04; Q1-Q8 answered 2026-12-04, see each Answer line)

Planning pass: the store's route matrix (`/mnd-store-api/.rules/specs/E10-T01_route_access_matrix.md`, 465 route rows, store `main` `d638b9e4`) compared with the admin screens and plans. Each question needs a product or business choice, so nothing here was built. Briefs that need no decision are in `tasks/backlog/` (TASK-043, TASK-044, TASK-045). Answer with the question number and an option letter. The recommendation is mine, not a decision.

Routes with no admin screen and no question, and why:
- Outbox operations (`/system/events`, `…/requeue`), UI defaults (`/system/ui/*/defaults`, `…/{zone}/default`): NEW platform operations, mnd-system-webapp (ADR-002 B).
- Secret API keys (`/keys`): never from the browser (backend ADR-038 D8). `/settings/api-keys` becomes publishable keys (TASK-043).
- Reservation policy (`GET/PUT /stores/{storeId}/reservation-policy`): secret API key only (a human session gets 403). The same value (`reservationExpiryMinutes`) is already edited with the store settings (TASK-009).
- Public ideas and votes (`/stores/{storeId}/feedback/public-ideas…`) and `/orders/{id}/seller-rating`: buyer actions, not staff.
- Claims and exchanges: closed for phase 1 (user decision 2026-12-04, S1); labels and shipping-option writes: the store has not built them (TASK-011).
- Region and tax writes, store-wide payment lists, blockchain views: the store has no staff route (see Q6 and Q7).

## Q1. Store staff management: store roles and invitations
- **Context:** The store has `GET/POST /iam/stores/{storeId}/roles`, `PUT/DELETE …/roles/{roleId}` and `PUT/DELETE …/roles/{roleId}/users/{userId}` (store roles and who holds them) and `POST /invites` (invite a person to a store). The admin app has only `/accept-invite`. After the IAM cutover these routes move to mnd-iam-api. ADR-002 B puts NEW security and IAM administration in mnd-system-webapp, but these are per-store (merchant) actions, not platform ones.
- **Options:** (A) build "Team" screens in this app (roles, members, invite), store-scoped, after the cutover; (B) build them in mnd-system-webapp; (C) do not build them yet, the platform operator invites owners and owners stay the only managers.
- **Recommendation:** A, because a store owner is a merchant and this app is the merchant control plane; start read-only (roles and members), then invites, all behind step-up. Wait for the cutover (decision 25) before the write routes.
- **Unblocks:** a brief for "Team" screens (new task, store roles and invitations).
- **Answer:** **ANSWERED 2026-12-04 (user): A.** Team screens in this app, store-scoped. Read-only first (roles and members), then invitations; writes behind step-up and only after the IAM cutover (decision 25). Brief: TASK-047.

## Q2. Seller chat: may staff read and answer buyer messages from the admin?
- **Context:** The store has `GET /stores/{storeId}/order-conversations`, `GET …/{conversationId}/messages` and `POST …/messages` (backend ADR-084, `order.read` to read, `order.manage` to send; the buyer can report seller messages; moderation is TASK-039). The admin shows no seller side. There is no unread count or push to staff.
- **Options:** (A) an order tab "Messages" with the conversation and a reply box; (B) read only, answer elsewhere; (C) not in the admin (staff use another channel).
- **Recommendation:** A, polling on focus only (as elsewhere), with the 1000-character limit shown; no unread badge until the store has a count.
- **Unblocks:** a brief for the order "Messages" tab.
- **Answer:** **ANSWERED 2026-12-04 (user): A.** Order Messages tab, `order.read` reads, `order.manage` sends, 1000-character limit shown, refresh on focus only, no unread badge. Brief: TASK-049.

## Q3. A store home with seller rating and what needs attention
- **Context:** `GET /stores/{storeId}/rating-summary` (average and count) is public; the admin home (`/`) is the platform dashboard for platform holders and nothing for a plain store member. Candidate cards: seller rating, open returns, unpaid or pending-reconciliation payments, pending fulfillments, survey follow-ups. Only the rating has a summary route; the others need list reads.
- **Options:** (A) a store home with the rating plus counts taken from existing list reads (status filters, limit 1); (B) only the rating card on the store settings page; (C) nothing.
- **Recommendation:** B now (cheap, no new reads), A later when the store offers count routes.
- **Unblocks:** a small brief (B) or a larger "store home" task (A).
- **Answer:** **ANSWERED 2026-12-04 (user): B.** Seller rating card on the store settings page; the full store home waits for store count routes. Brief: TASK-050.

## Q4. Saved views: how far should list preferences go? (TASK-037 remaining)
- **Context:** First slice and rollout are built for five lists (orders, returns, products, customers, chat reports). The store also has layout zones (`/system/ui/layouts/{zone}`, per person) for grid layouts, and the spec mentions custom grid layouts. `DataTable` has no column model.
- **Options:** (A) column visibility and order for the long tables (orders, products, customers) through layout zones, plus rollout of saved views to bookings, fulfillments and payments; (B) rollout of saved views only; (C) stop here.
- **Recommendation:** B first (small), then A for orders and products only if staff ask; named views stay out.
- **Unblocks:** TASK-037 remaining items.
- **Answer:** **ANSWERED 2026-12-04 (user): B.** Saved views rolled out to bookings, fulfillments and payments; no column model, no named views. Brief: TASK-051 (TASK-037 remaining).

## Q5. Direct VietQR payments for market stalls: payee account and "confirm received"
- **Context:** Store E07-T18: `GET/PUT /stores/{storeId}/payments/payee-account` (the stall's bank account for `vietqr_direct`, step-up on write, never cached) and `POST /stores/{storeId}/payments/{collectionId}/confirm-received` (stall staff confirm a direct transfer arrived; no body; idempotent). The user's own input `VietQR_DeepLink_Integration.md` is untracked and NOT visible to this app's worker, so its requirements are unknown here.
- **Options:** (A) build now from the store contract: a payee-account form on the stall payment settings and a "Confirm transfer received" action on the order payments tab; (B) wait until the user's VietQR input has been reviewed against it; (C) leave stall payments to the storefront or another app.
- **Recommendation:** B (the input may change the flow, the bank account number is personal data and a wrong confirmation releases goods), then A.
- **Unblocks:** a brief for stall payee account and transfer confirmation.
- **Answer:** **ANSWERED 2026-12-04 (user): A.** Build now: payee account form on the stall payment settings and a confirmed "Confirm transfer received" action. Follow the store contract's field names (the store uses a 6-digit NAPAS `bankBin`, not VietQR short ids). Brief: TASK-048.

## Q6. Store-wide payment lists and collection reads: ask the store for routes?
- **Context:** `/payments/collections`, `/captures`, `/refunds` stay `unavailable` (no staff list route; only the per-order payments and `GET …/payment-collections/{id}` exist). Finance staff cannot find "all pending reconciliation" without opening each order. TASK-044 covers the per-order action only.
- **Options:** (A) send an `ADMIN-REQ` for a staff list of payment operations by status (pending reconciliation first); (B) none, keep per-order only; (C) a minimal request: only `requires_reconciliation` across the store.
- **Recommendation:** C (smallest useful: the worklist that TASK-044 needs), then A if finance asks.
- **Unblocks:** a new `ADMIN-REQ`, then a worklist screen.
- **Answer:** **ANSWERED 2026-12-04 (user): C.** One store route (`requires_reconciliation` across the store) requested by the orchestrator: `/contracts/backend-requests/STORE-DECISION-2026-12-04-admin-reconciliation-worklist.md`. Brief TASK-046, blocked on `/contracts/admin-notes/STORE-ANSWER-2026-12-04-reconciliation-worklist.md` (not present at run 24).

## Q7. Region, tax and service-zone writes: request them?
- **Context:** The store has only public `GET /regions` and `GET /regions/{regionId}`; `/settings/regions` is read only and the spec (`commerce-domains.md`) lists region and tax maintenance. No staff write route exists.
- **Options:** (A) send an `ADMIN-REQ` for staff region and tax-rate writes; (B) keep them platform-managed outside the app (migrations or operator scripts); (C) wait until a market needs a new region.
- **Recommendation:** C (nothing in phase 1 changes regions), recorded so the spec stops promising it.
- **Unblocks:** update the spec line; or an `ADMIN-REQ`.
- **Answer:** **ANSWERED 2026-12-04 (user): C.** Region and tax-rate writes deferred; regions stay read-only. `commerce-domains.md` and `CONTEXT.md` no longer promise them.

## Q8. Cross-domain recovery (TASK-014): which app hosts it?
- **Context:** The scope rule (ADR-002 B) lists cross-domain recovery among the NEW platform operations for mnd-system-webapp; the user's note moved only TASK-035 and TASK-036 by name. The store has not built recovery controls (E13-T06: notification retry, search reindex); the outbox operator routes exist (store SR-03).
- **Options:** (A) confirm the scope rule: TASK-014 moves to mnd-system-webapp; (B) keep it here for the parts that reuse existing admin screens (workflow run detail links); (C) drop it.
- **Recommendation:** A, and close TASK-014 here as "moved".
- **Unblocks:** closing TASK-014 and the plan 5 list.
- **Answer:** **ANSWERED 2026-12-04 (user): A.** TASK-014 moved to mnd-system-webapp (SYS-031); closed here as "moved".
