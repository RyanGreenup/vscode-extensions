// A protocol names every message that crosses between an extension (the
// host) and one of its webviews, with a schema for each payload. It is a
// plain object, so both sides can import the same one.

import type { StandardSchemaV1 } from "./standard-schema.js";

/** A request: the schema of what is sent and of what comes back. */
export interface RequestSpec {
  readonly params: StandardSchemaV1;
  readonly result: StandardSchemaV1;
}

/** What one side receives: fire-and-forget events, and requests to answer. */
export interface Side {
  readonly events: Readonly<Record<string, StandardSchemaV1>>;
  readonly requests: Readonly<Record<string, RequestSpec>>;
}

/**
 * Both directions of a conversation. `host` lists what the extension
 * receives, so what the webview sends; `webview` the other way round.
 */
export interface Protocol {
  readonly host: Side;
  readonly webview: Side;
}

/** The type a schema accepts, which is what a sender passes. */
export type Input<Schema extends StandardSchemaV1> =
  StandardSchemaV1.InferInput<Schema>;

/** The type a schema produces, which is what a receiver gets. */
export type Output<Schema extends StandardSchemaV1> =
  StandardSchemaV1.InferOutput<Schema>;

/**
 * The payload argument of send() and request(): optional when the schema
 * accepts undefined, so `channel.send("reset")` needs no payload.
 */
export type PayloadArgs<Schema extends StandardSchemaV1> =
  undefined extends Input<Schema>
    ? [payload?: Input<Schema>]
    : [payload: Input<Schema>];

/**
 * Declare a protocol. This only returns its argument; it exists so the
 * literal keeps its exact type and is checked against {@link Protocol}.
 *
 * @param protocol - The events and requests that each side receives.
 * @returns The same protocol.
 */
export const defineProtocol = <const P extends Protocol>(protocol: P): P =>
  protocol;
