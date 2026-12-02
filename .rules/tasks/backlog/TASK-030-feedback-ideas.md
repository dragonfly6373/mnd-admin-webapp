# TASK-030: Feedback ideas (idea box) administration

- **Status:** Approved for implementation (user decision 2026-12-02); backlog until activated in autopilot run 2. Re-read the backend briefs at activation.
- **Priority:** P3
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-019, TASK-029 (shares the feedback feature)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Backend contract
[E16-T11](../../backend-api/tasks/completed/E16-T11-idea-box.md) (approved 2026-11-18): store ideas `GET /stores/{storeId}/feedback/ideas[/{id}]`, `POST …/ideas/{id}/status`, idea categories `GET`/`PUT …/idea-categories` (`feedback.ideas.manage`); platform ideas `GET /system/feedback/ideas[/{id}]`, `POST …/{id}/status` (`platform.feedback.ideas.manage`). The public-idea vote routes are buyer-facing and out of scope.

## Proposed scope
An ideas queue per store and for the platform, status changes with the backend's allowed transitions, and the category editor.

## Open questions for the user
- Is the idea box wanted in the admin app at all, or only on the storefront side?
