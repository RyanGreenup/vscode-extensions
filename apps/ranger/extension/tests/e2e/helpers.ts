// Shared by the end-to-end tests: polling, since VS Code reports tab and
// focus changes a moment after a command returns.

import { setTimeout as sleep } from "node:timers/promises";

const POLL_MS = 10;
const DEFAULT_WAIT_MS = 2000;

/**
 * Poll until the condition holds.
 *
 * @param condition - What to wait for.
 * @param ms - How long to wait at most.
 * @returns Whether the condition held in time.
 */
const waitFor = async (
  condition: () => boolean,
  ms: number = DEFAULT_WAIT_MS,
): Promise<boolean> => {
  const deadline = Date.now() + ms;
  while (!condition() && Date.now() < deadline) {
    // oxlint-disable-next-line no-await-in-loop
    await sleep(POLL_MS);
  }
  return condition();
};

export { POLL_MS, waitFor };
