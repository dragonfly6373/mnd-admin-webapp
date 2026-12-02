# TASK-028: Slot markdown pricing rules and price overrides

- **Status:** Approved for implementation (user decision 2026-12-02); backlog until activated in autopilot run 2. Re-read the backend briefs at activation.
- **Priority:** P3
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** TASK-008 (slice 2 delivered), TASK-027 (slots are booking slots)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Why
[ADR-046](../../backend-api/adr/046-slot-markdown-pricing.md) (slot markdown pricing) is built as [E05-T09](../../backend-api/tasks/completed/E05-T09-slot-markdown-stage.md) (approved, autopilot, V078). TASK-008's note of 2026-11-24 said "no admin task covers it; one would be added only on the user's request".

## Backend contract
`/stores/{storeId}/pricing`: `GET`/`POST /slot-markdown-rules`, `GET`/`PATCH`/`DELETE …/{ruleId}`, `POST /slot-markdown-rules/preview`; `GET`/`POST /slot-price-overrides`, `GET`/`PATCH`/`DELETE …/{overrideId}` (`SlotMarkdownController`). The service checks `pricing.manage` in the path store or `platform.pricing.manage` (read from `SlotMarkdownStaffService` at `7aba1b2`); the stall rules must be read from E05-T09 and ADR-046 D11 at activation.

## Proposed slices
1. Rules list and editor with the preview call. 2. Per-slot price overrides.

## Open questions for the user
- Product choice: who may set markdowns in a market stall (the stall guard of E05-T11 does not apply automatically)?
