// The wire format. Every message the channel sends is an envelope, tagged
// so that the receiver can tell it from other traffic on the same transport.

import type { StandardSchemaV1 } from "./standard-schema.js";

const TAG = "webview-channel";

/** A message on the wire. */
type Envelope =
  | { readonly tag: typeof TAG; readonly kind: "ready" }
  | {
      readonly tag: typeof TAG;
      readonly kind: "event";
      readonly type: string;
      readonly payload: unknown;
    }
  | {
      readonly tag: typeof TAG;
      readonly kind: "request";
      readonly id: number;
      readonly type: string;
      readonly payload: unknown;
    }
  | {
      readonly tag: typeof TAG;
      readonly kind: "response";
      readonly id: number;
      readonly ok: true;
      readonly payload: unknown;
    }
  | {
      readonly tag: typeof TAG;
      readonly kind: "response";
      readonly id: number;
      readonly ok: false;
      readonly error: string;
    };

/** The outcome of checking a payload against its schema. */
type Checked =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: string };

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

const KINDS = new Set(["event", "ready", "request", "response"]);

/**
 * Check that a value is an envelope from this package. The fields of each
 * kind are checked where they are used.
 *
 * @param value - Whatever arrived on the transport.
 * @returns The envelope, or undefined for any other message.
 */
const toEnvelope = (value: unknown): Envelope | undefined => {
  if (!isRecord(value) || value["tag"] !== TAG) {
    return undefined;
  }
  const { kind } = value;
  if (typeof kind !== "string" || !KINDS.has(kind)) {
    return undefined;
  }
  // Checked: the tag and a known kind. Fields are read defensively below.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return value as Envelope;
};

/** The ready envelope. */
const readyEnvelope: Envelope = { kind: "ready", tag: TAG };

/**
 * Build an event envelope.
 *
 * @param type - The event name.
 * @param payload - The event payload.
 * @returns The envelope.
 */
const eventEnvelope = (type: string, payload: unknown): Envelope => ({
  kind: "event",
  payload,
  tag: TAG,
  type,
});

/**
 * Build a request envelope.
 *
 * @param id - The id the response will carry.
 * @param type - The request name.
 * @param payload - The request parameters.
 * @returns The envelope.
 */
const requestEnvelope = (
  id: number,
  type: string,
  payload: unknown,
): Envelope => ({ id, kind: "request", payload, tag: TAG, type });

/**
 * Build a response envelope.
 *
 * @param id - The id of the request it answers.
 * @param checked - The result, or why there is none.
 * @returns The envelope.
 */
const responseEnvelope = (id: number, checked: Checked): Envelope =>
  checked.ok
    ? { id, kind: "response", ok: true, payload: checked.value, tag: TAG }
    : { error: checked.error, id, kind: "response", ok: false, tag: TAG };

/**
 * Validate a value with a Standard Schema.
 *
 * @param schema - The schema to check against.
 * @param value - The value that arrived.
 * @returns The parsed value, or the issues as one message.
 */
const check = async (
  schema: StandardSchemaV1,
  value: unknown,
): Promise<Checked> => {
  const result = await schema["~standard"].validate(value);
  if (result.issues === undefined) {
    return { ok: true, value: result.value };
  }
  return {
    error: result.issues.map((issue) => issue.message).join("; "),
    ok: false,
  };
};

export {
  check,
  type Checked,
  type Envelope,
  eventEnvelope,
  readyEnvelope,
  requestEnvelope,
  responseEnvelope,
  toEnvelope,
};
