# TASK-029: Feedback surveys, results, exports and benchmarks

- **Status:** Active. Approved for implementation (user decision 2026-12-02). **Slices 2 to 4 (results, CSV exports, targeting and links) built in autopilot run 3; host gate pending for them.** **Slice 1 (survey list, detail, status moves) built 2026-12-02** (autopilot run 2); slices 2 to 6 remain. **Slice 1 host gate green** (see Host evidence).
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-019 (completed), TASK-020 (completed)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Why
TASK-019 delivered review moderation only ("store surveys and ideas later", its D1). The backend has since built the survey engine and its staff and platform routes. Shipping still waits for the backend's legal review (`store.feedback.surveys.enabled`), so every route can answer `404` while the switch is off.

## Backend contract (approved briefs; re-read at activation)
- **Store surveys** `/stores/{storeId}/feedback/surveys` (`feedback.surveys.manage`): create, list, detail, patch, new version, status, `GET …/results` (E16-T18a–c: answer quality, group-by, trend and compare), `GET …/exports/aggregate.csv` and `responses.csv` (audited, E16-T18d), responses and response detail ([E16-T08](../../backend-api/tasks/completed/E16-T08-survey-engine-post-delivery.md), [E16-T14](../../backend-api/tasks/completed/E16-T14-skip-logic-pages-drafts.md)).
- **Targeting and channels** (E16-T17), **follow-up queue** (E16-T16: rules, assignment, status, reply, contact reveal), **result shares and featured answers** (E16-T13), **benchmarks** `GET /stores/{storeId}/feedback/benchmarks` (E16-T19).
- **Platform surveys** `/system/feedback/surveys` and **survey templates** `/system/feedback/survey-templates` (`platform.feedback.surveys.manage`; E16-T10, E16-T15).
- Refusal reasons: E16-T25.

## Proposed slices (each needs a user decision)
1. Survey list, detail, status changes (read-heavy). 2. Authoring with versions, skip logic and pages. 3. Results and CSV downloads (files; needs a safe download pattern, the CSV exports are audited). 4. Follow-up queue and contact reveal (personal data: follow RULES §9 masked-data rules). 5. Platform surveys and templates. 6. Benchmarks.

## Open questions for the user
- Which slice first? Is the Q18 legal review done (otherwise nothing can be tested live)?
- CSV downloads: a browser download of an audited export needs a decision on the bearer-token download pattern (no new dependency).

## Slice 1: survey list, detail and status moves (2026-12-02, autopilot run 2)

**Contract** (`StoreSurveyController`, `SurveyDefinitionService`, survey DTOs at backend `main` `7aba1b2`): `GET /stores/{storeId}/feedback/surveys` (page inside `data`: `{ data, total, page, limit }`), `GET …/{id}` (settings, `open`/`closedReason`, `current` version with questions and profile fields, `versions`), `POST …/{id}/status` `{ version, status }` (`active`, `paused`, `closed`; `409` for a stale settings version or a closed survey, `400` when already in that status, `422` resuming a survey whose schedule ended). `feedback.surveys.manage` in the store for reads too; `404` while the engine is off.

**Built** (`src/features/feedback/`): `SurveysPage` (`/feedback/surveys`), `SurveyPage` (`/feedback/surveys/:id`: status card with the pause/resume/close moves from `STATUS_MOVES`, settings, current version with its questions, version history), `SurveyStatusDialog` (sends the on-screen settings `version`; a `409`/`400`/`404` closes the dialog with the reason and reloads the survey; an unknown outcome keeps it open with "Send again"), `survey-api.js`, `useSurveys.js`, `survey-copy.js`. A `404` on the list shows "Surveys are not available" (`SURVEYS_OFF`). Without the code the page shows `SurveysNotice` and sends no request. Platform surveys (`scopeType: platform`) are shown read only (their status is a platform action; slice 5).
- Read only here: authoring (create, settings edit, publish a version: slice 2), results and CSV (slice 3), follow-ups (slice 4), platform surveys and templates (slice 5), benchmarks (slice 6).

**ASSUMPTION (needs user confirmation):** the first slice reads, pauses, resumes and closes only; closing asks for a confirmation that says it is final (`SurveyStatusDialog.jsx`, `MOVE_TEXT` in `survey-copy.js`).
**ASSUMPTION (needs user confirmation):** question labels are shown in the version's default locale only (`SurveyPage.jsx`).

**Verified 2026-12-02:** `npm run lint` clean; `App.surveys.test.jsx` 7 and `App.feedback.test.jsx` (existing moderation) passed; `npx playwright test --list`: 106 tests (new `e2e/surveys.spec.js`). **DEFERRED: full suite and build (resource check: MemAvailable about 1.5 GiB, below 2 GiB).** **Host e2e pending.** Live: SKIPPED: host-only (live suite). The survey engine's legal-review switch (`store.feedback.surveys.enabled`) means a live case may also depend on the backend setting.
Note: `App.shell` ("unknown paths and failing pages keep the shell", a lazy `/orders` chunk under the default 1 s `findBy` timeout) and `App.routes` ("/settings opens the first available settings page") failed in a combined scoped run under host load (load average 5 to 7) and passed on a rerun of the two files alone (22/22): the known load flake, not related to the surveys code.

## Host evidence for slice 1 (2026-12-02, orchestrator, run 2 result)
At `6956852`: lint clean, build clean, stubbed Playwright 106/106 (incl. `e2e/surveys.spec.js`), full vitest 667/668 (only the icons design-sync failure, fixed in `944dd0b`; 668/668 after). The slice-1 ASSUMPTION markers stay open (not confirmed).

## Slice 2: results with group-by, trend and version comparison (2026-12-02, autopilot run 3)
**Contract** (`StoreSurveyController.results`, `SurveyResultsResponse`, backend E16-T18a-c at `main` `7aba1b2`; read from `/mnd-store-api`): `GET /stores/{storeId}/feedback/surveys/{id}/results?version&from&to&includeFlagged&groupBy&interval&compareVersion`. Suppressed results carry no numbers.
**Built:** `SurveyResultsPage` (`/feedback/surveys/:id/results`, linked from the survey page; same permission `feedback.surveys.manage`), filters in the URL (version, compare with, dates, break down by, trend interval, include flagged), summary, question table, profile cells, one card per group, trend table, comparison card; `fetchSurveyResults`, `useSurveyResults`, `utils/survey-results.js` (+ test). Suppressed numbers show "Hidden: too few answers"; a 400/404 (a field the version does not collect, an unknown compare version) shows the backend's reason in a warning, not a generic error.
**ASSUMPTION (needs user confirmation):** the break-down list offers all five backend fields (channel, gender, age band, city, religion) and relies on the backend's 400 for a field the version does not collect (`utils/survey-results.js` `GROUP_BY_OPTIONS`).
**ASSUMPTION (needs user confirmation):** question labels in results come from the survey's current version only; for another version the key is shown (`SurveyResultsPage.jsx`, `labelFor`).
**ASSUMPTION (needs user confirmation):** no charts: tables and text only (a chart needs a product choice and a library decision, ADR-001).
**Not built:** the response list and detail.
**Verified 2026-12-02:** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 674/674; `npm run build` clean; `npx playwright test --list` 106 tests (no new e2e case: the results screen is covered by `App.surveys.test.jsx`). **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change.

## Slice 3: audited CSV exports (2026-12-02, autopilot run 3)
**Contract** (`StoreSurveyController.exportAggregate/exportResponses`, backend E16-T18d): `GET …/exports/aggregate.csv` and `…/responses.csv?version&from&to`; UTF-8 with a byte-order mark, `Content-Disposition: attachment`, no personal fields, at most 50,000 responses (400), each call audited on the backend.
**Decision (download pattern, was an open question):** the bearer token cannot ride a plain link, so the file is fetched with the shared client (new `binary` option in `src/common/api/http-client.js`: a 2xx body returns as a `Blob` with the headers; failures still map to `ApiRequestError`) and saved from an object URL (`src/common/utils/save-file.js`). No new dependency.
**Built:** `ExportCard` on the results page (two buttons, an audit notice, the version and date filters of the page; disabled while a download runs so one click is one audited export), `downloadSurveyExport`, `useSurveyExport`, `describeExportFailure`. A 400 shows the backend's reason with "narrow it with the dates or the version".
**ASSUMPTION (needs user confirmation):** the download pattern above (fetch with the token, then save from an object URL) and that exports follow the page's version and date filters only, not group-by or trend (the backend ignores them) (`ExportCard.jsx`).
**Verified 2026-12-02:** lint clean; full `npx vitest run --maxWorkers=2` 678/678; `npm run build` clean; `npx playwright test --list`: 106 tests. **Host e2e pending.** Live: SKIPPED: host-only (live suite).

## Slice 4: targeting and public links (2026-12-02, autopilot run 3)
**Contract** (`StoreSurveyTargetController`, `StoreSurveyChannelController`, DTOs `SurveyTarget*`, `SurveyChannel*`; backend E16-T17 and E16-T15, read at `/mnd-store-api`): `GET`/`PUT …/surveys/{id}/target` (`{ version, customerGroupIds, minOrderTotal }`, replaces; both absent clears; 409 stale/closed), `GET`/`POST …/channels`, `PATCH …/channels/{id}` (own `version`; `status` active/disabled, limit, `clearMaxResponses`).
**Built** on the survey page (`SurveyPage.jsx`), for store customer surveys only (platform and staff surveys are not shown the cards): `TargetCard` (customer-group checkboxes from the customer feature's new public export `useCustomerGroups`, minimum order total and currency for post-delivery surveys, "Clear all", save sends the survey's settings `version`; saving is idempotent so an unknown outcome offers "Save again"), `ChannelsCard` (always-on surveys: list with path, status, responses against limit, copy path, enable/disable with the link's own version, add link; add is not replay-safe, so an unknown outcome locks the form and says to check the list), `utils/target-form.js` (+ test), five API functions and hooks.
**Not built:** QR code and full link URL: the backend returns only `/s/<slug>` and says the client adds its origin and draws the QR; the storefront origin is not configured in this app (no `VITE_*` for it) and a QR needs a library or hand-written encoder (ADR-001 forbids new UI dependencies; a dependency needs a decision). Editing a link's name or limit (the PATCH supports it; only enable/disable is built). Platform survey channels (slice 5).
**ASSUMPTION (needs user confirmation):** the link shows and copies the path only, with a note to add the storefront address (`ChannelsCard.jsx`).
**ASSUMPTION (needs user confirmation):** a person without `customer.groups.manage` sees the saved group count and cannot change groups (the group list needs that permission), but can still set the minimum total; saving then resends the saved group IDs (`TargetCard.jsx`).
**ASSUMPTION (needs user confirmation):** the target card is hidden for closed surveys (the backend answers 409), channels only for `always_on` (`SurveyPage.jsx`).
**Verified 2026-12-02:** lint clean; full `npx vitest run --maxWorkers=2` 683/683; `npm run build` clean; `npx playwright test --list`: 106 tests (covered in `App.surveys.test.jsx`). **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change.

## Host evidence for slices 2 to 4 (2026-12-02, orchestrator, run 3 result)
At `8751258`: `npm run lint` clean, full vitest 683/683, `npm run build` clean; stubbed `npx playwright test --workers=1` 104/106. Both failures were `e2e/surveys.spec.js` (desktop, mobile): the strict stub did not answer the slice-4 target card reads `GET /stores/s1/feedback/surveys/sv1/target` and `GET /customer-groups`. The orchestrator added both stubs in `fde8773`; the spec then passed 2/2. `main` = `sandbox/main` = `fde8773`. Live: SKIPPED: host-only (live suite). The slice 1 to 4 ASSUMPTION markers stay open (not confirmed).
**Lesson:** when a slice adds a read to an existing screen, add its stub to every e2e spec that opens that screen.
