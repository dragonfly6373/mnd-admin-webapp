# TASK-029: Feedback surveys, results, exports and benchmarks

- **Status:** Approved for implementation (user decision 2026-12-02); backlog until activated in autopilot run 2. Re-read the backend briefs at activation.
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
