# TASK-030: Feedback ideas (idea box) administration

- **Status:** Active (autopilot run 8, 2026-12-03). Approved for implementation (user decision 2026-12-02). Slice 1 built: store and platform queues, triage, store category editor. Awaiting host e2e evidence and confirmation of the ASSUMPTIONs.
- **Run 23 status (2026-12-04, store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`):** built; host PASSED at `6deec94`. Remaining: the user's confirmation of the 3 ASSUMPTIONs below (not covered by decisions D, E, G, H or the 2026-12-04 follow-ups). Store E16-T11 unchanged.
- **Priority:** P3
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-019, TASK-029 (shares the feedback feature)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Backend contract
[E16-T11](../../backend-api/tasks/completed/E16-T11-idea-box.md) (approved 2026-11-18): store ideas `GET /stores/{storeId}/feedback/ideas[/{id}]`, `POST …/ideas/{id}/status`, idea categories `GET`/`PUT …/idea-categories` (`feedback.ideas.manage`); platform ideas `GET /system/feedback/ideas[/{id}]`, `POST …/{id}/status` (`platform.feedback.ideas.manage`). The public-idea vote routes are buyer-facing and out of scope.

## Proposed scope
An ideas queue per store and for the platform, status changes with the backend's allowed transitions, and the category editor.

## Decision
The open question "is the idea box wanted in the admin app at all?" is settled by the user decision of 2026-12-02 (Status line above: "Approved for implementation"): yes, the admin manages the store and platform idea queues and the category editor. The buyer-facing routes (submit, public list, votes) stay out of scope.

## Slice 1 (2026-12-03, autopilot run 8)
Built against backend `IdeaTriageService` / `IdeaCategoryService` (backend `main` 6524080c, read at `/mnd-store-api/src`):
- `/feedback/ideas` (`feedback.ideas.manage`) and `/system/feedback/ideas` (`platform.feedback.ideas.manage`): `IdeasPage` lists with status, visibility, category and sort filters in the URL; the row action opens `IdeaDrawer` (status, original of a duplicate, visibility, reply). The request carries only changed fields plus the idea `version` (`utils/idea-form.js`). The backend has **no state machine** (any status may follow any other), so all seven statuses are offered; the brief's D5 and `IdeaTriageService` agree.
- `/feedback/ideas/categories` (store only; the platform list is fixed in the backend and has no admin read): replace-all editor with codes, vi/en labels, order and the 20-code limit (`utils/idea-categories.js`).
- 404 on any idea route is shown as "idea box not available" (`IDEAS_OFF`, switch `store.feedback.ideas.enabled`).
- A triage is not replay-safe (a replay after it applied is a 409), so an unknown outcome locks the form and says to check the list. A category replace-all is harmless to repeat.
- Nothing is cached about the submitter: the backend never sends the submitter's identity, only `submitterType` and `originStoreId`.

**ASSUMPTION (needs user confirmation):** triage and the category save ask no confirmation dialog (they are reversible: any status may follow any other, and the category list is replaced whole) (`IdeaDrawer.jsx`, `IdeaCategoriesPage.jsx`).
**ASSUMPTION (needs user confirmation):** the original of a duplicate is a typed idea ID (the list does not offer a picker); the drawer shows the idea ID so it can be copied from another row (`IdeaDrawer.jsx`).
**ASSUMPTION (needs user confirmation):** the platform queue and the store queue share one page and one wording ("customers and store staff" / "your customers") and a category filter typed as a code (`IdeasPage.jsx`).

**Gate slice 1 (2026-12-03):** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 786/786; `npm run build` clean; `npx playwright test --list`: 106 tests (no existing screen gained a read). **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change. Not yet covered by a stubbed e2e spec (unit and app-level tests only).

## Host evidence for run 8 (2026-12-03, orchestrator, run 8 result)
At `b50f495` (`main` = `sandbox/main`): `npm run lint` clean, `npx vitest run --maxWorkers=1` 813/813, `npm run build` clean, stubbed `npx playwright test --workers=1` 106/106. Live: SKIPPED: host-only (live suite). The ASSUMPTIONs of runs 6-8 stay open (not yet confirmed by the user). Covers slice 1 (queues, triage, categories).

## Run 10: e2e coverage
New `e2e/ideas.spec.js` (2 stubbed tests): the store queue with the triage drawer, the duplicate-ID check and a 409; the platform queue. Desktop and phone width with axe. **Host e2e pending** (not run here: no Chromium).

## Host evidence for run 10 (2026-12-03, orchestrator)
PASSED on host e2e at 6deec94 (orchestrator, 2026-12-03): the ideas specs (`e2e/ideas.spec.js`). The first host run at 975aa64 failed 4 specs on both projects; the test-only fix 6deec94 stubbed `GET /stores/s1/feedback/surveys/sv1/channels`, used `exact: true` for "Publish version 3", and opened a cluster through its code link. Host gate: lint clean, vitest 857/857, build clean, full Playwright 128/128. Lesson: role-name locators are substring matches unless `exact: true`; read the real list markup before choosing a link locator. The ASSUMPTIONs of this task stay open.
