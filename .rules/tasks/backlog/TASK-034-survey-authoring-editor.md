# TASK-034: Survey authoring (versions, skip logic, pages), store and platform

- **Status:** **Proposed** (autopilot run 7, 2026-12-03). Needs an editor decision from the user; nothing is built. Not approved for implementation.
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

## Open questions for the user
- Option A, B, C or D? Should stores author free questions (A to C) or only copy templates (D)?
- Locales: one default locale per survey (the store's), or several labels per question from the start?
- May a store edit the questions of a survey that already has answers (it creates a new version; old answers are kept)?
- Should skip logic ("show only if") be in the first release, or later?

## Acceptance (once approved)
Given the chosen option: a survey can be created and a new version published from the admin in both scopes; client checks mirror the backend rules; every write handles `409` (stale settings `version`) and an unknown outcome (a version publish is not replay-safe: a replay creates the next version, so an unknown outcome says to check the version list); lint, tests and build clean.
