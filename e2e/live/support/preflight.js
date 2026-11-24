import { checkDevStack, loadLocalEnv } from './dev-stack.js';

// Global setup of the live suite (playwright.live.config.js): stop before any spec when the dev stack is not up.
export default async function preflight() {
  loadLocalEnv();
  await checkDevStack();
}
