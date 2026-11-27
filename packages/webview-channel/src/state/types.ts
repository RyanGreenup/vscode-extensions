// The public shapes of the channel. The protocol type parameters make every
// name and payload checked at compile time.

import type {
  Input,
  Output,
  PayloadArgs,
  Protocol,
  Side,
} from "../core/protocol.js";
import type { Transport } from "./transport.js";

/** Why a request failed, or why an incoming message was dropped. */
class ChannelError extends Error {
  public override readonly name = "ChannelError";
}

type EventName<S extends Side> = keyof S["events"] & string;
type RequestName<S extends Side> = keyof S["requests"] & string;

/** What a request handler may return for request `K` of side `S`. */
type HandlerResult<S extends Side, K extends RequestName<S>> =
  | Input<S["requests"][K]["result"]>
  | PromiseLike<Input<S["requests"][K]["result"]>>;

/** Typed messaging, from the point of view of one side. */
interface Channel<In extends Side, Out extends Side> {
  /** Send an event to the other side. */
  readonly send: <K extends EventName<Out>>(
    type: K,
    ...payload: PayloadArgs<Out["events"][K]>
  ) => void;
  /** Run a handler for each valid event of a type. Returns the unsubscribe. */
  readonly on: <K extends EventName<In>>(
    type: K,
    handler: (payload: Output<In["events"][K]>) => void,
  ) => () => void;
  /** Ask the other side, and get its validated answer. */
  readonly request: <K extends RequestName<Out>>(
    type: K,
    ...params: PayloadArgs<Out["requests"][K]["params"]>
  ) => Promise<Output<Out["requests"][K]["result"]>>;
  /** Answer requests of a type. One handler per type; returns the removal. */
  readonly handle: <K extends RequestName<In>>(
    type: K,
    handler: (
      params: Output<In["requests"][K]["params"]>,
    ) => HandlerResult<In, K>,
  ) => () => void;
  /** Stop listening and fail every request still waiting. */
  readonly dispose: () => void;
}

/** The extension's end. It outlives the webviews it talks to. */
interface HostChannel<P extends Protocol> extends Channel<
  P["host"],
  P["webview"]
> {
  /** Talk to a new webview. Sends wait until that page reports ready. */
  readonly attach: (transport: Transport) => void;
  /** Forget the webview, for example when it is disposed. */
  readonly detach: () => void;
  /** Whether a page is attached and ready. */
  readonly isOpen: () => boolean;
}

/** The page's end. */
interface WebviewChannel<P extends Protocol> extends Channel<
  P["webview"],
  P["host"]
> {
  /**
   * Tell the extension the page is listening. Call it once the handlers are
   * registered; the extension holds its messages until then.
   */
  readonly ready: () => void;
}

/** Options of both channel factories. */
interface ChannelOptions {
  /** Called for each message dropped as invalid. Defaults to console.error. */
  readonly onError?: (error: ChannelError) => void;
  /** How long a request waits for its answer. Defaults to 10 seconds. */
  readonly timeoutMs?: number;
}

export {
  type Channel,
  ChannelError,
  type ChannelOptions,
  type HostChannel,
  type WebviewChannel,
};
