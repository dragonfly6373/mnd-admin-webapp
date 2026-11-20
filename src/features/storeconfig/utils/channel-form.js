// Sales-channel form (TASK-009, backend E03-T11): create and edit share one draft.
import { parseList } from './settings-form.js';

const MAX_LOCATIONS = 20; // backend @Size(max = 20) on each location list
const MAX_NAME = 255;

/** A new channel starts enabled with no locations; an existing one from its current state. */
export function toChannelDraft(channel) {
  return {
    name: channel?.name ?? '',
    description: channel?.description ?? '',
    enabled: channel ? !channel.disabled : true,
    linked: [...(channel?.stockLocationIds ?? [])],
    otherLocationIds: '',
  };
}

/** Every location the draft links: the ticked ones, then IDs typed in. */
export function draftLocations(draft) {
  return [...new Set([...draft.linked, ...parseList(draft.otherLocationIds)])];
}

/** `POST` body for a new channel. */
export function createBody(draft) {
  const locations = draftLocations(draft);
  return {
    name: draft.name.trim(),
    ...(draft.description.trim() && { description: draft.description.trim() }),
    disabled: !draft.enabled,
    ...(locations.length && { stockLocationIds: locations }),
  };
}

/** `PATCH` body with only what changed, or null. An emptied description is sent as "" (the backend clears it). */
export function updateBody(channel, draft) {
  const body = {};
  const name = draft.name.trim();
  const description = draft.description.trim();
  if (name !== channel.name) body.name = name;
  if (description !== (channel.description ?? '')) body.description = description;
  if (draft.enabled === channel.disabled) body.disabled = !draft.enabled;
  const before = new Set(channel.stockLocationIds);
  const after = draftLocations(draft);
  const add = after.filter((id) => !before.has(id));
  const remove = channel.stockLocationIds.filter((id) => !after.includes(id));
  if (add.length) body.addStockLocationIds = add;
  if (remove.length) body.removeStockLocationIds = remove;
  return Object.keys(body).length ? body : null;
}

/**
 * Checks that save a step-up code on a request the backend would reject.
 * @returns {Record<string, string>} field -> message
 */
export function validateChannel(draft, channel) {
  const errors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Enter a name.';
  else if (name.length > MAX_NAME) errors.name = `Use at most ${MAX_NAME} characters.`;
  const locations = draftLocations(draft);
  const added = channel ? locations.filter((id) => !channel.stockLocationIds.includes(id)) : locations;
  if (added.length > MAX_LOCATIONS) errors.locations = `Link at most ${MAX_LOCATIONS} locations at a time.`;
  // A disabled channel cannot get links (backend E03-T11). A PATCH links before it disables, so only a new channel,
  // or one that is disabled and stays disabled, is affected.
  if (!draft.enabled && added.length && (!channel || channel.disabled)) errors.locations = 'A disabled channel cannot get new stock locations. Enable it, or remove the new ones.';
  return errors;
}

/** Backend field paths ("stockLocationIds[0]", "addStockLocationIds") -> the form field that shows them. */
export function channelFieldFor(path) {
  const field = path.split(/[[.]/)[0];
  if (['stockLocationIds', 'addStockLocationIds', 'removeStockLocationIds'].includes(field)) return 'locations';
  if (field === 'disabled') return 'enabled';
  return field;
}
