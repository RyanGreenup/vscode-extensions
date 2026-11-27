// The requests that wait for an answer from the other side.

import type { StandardSchemaV1 } from "../core/standard-schema.js";

import { check } from "../core/envelope.js";
import { ChannelError } from "./types.js";

interface Waiting {
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: ChannelError) => void;
  readonly result: StandardSchemaV1;
  readonly timer: ReturnType<typeof setTimeout>;
}

/** The outstanding requests of one channel. */
interface PendingRequests {
  /** Wait for the answer to request `id`, validated with `result`. */
  readonly wait: (
    id: number,
    type: string,
    result: StandardSchemaV1,
  ) => Promise<unknown>;
  /** Settle request `id` with an answer from the other side. */
  readonly answer: (
    id: number,
    answer:
      | { readonly ok: true; readonly payload: unknown }
      | { readonly ok: false; readonly error: string },
  ) => Promise<void>;
  /** Fail every outstanding request. */
  readonly failAll: (reason: string) => void;
}

/**
 * Track outstanding requests, each with a timeout.
 *
 * @param timeoutMs - How long each request may wait.
 * @param onTimeout - Called with the id of a request that timed out.
 * @returns The tracker.
 */
const createPendingRequests = (
  timeoutMs: number,
  onTimeout: (id: number) => void,
): PendingRequests => {
  const waiting = new Map<number, Waiting>();

  const take = (id: number): Waiting | undefined => {
    const entry = waiting.get(id);
    if (entry !== undefined) {
      clearTimeout(entry.timer);
      waiting.delete(id);
    }
    return entry;
  };

  return {
    answer: async (id, answer) => {
      const entry = take(id);
      if (entry === undefined) {
        return;
      }
      if (!answer.ok) {
        entry.reject(new ChannelError(answer.error));
        return;
      }
      const checked = await check(entry.result, answer.payload);
      if (checked.ok) {
        entry.resolve(checked.value);
      } else {
        entry.reject(new ChannelError(`Invalid result: ${checked.error}`));
      }
    },
    failAll: (reason) => {
      for (const id of waiting.keys()) {
        take(id)?.reject(new ChannelError(reason));
      }
    },
    wait: (id, type, result) =>
      // The answer arrives through a callback, from answer() above.
      // oxlint-disable-next-line promise/avoid-new
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          take(id);
          onTimeout(id);
          reject(new ChannelError(`Request "${type}" timed out`));
        }, timeoutMs);
        waiting.set(id, { reject, resolve, result, timer });
      }),
  };
};

export { createPendingRequests, type PendingRequests };
