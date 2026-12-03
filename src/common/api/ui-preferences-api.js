// Saved UI preferences of the signed-in staff user (store-api E11-T02, user decision 26b; note
// /contracts/backend-notes/2026-12-03-ui-layout-view-preferences.md). Own rows only; the system default routes (`…/default`,
// `platform.ui.defaults.manage`) are not used by this app.
// `GET /system/ui/views/{entity}?name=` -> `{ key, name, source: 'user'|'system'|'none', configuration, updatedAt }`.
// `PUT` with `{ configuration }` saves the caller's row (one JSON object, at most 64 KB, else 413). `DELETE` resets it.
// Ids match `[A-Za-z0-9][A-Za-z0-9._:-]{0,99}`; an unnamed view is `default`.
const segment = encodeURIComponent;
const viewPath = (entity) => `/system/ui/views/${segment(entity)}`;

export async function fetchSavedView(client, entity, name = 'default', signal) {
  const { data } = await client.get(viewPath(entity), { query: { name }, signal });
  return data;
}

export async function saveView(client, entity, configuration, name = 'default') {
  const { data } = await client.put(`${viewPath(entity)}?name=${segment(name)}`, { configuration });
  return data;
}

export async function resetView(client, entity, name = 'default') {
  await client.delete(`${viewPath(entity)}?name=${segment(name)}`);
}
