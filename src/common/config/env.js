// Runtime configuration read from Vite env (`VITE_*` only; these values are public in the bundle).
// Never put credentials here.

const DEFAULT_API_BASE_URL = '/api'; // same-origin path; vite.config.js proxies it to the backend in dev

/** @param {Record<string, string|undefined>} [env] */
export function readApiConfig(env = import.meta.env) {
  const raw = (env.VITE_API_BASE_URL ?? '').trim();
  const baseUrl = (raw || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  return { baseUrl };
}
