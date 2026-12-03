# TASK-034: Survey authoring (versions, skip logic, pages), store and platform

- **Status:** Active (autopilot run 9, 2026-12-03). **Approved by user decision 2026-12-03 (decision 17): Option A.** Built in four slices, see "Slices" below.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-029 (completed; store survey screens), TASK-033 (platform scope; the `PLATFORM_SCOPE` value lets one editor serve both)
- **Backend source checked:** `/mnd-store-api` `sandbox/main` (`StoreSurveyController`, `PlatformSurveyController`, `StoreSurveyTemplateController`, `SurveyTemplateController`, `SurveyQuestionDto`, `SurveyCreateRequest`, `SurveyUpdateRequest`, `SurveyFromTemplateRequest`; backend E16-T05 to E16-T15), read 2026-12-03. Re-read the Feedback SAD §11 and ADR-037 at activation.

## Why
TASK-029 and TASK-033 let staff run, read and close surveys, but none can be created or edited in the admin: `POST …/surveys`, `PATCH …/surveys/{id}` (settings), `POST …/surveys/{id}/versions` (new question set), `POST …/surveys/from-template` and, on the platform, `POST /system/feedback/survey-templates` and `…/{code}/versions` have no screen. This is the biggest remaining feedback gap and it is the only part that needs a design choice.

## What the backend defines (summary)
- A survey has settings (name, trigger `post_delivery | always_on | periodic | manual`, audience, respondent mode `identified | confidential | open`, dates, `maxResponses`, `version` for the settings) and numbered **versions** of its question set. A new version is a full replacement of the questions; old versions keep their answers.
- A question: `key` (lower-case letter, then letters, digits, `_`; unique in a version), `type` (`nps`, `csat`, `ces`, `rating`, `single_choice`, `multi_choice`, `text`), `label` by locale (must include the version's default locale), `required`, `options` (2 to 20 for a choice question), `maxLength` (text, 1 to 2000), `page` (from 1, at most one more than the previous question's), `showIf` (a condition on earlier questions only), `benchmarkKey` (platform templates only; a store copy keeps it).
- A store starts from a platform template (`from-template`) or from scratch; a platform survey is created directly.

## Options for the editor
- **A. One form, full replace (recommended).** A survey page "Edit questions" that holds the whole question list in one form (add, remove, move up/down; per question: type, label per locale, required, options, max length, page number, a "show only if" row picking an earlier question, an operator and a value). Saving calls `POST …/versions` with the full list; the screen warns that this creates version N+1 and that old answers stay with the old version. Built from existing form widgets (no drag and drop, no new dependency); one component serves store and platform through the scope value. Checks mirror the backend (unique keys, page steps, conditions only on earlier questions) with the backend as the judge.
- **B. Wizard (settings, questions, pages, review).** Friendlier for first-time authors, but three or four screens to keep in sync with the same replace call; more code and tests for the same capability.
- **C. JSON import/export only.** Smallest build and accurate to the contract, but unsuitable for store owners and staff.
- **D. Templates only (no free authoring in the store).** Stores pick a platform template and change settings; only platform staff author questions. Smallest surface, and sidesteps skip-logic editing for stores, but removes a capability the backend offers.

## Recommendation
Option A, built in four slices: (1) create from template and settings edit (no question editor; store and platform), (2) the question list editor without skip logic or pages (new version), (3) pages and "show only if" rows, (4) platform template create and publish a version (same editor with `benchmarkKey`). Slices 1 and 4 reuse the same form parts; each slice is host-testable with stubs.

## Decision (user decision 2026-12-03, decision 17)
- **Option A approved:** one unified, responsive question editor that replaces the whole question list (add, remove, reorder with move up/down, configure every field in one view). Built in the four slices of the recommendation. No drag-and-drop library, no new dependency.
- **Language:** one default language per survey, chosen at creation. A question `label` stays a map by locale that must include the version's default locale (backend `SurveyQuestionDto.label`, `SurveyDefinitionValidator`): phase 1 writes one entry (the default locale) and keeps the map shape end to end, so more locales can be added later. The user's `labels_i18n` is the backend's `label`; no new field and no backend change.
- **Editing a survey with responses: yes.** Saving publishes a new version (N+1). The earlier version and its responses stay frozen for analysis; new respondents get the new version. The screen says so before saving.
- **Skip logic ("show only if") is in scope** (slice 3).

## Acceptance (once approved)
Given the chosen option: a survey can be created and a new version published from the admin in both scopes; client checks mirror the backend rules; every write handles `409` (stale settings `version`) and an unknown outcome (a version publish is not replay-safe: a replay creates the next version, so an unknown outcome says to check the version list); lint, tests and build clean.

## Slices (run 9)
1. Create from template and settings edit (store and platform).
2. Question list editor without skip logic or pages (publishes a new version).
3. Pages and "show only if" rows.
4. Platform template create and version publish (same editor with `benchmarkKey`).

## Slice 1: create from template and settings edit (2026-12-03, autopilot run 9)
**Contract** (read at `/mnd-store-api`, `StoreSurveyController`, `PlatformSurveyController`, `StoreSurveyTemplateController`, `SurveyDefinitionService`, `SurveyTemplateService.copy`): `POST …/surveys` (201 draft; store trigger `post_delivery | always_on`, platform also `periodic` with `periodDays` and audience `store_staff`; a staff survey cannot be post-delivery), `PATCH …/surveys/{id}` (settings `version`, only changed fields, `clear` for `opensAt | closesAt | maxResponses`; 409 stale or closed; 400 when nothing changes), `GET /stores/{id}/feedback/survey-templates`, `POST …/surveys/from-template` (`templateCode`, `templateVersion`, `name`, `trigger`; an open template needs `always_on`).
**Built:**
- `NewSurveyPage` at `/feedback/surveys/new` and `/system/feedback/surveys/new` (a "New survey" button on both lists). A store chooses "from a template" (newest non-retired version of each code) or "from scratch"; the platform creates from scratch. Create and copy are not replay-safe: an unknown outcome locks the form and says to check the survey list.
- `SurveySettingsDrawer` ("Edit settings" on the survey page, not for a closed survey or a platform survey seen from a store): sends the settings `version` and only changed fields; a 409 or 404 closes the drawer, says so and the survey reloads; an unknown outcome locks the form and asks to close and look (a replay would be refused as stale).
- `utils/survey-settings.js` mirrors the backend ranges (name 1-150, sampling above 0 up to 1 with 4 decimals, fatigue 0-365, invitation 1-90, period 1-365, limit 1 or more, due date in the future and after the opening time; an unchanged past due date is kept on edit). The backend stays the judge.
- Tests: `survey-settings.test.js` (7), `App.survey-authoring.test.jsx` (7).
**ASSUMPTION (needs user confirmation):** after a create the author lands on the survey page (slice 2 sends them to the question editor); a copy from a template does not offer the sampling, schedule or limit at creation (the backend copy takes only name and trigger): they are edited afterwards with "Edit settings" (`NewSurveyPage.jsx`).
**ASSUMPTION (needs user confirmation):** trigger, audience and period are fixed at creation (the backend `PATCH` has no field for them), so the settings drawer does not show them (`SurveySettingsFields.jsx`).
