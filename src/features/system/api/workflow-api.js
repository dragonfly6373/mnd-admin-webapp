// Workflow operations (TASK-013, backend E13-T06 slice B; `WorkflowOperationsController`, run 26). Every route needs the
// platform permission (empty without MFA) and answers 403 without it: the list and the run need `platform.workflows.read` or
// `operate`, resume and cancel `operate` only (user decision 2026-12-04, follow-up 5). Resume is
// one operation (backend ASSUMPTION), and cancel only marks the run `failed` (no compensation).
const segment = encodeURIComponent;
const runPath = ({ workflowId, transactionId, runId }) => `/system/workflows/${segment(workflowId)}/${segment(transactionId)}/${segment(runId)}`;

/**
 * `GET /system/workflows?workflowId=&state=&page=&limit=`: `state` defaults to `failed` on the server, `limit` is 1-100
 * (default 20), `page` starts at 0, newest update first. 400 for an unknown state or out-of-range paging.
 * Answers `{ data: [WorkflowExecutionView], meta: { total, page, limit } }`, normalized to `{ rows, total, page, limit }`.
 * WorkflowExecutionView: `{ workflowId, transactionId, runId, state, lastStep, lastStepStatus, checkpointCount, retentionTime (SECONDS, null = kept),
 * purgeAfter (ISO-8601 for finished runs with a retention time, else null), createdAt, updatedAt }`
 * (redacted: never the context or step data).
 */
export async function listWorkflowRuns(client, { page = 0, limit = 20, workflowId, state } = {}, signal) {
  const query = { page, limit };
  if (workflowId) query.workflowId = workflowId;
  if (state) query.state = state;
  const { data, meta } = await client.get('/system/workflows', { query, signal });
  const rows = data ?? [];
  return { rows, total: meta?.total ?? rows.length, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/** `GET /system/workflows/{workflowId}/{transactionId}/{runId}` -> WorkflowExecutionView. 404 when the run does not exist. */
export async function fetchWorkflowRun(client, ref, signal) {
  const { data } = await client.get(runPath(ref), { signal });
  return data;
}

/**
 * `POST …/{workflowId}/{transactionId}/{runId}/resume` (no body) -> the run, now `invoking`. Only a `failed` run: any other
 * state is a 409 (`workflowNotFailed`). A replay after it applied is a 409 as well, so an unknown outcome means "check the
 * status first". 404 for an unknown run.
 */
export async function resumeWorkflowRun(client, ref) {
  const { data } = await client.post(`${runPath(ref)}/resume`);
  return data;
}

/**
 * `POST …/{workflowId}/{transactionId}/{runId}/cancel` (no body) -> the run, now `failed` with step `operator.cancel`.
 * An unfinished run only; a finished or already failed run is a 409 (`workflowNotCancelable`). Completed steps are NOT
 * undone: the flow owns compensation (backend ASSUMPTION).
 */
export async function cancelWorkflowRun(client, ref) {
  const { data } = await client.post(`${runPath(ref)}/cancel`);
  return data;
}
