// Publishable key forms and copy (TASK-043, backend E02-T19). Plain module.
import { ErrorKind } from '@common/api/api-error.js';

export const TITLE_MAX = 255;
export const CHANNELS_MAX = 20;

/** The title's error, or null. The backend trims nothing, so the trimmed text is what is sent. */
export function checkTitle(title) {
  const text = (title ?? '').trim();
  if (!text) return 'Enter a title, for example the name of the storefront.';
  if (text.length > TITLE_MAX) return `Use at most ${TITLE_MAX} characters.`;
  return null;
}

export const checkChannelCount = (ids) => (ids.length > CHANNELS_MAX ? `A key can open at most ${CHANNELS_MAX} sales channels in one change.` : null);

/** A key is active until it is revoked. */
export const isRevoked = (key) => Boolean(key?.revokedAt);

/** What a change of the ticked channels asks the store: ids to add and to remove (each sorted). */
export function channelDiff(key, selected) {
  const current = new Set(key.salesChannelIds);
  const next = new Set(selected);
  return {
    add: [...next].filter((id) => !current.has(id)).sort(),
    remove: [...current].filter((id) => !next.has(id)).sort(),
  };
}

/** Channels a key may be linked to: enabled ones. */
export const linkableChannels = (channels) => channels.filter((c) => !c.disabled);

/** The PATCH body from a diff (only the non-empty lists), or null when nothing changes. */
export function updateBody({ add, remove }) {
  if (!add.length && !remove.length) return null;
  return { ...(add.length ? { addSalesChannelIds: add } : {}), ...(remove.length ? { removeSalesChannelIds: remove } : {}) };
}

/** Wording for a failed write, by status (never by the message text of 403/404). `what`: a short verb phrase. */
export function describeKeyFailure(error, what) {
  if (error?.kind === ErrorKind.FORBIDDEN) return { title: 'Not allowed', body: `${what} needs the API key permission in this store, and a market stall cannot manage shared keys.` };
  if (error?.kind === ErrorKind.NOT_FOUND) return { title: 'Not found', body: 'The store or the key is no longer here. The list was refreshed.' };
  if (error?.kind === ErrorKind.CONFLICT) return { title: 'Cannot be done now', body: `${error.message || 'The key is in a state that does not allow this.'} Unlink its channels first, then try again.` };
  if (error?.kind === ErrorKind.VALIDATION) return { title: 'The store refused the request', body: error.message || 'Check the title and the sales channels.' };
  return { title: 'No answer from the server', body: 'The change may or may not have been made. Check the list before trying again.' };
}
