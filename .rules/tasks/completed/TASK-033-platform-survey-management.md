# TASK-033: Platform survey management

- **Status:** Completed (run 23; was Active). Split out of TASK-029 in autopilot run 6 (2026-12-03), as proposed in TASK-029 "Slice 11". Autopilot run 6 pre-approved activation.
- **Run 23 status (2026-12-04):** COMPLETED. Every slice is built, host evidence passed and every ASSUMPTION is confirmed (user decisions 2026-12-03 E and 2026-12-04 follow-up 7). Moved to `completed/`.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-029 (store survey screens, reused here), TASK-019, TASK-020
- **Backend source checked:** `/mnd-store-api` `sandbox/main` (`PlatformSurveyController`, `PlatformSurveyShareController`, `PlatformSurveyFollowUpController`, `PlatformSurveyChannelController`, `SurveyTemplateController`; backend E16-T10, E16-T15), read 2026-12-03.

## Why
The platform runs its own surveys (for example with store staff) under `/system/feedback/surveys`, with the same engine as store surveys. TASK-029 built the store screens and the two read-only platform lists. This task adds the platform detail, status, results, responses, follow-ups, links and template writes, so TASK-029 can close on its store-side slices.

## Design: one scope value, no second set of screens
The store survey API functions, hooks and pages already take `storeId` as their first argument. A second value, `PLATFORM_SCOPE` (`utils/scope.js`), makes `base()` in `survey-api.js` return `/system/feedback/surveys`, so the platform routes (same shapes as the store ones) reuse every function, hook, card and dialog. `SurveyScopeGate` gives a page its scope from the route (`/system/…` is the platform, no store needed; the route table gates it with `platform.feedback.surveys.manage`, which is empty without MFA). `surveyPath(scope, id, sub)` builds client links. Store-only cards (target, reward) and benchmarks are not shown on the platform: the backend has no platform routes for them.

## Slices
1. **Done (run 6):** platform routes `/system/feedback/surveys/:id` (+ `/results`, `/follow-ups`, `/shares`, `/responses`); detail, status moves (pause, resume, close with the settings `version`), results and CSV exports, follow-up queue and rules, result links and grants, responses and featured answers, channels for an always-on survey; the platform list links to the detail. A store still shows a platform survey read only.
2. **Retire done (run 6):** `RetireTemplateDialog` on the template list retires one version (`POST …/{code}/retirement?version=n`; final, a replay is a 409 so an unknown outcome says to check the list). **Template create and publish a new version** (`POST /system/feedback/survey-templates`, `…/{code}/versions`) need the question editor, so they move to slice 3.
3. Platform survey creation, settings edit and publishing a version (authoring: questions, skip logic, pages). Shared with store authoring (a decision on the editor is needed).
4. **Done (run 7):** featured-answers review list (`GET …/featured-answers`, both scopes), see below.

## Verified (slice 1, 2026-12-03)
`App.platform-survey-detail.test.jsx` 4 and `App.platform-surveys.test.jsx` 4 pass; `npx eslint src` clean. Full gates: see the run 6 record in TASK-029 and the end of this file.
**confirmed by user decision 2026-12-03 (E):** the platform screens are the store screens with the scope taken from the URL, so wording such as "store survey" stays generic and the follow-up and response screens show the same masked-contact rules (`SurveyScopeGate.jsx`, `utils/scope.js`).
**confirmed by user decision 2026-12-03 (E):** channels (public links) show for every always-on platform survey whatever its audience (`SurveyPage.jsx`).
**Gate (2026-12-03):** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 730/730 (96 files); `npm run build` clean; `npx playwright test --list`: 106 tests (no existing screen gained a read: the platform pages are separate routes). **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change.
**Gate slice 2 (2026-12-03):** `npx eslint .` clean; `App.platform-surveys` 5/5 (new retire case); full vitest, build and list rerun below.
Full gate for slice 2: lint clean; vitest 731/731; build clean; `playwright test --list` 106. Host e2e pending. Live: SKIPPED: host-only (live suite). No `src/styles/` change.

## Host evidence for run 6 (2026-12-03, orchestrator, run 6 result)
At `e651397` (`main` = `sandbox/main`): lint clean, vitest 745/745 (`--maxWorkers=1`), build clean, stubbed Playwright 106/106. Live: SKIPPED: host-only (live suite). The two ASSUMPTIONs above are confirmed by user decision 2026-12-03 (E).

## Slice 4: featured-answers review list (2026-12-03, autopilot run 7)
**Contract** (backend E16-T29, notice `ADMIN-NOTICE-2026-12-03-featured-answer-flag`; backend `main` `6524080c`): `GET /stores/{storeId}/feedback/surveys/{id}/featured-answers` and the `/system/feedback/surveys/{id}/featured-answers` twin, `feedback.surveys.manage` / platform code; `{ data: [{ responseId, questionKey, text, featuredAt }] }`, newest first, no author, withdrawn responses left out, all versions of the survey.
**Built:** `FeaturedAnswersCard` on the responses page of both scopes (`ResponsesPage.jsx`): answer text, question label in the default locale (key if unknown), featured date, empty state, own error state with retry. Featuring or removing in the response dialog refreshes it (`useSetAnswerFeatured`). `listFeaturedAnswers`, `useFeaturedAnswers`. Strict-stub rule: the responses page is only opened by `App.survey-shares` and `App.platform-survey-detail` (no e2e spec opens it), both stubbed; one new case in `App.survey-shares`, the platform case extended.
**confirmed by user decision 2026-12-03 (E):** the list shows all versions of a survey in one list, as the backend does (backend's own assumption), and shows no response link (opening a response is audited, so it stays behind the Open button in the table) (`FeaturedAnswersCard.jsx`).
**Gate slice 4 (2026-12-03):** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 746/746 (99 files); `npm run build` clean; `npx playwright test --list`: 106 tests. **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change.

## Host evidence for run 7 (2026-12-03, orchestrator, run 7 result)
At `c8a3d51` (`main` = `sandbox/main`): `npm run lint` clean, `npx vitest run --maxWorkers=1` 767/767, `npm run build` clean, stubbed `npx playwright test --workers=1` 106/106. Live: SKIPPED: host-only (live suite). The ASSUMPTIONs of this task are confirmed by user decision 2026-12-03 (E).

## Slice 3 and template publishing: built in TASK-034 (2026-12-03, autopilot run 9)
Platform survey creation, settings edit, publishing a version (questions, skip logic, pages) and template create or new version are built under TASK-034 (user decision 2026-12-03: option A). See that task for contract, gates and ASSUMPTIONs. Nothing remains open: host evidence passed (`c8a3d51`, `6deec94`) and the ASSUMPTIONs are confirmed by user decision 2026-12-03 (E).
