# TASK-054: Playwright spec for the channel region dialog

- **Status:** Completed (autopilot run 27, 2026-12-04; backlog item proposed in run 26). Spec listed only; the Playwright run is host-only (no browsers here).
- **Depends on:** TASK-052.

## Built
`e2e/channel-region.spec.js`, three stubbed cases (desktop and mobile, 6 listed): (1) "Not linked" badge for an unlinked channel, region name for a linked one; (2) "Set region" on Pop-up: dialog `Region of Pop-up`, Save disabled until a change, axe, first PUT answers `STEP_UP_REQUIRED`, the "Confirm it's you" dialog (authenticator app, code, Verify), the retry succeeds, toast "Region linked", badge replaced by "International", both PUT bodies `{ regionId: 'reg_intl' }`; (3) clear on Web shop: select starts at `reg_vn`, choose "No region", body `{ regionId: '' }`, toast "Region cleared", badge "Not linked".

## Verified (run 27)
`npx eslint e2e` clean; `npx playwright test e2e/channel-region.spec.js --list`: 6 tests. Not run: SKIPPED: host-only (Playwright browsers and dev server). Risk to check on the host first: the step-up retry resending the same body, and the row locator (`row` filtered by its `rowheader`).

## Host gate (run 28 evidence)
Host scoped gate at `c39c79b`: lint, vitest 553/553, build, Playwright 11/11 + 1 mobile skip by design (log `logs/host-gate-admin-scoped-c39c79b.log`, exit=0). The spec ran green on the host. Full suite: not run (scoped per testing plan).
