# Project Continuity & Agent Governance: Admin Web App

## 1. Project Charter
* **Base Directory:** `.rules`
* **Core Goal:** adding more description
* **Invariants & Non-Goals:**
  * **Invariants:**
    - adding more description
  * **Non-Goals:**
    - adding more description
* **Ultimate Success Criteria:**
  - adding more description

## 2. External Referenced Resources & Local Paths
- adding more description

## 3. Source-Verified Repository Structure
* adding more description

### Runtime and Security Facts
* adding more description

## 4. Continuity File Structure & Operating Protocols
The `.rules/` topology is structured as follows:
- `adr/`: Architectural Decision Records documenting significant, durable architectural choices.
- `specs/`: Technical specifications for protocol formats, message schemas, and agent interfaces.
- `plans/`: Strategic roadmaps, phased integration plans, and milestone documentation.
- `tasks/`: Task lifecycle directories:
  - `tasks/backlog/`: Tasks not yet selected for execution.
  - `tasks/active/`: Tasks currently being executed.
  - `tasks/completed/`: Completed tasks archived for auditing.
- `local.env`: Gitignored machine-local environment variables and API keys.
- `INSTRUCTION.md`: Canonical project charter and session startup instructions.

## 5. Session Bootstrapping & Agent Workflow
Run each work session as a continuity cycle. On both startup and resume:

1. **Rebuild context.** Read this file, relevant plans in `.rules/plans/`, task files in `.rules/tasks/`, and any applicable records in `.rules/adr/` and `.rules/specs/`. Check the repository state and current task notes before editing so existing work is preserved.
2. **Sort and select work.** Review tasks in `active/` first, then consider the plan and `backlog/`. Order candidate work by explicit priority, dependencies, impact, and readiness. Briefly show the proposed order. If the order or next task is not already clear, offer a simple choice (for example, “A: continue the active task; B: start the next task”) and wait for the user’s selection before changing task scope. If there is one clearly active task, proceed with it and state that choice.
3. **Process one task at a time.** Follow the selected task’s scope and acceptance criteria. Update its task file as work progresses, recording meaningful decisions, blockers, and remaining work. Do not silently expand scope; raise conflicts or missing requirements for a focused decision.
4. **Verify before completion.** Run the most relevant available checks against the task’s acceptance criteria. Fix issues caused by the change and rerun the focused checks. If verification is blocked or incomplete, record the evidence and limitation, and keep the task active rather than calling it complete.
5. **Update task status.** Move or mark the task `completed/` only after its criteria are met and verification succeeds. Otherwise leave it in `active/` with a concise status and next action. Preserve task history and do not overwrite user changes.
6. **Update supporting documents when needed.** Revise plans, specifications, or ADRs when implementation changes their assumptions, architecture, interfaces, or operational guidance. Avoid documentation churn when the task does not change those facts.
7. **Close the cycle.** Summarize what changed, what was verified, and any blockers. Recommend the next task from the sorted list and identify the smallest useful next action; ask the user to choose when the next priority is ambiguous.

At the start of a cycle, do not treat an empty task folder as permission to invent requirements. If there are no actionable tasks, report that and suggest a concise next step for the user to approve.

```
