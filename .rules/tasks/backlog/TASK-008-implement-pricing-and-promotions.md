# TASK-008: Implement pricing and promotions

- **Status:** Blocked (rechecked 2026-11-23). The backend's staff pricing and promotion routes are planned (Wave 3) but not started. The backend task ID **E05-T09 is now ambiguous**: ADR-046 reuses it for slot markdown pricing. A clarification was filed: `ADMIN-REQ-2026-11-23-e05-t09-task-id-collision.md`.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement verified price-list/set, promotion, and campaign workflows, including channel/currency context where supported.

## Acceptance criteria

- Forms and tables use verified schemas, validation rules, and allowed actions.
- Successful mutations refresh affected views and validation errors map to fields or domain messages.
- Monetary values and campaign budget limits are represented using backend-approved precision and semantics.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Planned:** E05-T09: staff price lists, promotions (list, detail, update), campaigns and budgets with `pricing.manage`/`promotion.manage` or the platform equivalents, under `/stores/{storeId}/…`. Shared across stores ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D6); writes default to `owner` only.
- The key-only `POST /promotions` is **not** widened for humans ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D3).
- **Next:** wait for the E05-T09 brief to be activated; resume when it is approved.

## Backend recheck (2026-11-23)

**Checked:** mnd-store-api source and `.rules` at `543adcf`.
- **Not started.** The only pricing routes are still the key-only `POST /promotions` (`PromotionController`) and `GET /prices` (`PriceController`). There are no `/stores/{storeId}/…` price-list, promotion or campaign routes. `StorePermission` has no `pricing.manage` or `promotion.manage`, and `tasks/active/` has no pricing brief.
- **ID collision.** [ADR-046](../../backend-api/adr/046-slot-markdown-pricing.md) (slot markdown pricing, approved 2026-11-21), `plans/slot-markdown-pricing-plan.md` and the master index now use **E05-T09** for the booking-slot markdown stage and `SlotPriceAdjustmentContract`. It runs after Epic 17 phase 1. ADR-046 gives `pricing.manage` to a separate task, E02-T22. Meanwhile, the [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md) and the Wave 3 row still use E05-T09 for our staff price lists, promotions and campaigns. So "E05-T09 activated" no longer tells us that our routes are coming. Slot markdown rules (ADR-046 D11, `/stores/{storeId}/pricing/…`) are a separate admin feature, and no admin task covers them yet.
- **Filed:** `.rules/backend-api/input/ADMIN-REQ-2026-11-23-e05-t09-task-id-collision.md` (Clarification, Normal). It asks the backend to give one of the scopes a new ID and to say which task adds `pricing.manage`/`promotion.manage`.

- **Next action:** wait for the backend's answer to the clarification, which will be in `adr/INDEX.md` or the master index if the input file has gone. Then wait for the staff pricing and promotion brief to be activated and approved. Do not start TASK-008 on a slot-markdown brief.
