// Search index status (TASK-013, store E11-T08, ADR-086 PROPOSED). Read-only; `platform.search.read` (an ASSUMPTION of the
// store, empty without MFA), 403 without it. No reindex route exists: the UI offers none.

/**
 * `GET /system/search-indexes` -> `[{ id, name, activeVersion (int|null), versions: [{ version, provider, status
 * (pending|building|ready|error), createdAt, updatedAt, sync }] }]`, sorted by name, no paging, newest version first.
 * `sync` is null when the version never ran, else `{ status (pending|processing|done|failed|canceled), documentsSynced,
 * startedAt, completedAt, error }` (error: one masked line, max 200 chars).
 */
export async function listSearchIndexes(client, signal) {
  const { data } = await client.get('/system/search-indexes', { signal });
  return data ?? [];
}
