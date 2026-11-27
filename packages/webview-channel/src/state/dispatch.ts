// Incoming traffic: the event listeners and request handlers of one side,
// and the validation that stands in front of them.

import type { Checked } from "../core/envelope.js";
import type { Side } from "../core/protocol.js";

import { check } from "../core/envelope.js";
import { ChannelError } from "./types.js";

type AnyHandler = (payload: unknown) => unknown;

/** Routes validated incoming messages to the code that registered for them. */
interface Dispatcher {
  readonly on: (type: string, listener: AnyHandler) => () => void;
  readonly handle: (type: string, handler: AnyHandler) => () => void;
  /** Validate an event and run its listeners. */
  readonly event: (type: string, payload: unknown) => Promise<void>;
  /** Validate a request and run its handler. */
  readonly request: (type: string, payload: unknown) => Promise<Checked>;
  readonly clear: () => void;
}

const failure = (error: string): Checked => ({ error, ok: false });

/**
 * Make the dispatcher of one side.
 *
 * @param incoming - The events and requests this side receives.
 * @param onError - Told about every event dropped as invalid.
 * @returns The dispatcher.
 */
const createDispatcher = (
  incoming: Side,
  onError: (error: ChannelError) => void,
): Dispatcher => {
  const listeners = new Map<string, Set<AnyHandler>>();
  const handlers = new Map<string, AnyHandler>();

  const run = async (
    handler: AnyHandler,
    params: unknown,
  ): Promise<Checked> => {
    try {
      return { ok: true, value: await handler(params) };
    } catch (error: unknown) {
      return failure(error instanceof Error ? error.message : String(error));
    }
  };

  return {
    clear: () => {
      listeners.clear();
      handlers.clear();
    },
    event: async (type, payload) => {
      const schema = incoming.events[type];
      if (schema === undefined) {
        onError(new ChannelError(`Unknown event "${type}"`));
        return;
      }
      const checked = await check(schema, payload);
      if (!checked.ok) {
        onError(new ChannelError(`Invalid "${type}" event: ${checked.error}`));
        return;
      }
      for (const listener of listeners.get(type) ?? []) {
        listener(checked.value);
      }
    },
    handle: (type, handler) => {
      handlers.set(type, handler);
      return () => {
        if (handlers.get(type) === handler) {
          handlers.delete(type);
        }
      };
    },
    on: (type, listener) => {
      const set = listeners.get(type) ?? new Set<AnyHandler>();
      set.add(listener);
      listeners.set(type, set);
      return () => {
        set.delete(listener);
      };
    },
    request: async (type, payload) => {
      const spec = incoming.requests[type];
      const handler = handlers.get(type);
      if (spec === undefined || handler === undefined) {
        return failure(`No handler for request "${type}"`);
      }
      const params = await check(spec.params, payload);
      return params.ok
        ? run(handler, params.value)
        : failure(`Invalid "${type}" params: ${params.error}`);
    },
  };
};

export { createDispatcher, type Dispatcher };
