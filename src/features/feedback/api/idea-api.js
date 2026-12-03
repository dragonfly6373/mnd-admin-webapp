// Idea box endpoints (TASK-030, backend E16-T11; `StoreIdeaController`, `PlatformIdeaController`). Store routes need
// `feedback.ideas.manage` in the path store, platform routes `platform.feedback.ideas.manage` (empty without MFA). Every
// route answers 404 while the idea box switch is off. The buyer-facing routes (submit, public list, votes) are not used.
import { isPlatformScope } from '../utils/scope.js';

const segment = encodeURIComponent;
const ideasBase = (scope) => (isPlatformScope(scope) ? '/system/feedback/ideas' : `/stores/${segment(scope)}/feedback/ideas`);

/**
 * `GET …/ideas?status=&visibility=&category=&sort=&page=&limit=` (`sort` is `newest` or `most_voted`; `page` starts at 0).
 * The page is inside the envelope `data`: `{ data: [OwnerIdea], total, page, limit }`, normalized to `{ rows, total, page, limit }`.
 * OwnerIdea: `{ id, scopeType, storeId, category, title, body, status, visibility, duplicateOf, voteCount, reply, repliedAt,
 * version, submitterType, originStoreId, createdAt, updatedAt }`. The submitter's identity is never sent.
 */
export async function listIdeas(client, scope, { page = 0, limit = 20, status, visibility, category, sort } = {}, signal) {
  const query = { page, limit };
  for (const [key, value] of Object.entries({ status, visibility, category, sort })) if (value) query[key] = value;
  const { data } = await client.get(ideasBase(scope), { query, signal });
  return { rows: data?.data ?? [], total: data?.total ?? 0, page: data?.page ?? page, limit: data?.limit ?? limit };
}

/**
 * `POST …/ideas/{id}/status` `{ version, status?, visibility?, duplicateOf?, reply? }`: a field left out stays as it is. Any
 * status may follow any other (no state machine). `duplicate` needs `duplicateOf` (an idea of the same scope that is not itself
 * a duplicate), and only a duplicate may name one; `reply` of 1-2000 characters sets it and blank removes it. Answers the idea.
 * 400 changes nothing / unknown value, 409 stale version, 422 invalid original. A replay after it applied is a 409.
 */
export async function triageIdea(client, scope, ideaId, body) {
  const { data } = await client.post(`${ideasBase(scope)}/${segment(ideaId)}/status`, body);
  return data;
}

/**
 * `GET /stores/{storeId}/feedback/idea-categories` -> `{ scopeType, storeId, custom, categories: [{ code, labels: { vi, en } }] }`
 * (active ones, in order). A store with no list of its own (`custom` false) offers only `other`.
 */
export async function fetchIdeaCategories(client, storeId, signal) {
  const { data } = await client.get(`/stores/${segment(storeId)}/feedback/idea-categories`, { signal });
  return data;
}

/**
 * `PUT /stores/{storeId}/feedback/idea-categories` `{ categories: [{ code, labels }] }`: replaces the whole list (at most 20
 * codes matching `[a-z0-9_]{1,40}`, each with a vi and/or en label of 1-60 characters). A code left out becomes inactive:
 * existing ideas keep it, new ideas refuse it. A replay of the same list is harmless (replace-all).
 */
export async function replaceIdeaCategories(client, storeId, categories) {
  const { data } = await client.put(`/stores/${segment(storeId)}/feedback/idea-categories`, { categories });
  return data;
}
